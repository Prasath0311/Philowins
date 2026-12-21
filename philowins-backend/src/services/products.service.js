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

function takeBalancedFour(primaryRows, fallbackRows, segment) {
  const merged = [...primaryRows, ...fallbackRows];
  const seen = new Set();
  const out = [];
  for (const row of merged) {
    const id = row.CategoryID;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(normalizeCard(row, segment));
    if (out.length === 4) break;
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
  const HOME_CACHE_TTL_MS = 5 * 60 * 1000;

  const imageCache = new Map();
  const IMAGE_CACHE_MAX = 250;
  const IMAGE_CACHE_TTL_MS = 10 * 60 * 1000;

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
          items: raw.carousels.girls.slice(0, 8).map((row) => normalizeCard(row, 'girls')),
        },
        {
          id: 'carousel-boys',
          title: 'Trendy Looks for Boys',
          segment: 'boys',
          items: raw.carousels.boys.slice(0, 8).map((row) => normalizeCard(row, 'boys')),
        },
        {
          id: 'carousel-womens',
          title: 'Trendy Outfits for Women',
          segment: 'womens',
          items: raw.carousels.womens.slice(0, 8).map((row) => normalizeCard(row, 'womens')),
        },
        {
          id: 'carousel-mens',
          title: 'Dress Sharp, Look Smart',
          segment: 'mens',
          items: raw.carousels.mens.slice(0, 8).map((row) => normalizeCard(row, 'mens')),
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
      if (Date.now() - publicHomeCachedAt >= HOME_CACHE_TTL_MS) {
        refreshHomePayload().catch(() => undefined);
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

      const { rows, totalRecords } = await repo.getSegmentProducts({
        segmentCfg: cfg,
        categoryName: query.categoryName,
        gender: query.gender,
        productName: query.productName,
        productList: query.productList,
        page: query.page,
        pageSize: query.pageSize,
      });

      return {
        segment: cfg.segment,
        page: query.page,
        pageSize: query.pageSize,
        totalRecords,
        items: rows.map((row) => normalizeCard(row, cfg.segment)),
      };
    },

    async search({ q, segment }) {
      const tasks = [];
      if (segment === 'all' || segment === 'apparel') {
        tasks.push(
          repo.searchApparel(q).then((rows) => rows.map((row) => normalizeCard(row)))
        );
      }
      if (segment === 'all' || segment === 'electronics') {
        tasks.push(
          repo.searchElectronics(q).then((rows) => rows.map((row) => normalizeCard(row, 'electronics')))
        );
      }

      const results = await Promise.all(tasks);
      const merged = results.flat();
      return {
        query: q,
        count: merged.length,
        items: merged,
      };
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
      // Pre-warm slot-1 images for bentos, electronics, and carousels in bounded batches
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
      for (const car of home.carousels || []) collect(car.items);

      for (let i = 0; i < ids.length; i += 8) {
        await Promise.allSettled(ids.slice(i, i + 8).map((id) => this.getProductImageBinary(id, 1)));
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
      publicHomeCachedAt = 0;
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

      const raw = await repo.getProductImageBinaryBySlot(cfg, categoryId, slot);
      const buffer = stripDataUriToBuffer(raw);

      if (!buffer || !buffer.length) {
        throw new AppError(`Image slot ${slot} not found for ${categoryId}.`, 404, 'IMAGE_NOT_FOUND');
      }

      const value = {
        buffer,
        mimeType: detectImageMime(buffer),
        etag: `W/"${categoryId}-${slot}-${buffer.length}"`,
      };
      if (imageCache.size >= IMAGE_CACHE_MAX) {
        const oldestKey = imageCache.keys().next().value;
        if (oldestKey) imageCache.delete(oldestKey);
      }
      imageCache.set(cacheKey, { value, cachedAt: Date.now() });
      return value;
    },

    async getLookups(type) {
      const items = await repo.getLookupItems(type);
      if (!items) {
        throw new AppError(
          `Unknown lookup type "${type}". Valid types: ${Object.keys(repo.LOOKUP_QUERIES).join(', ')}`,
          400,
          'INVALID_LOOKUP_TYPE'
        );
      }
      return { type, items };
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
