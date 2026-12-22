const {
  HOME_HERO_SLIDES,
  HOME_PROMO_STRIPS,
  QUICK_CATEGORIES,
  TRUST_BADGES,
} = require('../config/homePromotions');
const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const {
  resolveSegmentByCategoryId,
  resolveSegmentByName,
  VALID_CATEGORY_ID_REGEX,
} = require('../utils/categoryPrefix');
const { detectImageMime, stripDataUriToBuffer, buildProductImagePath } = require('../utils/imageMime');
const productsRepository = require('../repositories/products.repository');

function parseNum(value) {
  if (value === null || value === undefined) return 0;
  const cleaned = String(value).replace(/[^\d.]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function buildImageUrl(categoryId, slot = 1) {
  return buildProductImagePath(categoryId, slot);
}

function formatDiscountLabel(discount, price, finalPrice) {
  const pct = parseNum(discount);
  if (pct > 0) return `${Math.round(pct)}% off`;
  const mrp = parseNum(price);
  const fin = parseNum(finalPrice);
  if (mrp > 0 && fin > 0 && mrp > fin) {
    return `${Math.round(((mrp - fin) / mrp) * 100)}% off`;
  }
  return 'Deal';
}

function normalizeCard(row, forcedSegment) {
  const categoryId = row.CategoryID || row.ProductId;
  const seg = forcedSegment || resolveSegmentByCategoryId(categoryId)?.segment || 'womens';
  const mrp = parseNum(row.Price ?? row.MRPPrice);
  const finalPrice = parseNum(row.FinalPrice);
  const discount = parseNum(row.Discount);

  return {
    categoryId,
    segment: seg,
    categoryName: row.CategoryName || row.CategotyType || row.ProductList || '',
    productName: row.ProductName || row.ProductList || row.ProductType || 'Product',
    brandName: row.BrandName || '',
    price: mrp,
    finalPrice: finalPrice || mrp,
    discount,
    dealLabel: formatDiscountLabel(discount, mrp, finalPrice),
    gender: row.Gender || '',
    pattern: row.Pattern || '',
    style: row.Style || '',
    imageUrl: buildImageUrl(categoryId, 1),
  };
}

const GENERIC_SEGMENT_NAMES = new Set(['', 'kids', 'womens', 'mens', 'boys', 'girls', 'electronics']);

function getProductGroupKey(row) {
  const cat = String(row.CategoryName || row.CategotyType || '').trim();
  const prod = String(row.ProductName || row.ProductList || row.ProductType || '').trim();
  if (!GENERIC_SEGMENT_NAMES.has(cat.toLowerCase())) {
    return cat.toLowerCase();
  }
  return prod.toLowerCase();
}

function takeBalancedFour(primaryRows, fallbackRows, segment) {
  const merged = [...primaryRows, ...fallbackRows];
  const seenIds = new Set();
  const seenCategories = new Set();
  const out = [];

  // Pass 1: maximize distinct sub-category variety (ProductName when CategoryName is a top-level segment)
  for (const row of merged) {
    const id = row.CategoryID;
    if (!id || seenIds.has(id)) continue;
    const catKey = getProductGroupKey(row);
    if (catKey && seenCategories.has(catKey)) continue;
    seenIds.add(id);
    if (catKey) seenCategories.add(catKey);
    out.push(normalizeCard(row, segment));
    if (out.length === 4) return out;
  }

  // Pass 2: fill any remaining bento slots from remaining active items
  for (const row of merged) {
    const id = row.CategoryID;
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    out.push(normalizeCard(row, segment));
    if (out.length === 4) break;
  }
  return out;
}

function buildCarouselItems(bentoItems, rows, segment, limit = 8) {
  const bentoIds = new Set((bentoItems || []).map((i) => i.categoryId));
  const seenIds = new Set();
  const out = [];

  // Prefer active products not already displayed in this segment's Bento block
  for (const row of rows || []) {
    const id = row.CategoryID;
    if (!id || seenIds.has(id) || bentoIds.has(id)) continue;
    seenIds.add(id);
    out.push(normalizeCard(row, segment));
    if (out.length >= limit) return out;
  }

  // Only fall back to Bento items when zero non-Bento active products exist
  if (out.length === 0) {
    for (const row of rows || []) {
      const id = row.CategoryID;
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);
      out.push(normalizeCard(row, segment));
      if (out.length >= limit) break;
    }
  }
  return out;
}

function extractApparelSizes(row) {
  const definitions = [
    { size: 'XS', flag: row.XSSize, stockCol: row.StockQuantityForXSMALL },
    { size: 'S', flag: row.SSize, stockCol: row.StockQuantityForSMALL },
    { size: 'M', flag: row.MSize, stockCol: row.StockQuantityForMEDIUM },
    { size: 'L', flag: row.LSize, stockCol: row.StockQuantityForLARGE },
    { size: 'XL', flag: row.XLSize, stockCol: row.StockQuantityForXTRALARGE },
    { size: 'XXL', flag: row.XXLSize, stockCol: row.StockQuantityFor2EXTRALARGE },
    { size: 'XXXL', flag: row.XXXLSize, stockCol: row.StockQuantityFor3EXTRALARGE },
    { size: 'XXXXL', flag: row.XXXXLSize, stockCol: row.StockQuantityFor4EXTRALARGE },
  ];

  return definitions.map((d) => {
    const stock = Number.parseInt(d.stockCol || '0', 10) || 0;
    const isEnabled =
      String(d.flag || '').trim().toUpperCase() === 'YES' ||
      String(d.flag || '').trim() === '1' ||
      stock > 0;
    return {
      size: d.size,
      available: isEnabled && stock > 0,
      stock,
    };
  });
}

function createProductsService({ repo = productsRepository } = {}) {
  let publicHomeCache = null;
  let publicHomeCachedAt = 0;
  let homeRefreshInFlight = null;
  const HOME_CACHE_TTL_MS = 30 * 1000;

  const imageCache = new Map();
  const inFlightImages = new Map();
  let prewarmQueue = Promise.resolve();
  const lookupCache = new Map();
  const queryCache = new Map();
  const queryInFlight = new Map();
  const IMAGE_CACHE_MAX = 1500;
  const IMAGE_CACHE_TTL_MS = 10 * 60 * 1000;
  const LOOKUP_CACHE_TTL_MS = 60 * 1000;
  const QUERY_CACHE_TTL_MS = 10 * 1000;
  const QUERY_CACHE_MAX = 100;

  async function cachedQuery(key, fn) {
    const now = Date.now();
    const hit = queryCache.get(key);
    if (hit && hit.expiresAt > now) {
      return hit.value;
    }
    if (queryInFlight.has(key)) {
      return queryInFlight.get(key);
    }
    const promise = (async () => {
      try {
        const value = await fn();
        if (queryCache.size >= QUERY_CACHE_MAX) {
          const oldest = queryCache.keys().next().value;
          if (oldest) queryCache.delete(oldest);
        }
        queryCache.set(key, { value, expiresAt: Date.now() + QUERY_CACHE_TTL_MS });
        return value;
      } finally {
        queryInFlight.delete(key);
      }
    })();
    queryInFlight.set(key, promise);
    return promise;
  }

  async function refreshHomePayload() {
    if (homeRefreshInFlight) {
      return homeRefreshInFlight;
    }

    homeRefreshInFlight = (async () => {
      const raw = await repo.getHomeRawFeeds();

      const bentoSections = [
        {
          id: 'bento-girls',
          title: 'Smart Shopping for Kids',
          segment: 'girls',
          items: takeBalancedFour(raw.bento.girls, raw.carousels.girls, 'girls'),
        },
        {
          id: 'bento-womens',
          title: "Everyday Women's",
          segment: 'womens',
          items: takeBalancedFour(raw.bento.womens, raw.carousels.womens, 'womens'),
        },
        {
          id: 'bento-boys',
          title: 'For Little Boys',
          segment: 'boys',
          items: takeBalancedFour(raw.bento.boys, raw.carousels.boys, 'boys'),
        },
        {
          id: 'bento-mens',
          title: 'Style Up for Men',
          segment: 'mens',
          items: takeBalancedFour(raw.bento.mens, raw.carousels.mens, 'mens'),
        },
      ];

      const electronicsCards = raw.carousels.electronics
        .slice(0, 4)
        .map((row) => normalizeCard(row, 'electronics'));

      const carousels = [
        {
          id: 'carousel-girls',
          title: 'Elegant Baby Girl Wear',
          segment: 'girls',
          items: buildCarouselItems(bentoSections[0].items, raw.carousels.girls, 'girls'),
        },
        {
          id: 'carousel-boys',
          title: 'Trendy Looks for Boys',
          segment: 'boys',
          items: buildCarouselItems(bentoSections[2].items, raw.carousels.boys, 'boys'),
        },
        {
          id: 'carousel-womens',
          title: 'Trendy Outfits for Women',
          segment: 'womens',
          items: buildCarouselItems(bentoSections[1].items, raw.carousels.womens, 'womens'),
        },
        {
          id: 'carousel-mens',
          title: 'Dress Sharp, Look Smart',
          segment: 'mens',
          items: buildCarouselItems(bentoSections[3].items, raw.carousels.mens, 'mens'),
        },
      ];

      publicHomeCache = {
        quickCategories: QUICK_CATEGORIES,
        heroSlides: HOME_HERO_SLIDES,
        promoStrips: HOME_PROMO_STRIPS,
        bentoSections,
        electronicsShowcase: {
          id: 'showcase-electronics',
          title: 'Premium Smart Electronics',
          segment: 'electronics',
          items: electronicsCards,
        },
        carousels,
        trustBadges: TRUST_BADGES,
      };
      publicHomeCachedAt = Date.now();
      return publicHomeCache;
    })();

    try {
      return await homeRefreshInFlight;
    } finally {
      homeRefreshInFlight = null;
    }
  }

  async function buildBaseHomePayload() {
    if (publicHomeCache) {
      if (Date.now() - publicHomeCachedAt >= HOME_CACHE_TTL_MS && !homeRefreshInFlight) {
        refreshHomePayload().catch(() => {});
      }
      return publicHomeCache;
    }
    return refreshHomePayload();
  }

  return {
    async getHome() {
      const baseHome = await buildBaseHomePayload();
      return {
        ...baseHome,
        browseHistory: [],
      };
    },

    async listBySegment(segmentName, query) {
      const cfg = resolveSegmentByName(segmentName);
      if (!cfg) {
        throw new AppError(`Unsupported catalog segment "${segmentName}".`, 400, 'INVALID_SEGMENT');
      }

      const page = Number(query.page || 1);
      const pageSize = Number(query.pageSize || 20);
      const cacheKey = `seg:${cfg.segment}:${JSON.stringify({
        categoryName: query.categoryName || '',
        gender: query.gender || '',
        productName: query.productName || '',
        productList: query.productList || '',
        search: query.search ?? query.q ?? '',
        brandName: query.brandName || '',
        color: query.color || '',
        minPrice: query.minPrice ?? '',
        maxPrice: query.maxPrice ?? '',
        inStockOnly: query.inStockOnly ?? '',
        sortBy: query.sortBy || 'newest',
        page,
        pageSize,
      })}`;

      return cachedQuery(cacheKey, async () => {
        const { rows, totalRecords } = await repo.getSegmentProducts({
          segmentCfg: cfg,
          categoryName: query.categoryName,
          gender: query.gender,
          productName: query.productName,
          productList: query.productList,
          search: query.search ?? query.q,
          brandName: query.brandName,
          color: query.color,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          inStockOnly: query.inStockOnly,
          sortBy: query.sortBy,
          page,
          pageSize,
        });

        const items = rows.map((row) => normalizeCard(row, cfg.segment));
        this.prewarmSlotOneImages(items.map((i) => i.categoryId));

        return {
          segment: cfg.segment,
          page,
          pageSize,
          totalRecords,
          totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
          items,
        };
      });
    },

    async search({
      q,
      segment = 'all',
      categoryName,
      minPrice,
      maxPrice,
      inStockOnly,
      sortBy = 'relevance',
      page = 1,
      pageSize = 20,
    }) {
      const cacheKey = `search:${q || ''}:${segment}:${categoryName || ''}:${minPrice ?? ''}:${maxPrice ?? ''}:${inStockOnly ?? ''}:${sortBy}:${page}:${pageSize}`;
      return cachedQuery(cacheKey, async () => {
      const wantPaged = page > 1 || categoryName || minPrice !== undefined || maxPrice !== undefined || inStockOnly !== undefined;
      const singleTableSeg = ['womens', 'mens', 'girls', 'boys'].includes(segment) ? segment : null;
      const filtersBase = {
        categoryName,
        minPrice,
        maxPrice,
        inStockOnly,
        sortBy,
        page,
        pageSize,
        returnPaged: true,
      };

      const tasks = [];
      if (segment === 'all' || segment === 'apparel' || singleTableSeg) {
        const fetchSize = segment === 'all' ? Math.min(page * pageSize, 500) : pageSize;
        const fetchPage = segment === 'all' ? 1 : page;
        tasks.push(
          repo
            .searchApparel(q, {
              ...filtersBase,
              segment: singleTableSeg,
              page: fetchPage,
              pageSize: fetchSize,
            })
            .then((res) => {
              const rows = Array.isArray(res) ? res : res?.rows || [];
              const total = Array.isArray(res) ? rows.length : Number(res?.totalRecords || rows.length);
              return {
                totalRecords: total,
                items: rows.map((row) => normalizeCard(row, row.SegKey)),
              };
            })
        );
      }
      if (segment === 'all' || segment === 'electronics') {
        const fetchSize = segment === 'all' ? Math.min(page * pageSize, 500) : pageSize;
        const fetchPage = segment === 'all' ? 1 : page;
        tasks.push(
          repo
            .searchElectronics(q, {
              ...filtersBase,
              page: fetchPage,
              pageSize: fetchSize,
            })
            .then((res) => {
              const rows = Array.isArray(res) ? res : res?.rows || [];
              const total = Array.isArray(res) ? rows.length : Number(res?.totalRecords || rows.length);
              return {
                totalRecords: total,
                items: rows.map((row) => normalizeCard(row, 'electronics')),
              };
            })
        );
      }

      const results = await Promise.all(tasks);
      let merged = results.flatMap((r) => r.items);
      const totalRecords =
        segment === 'all'
          ? results.reduce((sum, r) => sum + r.totalRecords, 0)
          : results[0]?.totalRecords ?? merged.length;

      if (segment === 'all') {
        if (sortBy === 'price_asc') merged.sort((a, b) => a.finalPrice - b.finalPrice);
        else if (sortBy === 'price_desc') merged.sort((a, b) => b.finalPrice - a.finalPrice);
        else if (sortBy === 'discount_desc') merged.sort((a, b) => b.discount - a.discount);
        const start = (page - 1) * pageSize;
        merged = merged.slice(start, start + pageSize);
      } else if (!wantPaged && merged.length > pageSize) {
        merged = merged.slice(0, pageSize);
      }

      this.prewarmSlotOneImages(merged.map((i) => i.categoryId));

      return {
        query: q,
        segment,
        page,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        count: totalRecords,
        items: merged,
      };
      });
    },

    async getProductDetail(categoryId) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Unknown CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const [row, reviewsData] = await Promise.all([
        repo.getProductDetailRaw(cfg, categoryId),
        repo.getProductReviews(categoryId, 1, 5),
      ]);

      if (!row) {
        throw new AppError(`Product "${categoryId}" not found or inactive.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const slots = [];
      for (let i = 1; i <= 5; i += 1) {
        const present = row[`hasImg${i}`] || row[`img${i}`] || row[`Img${i}`];
        if (present) slots.push(i);
      }
      const images = slots.length
        ? slots.map((s) => buildImageUrl(categoryId, s))
        : [buildImageUrl(categoryId, 1)];

      if (cfg.segment === 'electronics') {
        const totalStock = Number.parseInt(row.TotalStock || '0', 10) || 0;
        const mrp = parseNum(row.MRPPrice);
        const finalPrice = parseNum(row.FinalPrice);
        return {
          categoryId: row.CategoryID,
          segment: 'electronics',
          categoryName: row.CategotyType || '',
          productName: row.ProductName,
          brandName: row.BrandName || '',
          color: row.Color || '',
          price: mrp,
          finalPrice: finalPrice || mrp,
          discount: parseNum(row.Discount),
          dealLabel: formatDiscountLabel(row.Discount, mrp, finalPrice),
          description: row.Description || '',
          isAvailable: row.IsAvailable || '',
          isActive: row.IsActive || '',
          ownerEmail: row.OwnerEmailID || '',
          totalStock,
          sizes: [{ size: 'STANDARD', available: totalStock > 0, stock: totalStock }],
          specs: {
            modelNumber: row.ModelNumber,
            modelName: row.ModelName,
            boxContents: row.BoxContents,
            warranty: row.WarrantyDescription,
            manufacturer: row.Manufacturer,
            packer: row.Packer,
            itemWeight: row.ItemWeight,
            bluetoothVersion: row.BluetoothVersion,
            bluetoothRange: row.BluetoothRange,
            batteryCharge: row.BatteryCharge,
            batteryAverage: row.BatteryAverage,
            noiseControl: row.NoiseControl,
            frequencyRange: row.FrequencyRange,
            audioDriverType: row.AudioDriverType,
            audioDriverSize: row.AudioDriverSize,
            soundMode: row.SoundMode,
            outputPower: row.OutputPower,
            country: row.Country,
          },
          images,
          ratingSummary: {
            averageRating: Number((reviewsData.summary.averageRating || 0).toFixed(1)),
            totalReviews: reviewsData.summary.totalReviews || 0,
          },
          recentReviews: reviewsData.reviews,
        };
      }

      const sizes = extractApparelSizes(row);
      const totalStock = sizes.reduce((sum, s) => sum + s.stock, 0);
      const mrp = parseNum(row.Price);
      const finalPrice = parseNum(row.FinalPrice);

      return {
        categoryId: row.CategoryID,
        segment: cfg.segment,
        categoryName: row.CategoryName || '',
        productName: row.ProductName,
        brandName: row.BrandName || '',
        color: row.Color || '',
        price: mrp,
        finalPrice: finalPrice || mrp,
        discount: parseNum(row.Discount),
        dealLabel: formatDiscountLabel(row.Discount, mrp, finalPrice),
        description: row.Description || '',
        isAvailable: row.IsAvailable || '',
        isActive: row.IsActive || '',
        ownerEmail: row.OwnerEmailId || '',
        totalStock,
        sizes,
        specs: {
          gender: row.Gender,
          material: row.Material,
          pattern: row.Pattern,
          style: row.Style,
          fitType: row.FitType,
          pantLength: row.PantLength,
          sleeveType: row.Sleevetype,
          neckStyle: row.Neckstyle,
          closureType: row.Closuretype,
          manufacturer: row.Manufacturer,
          packer: row.Packer,
          itemWeight: row.ItemWeight,
          includedComponents: row.IncludedComponents,
          genericName: row.GenericName,
        },
        images,
        ratingSummary: {
          averageRating: Number((reviewsData.summary.averageRating || 0).toFixed(1)),
          totalReviews: reviewsData.summary.totalReviews || 0,
        },
        recentReviews: reviewsData.reviews,
      };
    },

    async warmHomeCache() {
      const home = await refreshHomePayload();
      // Pre-warm above-the-fold slot-1 images in small chunks without flooding startup SQL pools
      const ids = [];
      const seen = new Set();
      const collect = (list) => {
        for (const item of list || []) {
          if (item?.categoryId && !seen.has(item.categoryId)) {
            seen.add(item.categoryId);
            ids.push(item.categoryId);
          }
        }
      };
      for (const bento of home.bentoSections || []) collect(bento.items);
      collect(home.electronicsShowcase?.items);

      const topIds = ids.slice(0, 16);
      if (typeof repo.getSlotOneImagesBatch === 'function') {
        const warmTask = prewarmQueue
          .catch(() => {})
          .then(async () => {
            const imgMap = await repo.getSlotOneImagesBatch(topIds);
            for (const id of topIds) {
              const raw = imgMap?.get(id.toUpperCase());
              if (raw) this.setCachedImageValue(`${id.toUpperCase()}_1`, raw);
            }
          })
          .catch(() => {});
        prewarmQueue = warmTask.then(() => undefined);
        await warmTask;
      } else if (topIds.length) {
        await Promise.allSettled(topIds.slice(0, 6).map((id) => this.getProductImageBinary(id, 1)));
      }
      return home;
    },

    invalidateProductImageCache(categoryId, slot) {
      if (!categoryId) return;
      const prefix = `${String(categoryId).trim().toUpperCase()}_`;
      if (slot !== undefined) {
        imageCache.delete(`${prefix}${slot}`);
      } else {
        for (const key of imageCache.keys()) {
          if (key.startsWith(prefix)) imageCache.delete(key);
        }
      }
      publicHomeCache = null;
      publicHomeCachedAt = 0;
      homeRefreshInFlight = null;
      lookupCache.clear();
      queryCache.clear();
    },

    invalidateHomeCache() {
      publicHomeCache = null;
      publicHomeCachedAt = 0;
      homeRefreshInFlight = null;
      lookupCache.clear();
      queryCache.clear();
    },

    setCachedImageValue(cacheKey, raw) {
      const buffer = stripDataUriToBuffer(raw);
      if (!buffer || !buffer.length) return null;
      const [idPart, slotPart] = cacheKey.split('_');
      const value = {
        buffer,
        mimeType: detectImageMime(buffer),
        etag: `W/"${idPart}-${slotPart}-${buffer.length}"`,
      };
      if (imageCache.size >= IMAGE_CACHE_MAX) {
        const oldestKey = imageCache.keys().next().value;
        if (oldestKey) imageCache.delete(oldestKey);
      }
      imageCache.set(cacheKey, { value, cachedAt: Date.now() });
      return value;
    },

    prewarmSlotOneImages(categoryIds = []) {
      if (typeof repo.getSlotOneImagesBatch !== 'function') return;
      const now = Date.now();
      const missingIds = [];
      for (const rawId of categoryIds || []) {
        const cleanId = String(rawId || '').trim();
        if (!cleanId) continue;
        const cacheKey = `${cleanId.toUpperCase()}_1`;
        const cached = imageCache.get(cacheKey);
        if (cached && now - cached.cachedAt < IMAGE_CACHE_TTL_MS) continue;
        if (inFlightImages.has(cacheKey)) continue;
        missingIds.push(cleanId);
      }
      // Keep background batch prewarm small (visible first 6 cards) and strictly serialized so msnodesqlv8 never stalls interactive queries
      const uniqueMissing = Array.from(new Set(missingIds)).slice(0, 6);
      if (!uniqueMissing.length) return;

      const batchPromise = prewarmQueue
        .catch(() => {})
        .then(() => repo.getSlotOneImagesBatch(uniqueMissing))
        .then((imgMap) => {
          const out = new Map();
          for (const id of uniqueMissing) {
            const cacheKey = `${id.toUpperCase()}_1`;
            const raw = imgMap?.get(id.toUpperCase());
            const val = raw ? this.setCachedImageValue(cacheKey, raw) : null;
            out.set(cacheKey, val);
          }
          return out;
        })
        .catch(() => new Map());

      prewarmQueue = batchPromise.then(() => undefined);

      for (const id of uniqueMissing) {
        const cacheKey = `${id.toUpperCase()}_1`;
        const p = batchPromise
          .then((map) => map.get(cacheKey) || null)
          .finally(() => {
            inFlightImages.delete(cacheKey);
          });
        inFlightImages.set(cacheKey, p);
      }
    },

    async getProductImageBinary(categoryId, slot) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const cacheKey = `${String(categoryId).trim().toUpperCase()}_${slot}`;
      const cached = imageCache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < IMAGE_CACHE_TTL_MS) {
        imageCache.delete(cacheKey);
        imageCache.set(cacheKey, cached);
        return cached.value;
      }

      const pending = inFlightImages.get(cacheKey);
      if (pending) {
        const resolved = await pending;
        if (resolved) return resolved;
      }

      const fetchPromise = (async () => {
        const raw = await repo.getProductImageBinaryBySlot(cfg, categoryId, slot);
        const value = this.setCachedImageValue(cacheKey, raw);
        if (!value) {
          throw new AppError(`Image slot ${slot} not found for ${categoryId}.`, 404, 'IMAGE_NOT_FOUND');
        }
        return value;
      })().finally(() => {
        inFlightImages.delete(cacheKey);
      });

      inFlightImages.set(cacheKey, fetchPromise);
      return fetchPromise;
    },

    async getLookups(type) {
      const cacheKey = `lookup:${type}`;
      const cached = lookupCache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < LOOKUP_CACHE_TTL_MS) {
        return cached.data;
      }
      const items = await repo.getLookupItems(type);
      if (!items) {
        throw new AppError(
          `Unknown lookup type "${type}". Valid types: ${Object.keys(repo.LOOKUP_QUERIES).join(', ')}`,
          400,
          'INVALID_LOOKUP_TYPE'
        );
      }
      const data = { type, items };
      lookupCache.set(cacheKey, { data, cachedAt: Date.now() });
      return data;
    },

    async getElectronicsFieldLookups() {
      const cacheKey = 'lookup:electronics-fields';
      const cached = lookupCache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < LOOKUP_CACHE_TTL_MS) {
        return cached.data;
      }
      const fields = await repo.getElectronicsFieldLookups();
      const data = { fields };
      lookupCache.set(cacheKey, { data, cachedAt: Date.now() });
      return data;
    },

    async getReviews(categoryId, page = 1, pageSize = 10) {
      const data = await repo.getProductReviews(categoryId, page, pageSize);
      return {
        categoryId,
        averageRating: Number((data.summary.averageRating || 0).toFixed(1)),
        totalReviews: data.summary.totalReviews || 0,
        page,
        pageSize,
        reviews: data.reviews.map((r) => ({
          id: r.Id,
          ratingValue: r.RatingValue,
          reviewMessage: r.ReviewMessage,
          reviewerEmail: r.ReviewCustomerEmailid,
          createdDate: r.CreatedDate,
        })),
      };
    },

    async createReviewUnsupported() {
      throw new NotImplementedFeatureError(
        'Submit product review',
        'usp_InsertProductRating declares @ProductId INT while ProductRatings.ProductId stores string prefixes (WPID/MPID/FKPID/MKPID).'
      );
    },

    async recordBrowseHistory(mobileNo, categoryId) {
      await repo.insertBrowseHistory(mobileNo, categoryId);
    },

    async getBrowseHistory(mobileNo) {
      const rawIds = await repo.getBrowseHistoryCategoryIds(mobileNo);
      const validIds = rawIds.filter((id) => VALID_CATEGORY_ID_REGEX.test(id));
      if (!validIds.length) return [];

      const apparelIds = validIds.filter((id) => !id.toUpperCase().startsWith('EPID'));
      const electronicsIds = validIds.filter((id) => id.toUpperCase().startsWith('EPID')).slice(0, 8);

      const [apparelRows, elecRows] = await Promise.all([
        repo.getApparelByCategoryIdList(apparelIds.slice(0, 12)),
        Promise.all(
          electronicsIds.map((id) => repo.getProductDetailRaw(resolveSegmentByCategoryId(id), id))
        ),
      ]);

      const cards = [
        ...apparelRows.map((row) => normalizeCard(row)),
        ...elecRows.filter(Boolean).map((row) => normalizeCard(row, 'electronics')),
      ];
      return cards;
    },
  };
}

module.exports = {
  normalizeCard,
  extractApparelSizes,
  createProductsService,
  productsService: createProductsService(),
};
