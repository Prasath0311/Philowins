const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const { SEGMENT_CONFIG, resolveSegmentByCategoryId, resolveSegmentByName } = require('../utils/categoryPrefix');
const { buildProductImagePath } = require('../utils/imageMime');
const productsRepository = require('../repositories/products.repository');
const sellerRepository = require('../repositories/seller.repository');
const { productsService } = require('./products.service');
const { normalizeOrderRow } = require('./orders.service');

const ALL_SEGMENTS = ['womens', 'mens', 'girls', 'boys', 'electronics'];

function buildImageUrl(categoryId) {
  return buildProductImagePath(categoryId, 1);
}

function toIntOrZero(val) {
  const parsed = Number.parseInt(String(val ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseSortableTimestamp(dateStr) {
  if (!dateStr) return 0;
  const raw = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)) {
    const isoParsed = Date.parse(raw.replace(/\s+/, 'T'));
    if (Number.isFinite(isoParsed)) return isoParsed;
  }
  const normalizedMeridiem = raw
    .replace(/\s+/g, ' ')
    .replace(/(\d)(AM|PM)\b/i, '$1 $2');
  const parsed = Date.parse(normalizedMeridiem);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeSellerProductRow(row, segment) {
  const isElec = segment === 'electronics';
  const stockBySize = isElec
    ? null
    : {
        XS: toIntOrZero(row.StockQuantityForXSMALL),
        S: toIntOrZero(row.StockQuantityForSMALL),
        M: toIntOrZero(row.StockQuantityForMEDIUM),
        L: toIntOrZero(row.StockQuantityForLARGE),
        XL: toIntOrZero(row.StockQuantityForXTRALARGE),
        XXL: toIntOrZero(row.StockQuantityFor2EXTRALARGE),
        XXXL: toIntOrZero(row.StockQuantityFor3EXTRALARGE),
        XXXXL: toIntOrZero(row.StockQuantityFor4EXTRALARGE),
      };

  const sizeFlags = isElec
    ? null
    : {
        XS: row.XSSize || '',
        S: row.SSize || '',
        M: row.MSize || '',
        L: row.LSize || '',
        XL: row.XLSize || '',
        XXL: row.XXLSize || '',
        XXXL: row.XXXLSize || '',
        XXXXL: row.XXXXLSize || '',
      };

  const explicitStock = Number.parseInt(String(row.TotalStock ?? ''), 10);
  const summedSizeStock = stockBySize
    ? Object.values(stockBySize).reduce((acc, qty) => acc + qty, 0)
    : 0;
  const totalStock = Number.isFinite(explicitStock) ? explicitStock : summedSizeStock;
  const rawStockBySize = isElec
    ? null
    : {
        XS: row.StockQuantityForXSMALL != null ? String(row.StockQuantityForXSMALL).trim() : '',
        S: row.StockQuantityForSMALL != null ? String(row.StockQuantityForSMALL).trim() : '',
        M: row.StockQuantityForMEDIUM != null ? String(row.StockQuantityForMEDIUM).trim() : '',
        L: row.StockQuantityForLARGE != null ? String(row.StockQuantityForLARGE).trim() : '',
        XL: row.StockQuantityForXTRALARGE != null ? String(row.StockQuantityForXTRALARGE).trim() : '',
        XXL: row.StockQuantityFor2EXTRALARGE != null ? String(row.StockQuantityFor2EXTRALARGE).trim() : '',
        XXXL: row.StockQuantityFor3EXTRALARGE != null ? String(row.StockQuantityFor3EXTRALARGE).trim() : '',
        XXXXL: row.StockQuantityFor4EXTRALARGE != null ? String(row.StockQuantityFor4EXTRALARGE).trim() : '',
      };

  return {
    segment,
    categoryId: row.CategoryID,
    productId: row.ProductID || row.CategoryID || '',
    productName: row.ProductName || '',
    brandName: row.BrandName || '',
    categoryName: row.CategoryName || row.CategotyType || '',
    categoryType: row.CategotyType || row.CategoryName || '',
    material: row.Material || '',
    color: row.Color || '',
    size: row.Size || '',
    pattern: row.Pattern || '',
    style: row.Style || row.ProductType || '',
    price: Number.parseFloat(row.Price || row.MRPPrice || '0') || 0,
    mrpPrice: Number.parseFloat(row.MRPPrice || row.Price || '0') || 0,
    discount: Number.parseFloat(row.Discount || '0') || 0,
    finalPrice: Number.parseFloat(row.FinalPrice || '0') || 0,
    isAvailable: row.IsAvailable ?? '',
    dateAdded: row.DateAdded || row.CreatedDate || '',
    createdDate: row.CreatedDate || row.DateAdded || '',
    description: row.Description || '',
    isActive: row.IsActive ?? '',
    gender: row.Gender || '',
    fitType: row.FitType || '',
    pantLength: row.PantLength || '',
    sleeveType: row.Sleevetype || '',
    neckStyle: row.Neckstyle || '',
    closureType: row.Closuretype || '',
    ownerEmail: row.OwnerEmailId || row.OwnerEmailID || '',
    manufacturer: row.Manufacturer || '',
    packer: row.Packer || '',
    itemWeight: row.ItemWeight || '',
    includedComponents: row.IncludedComponents || row.BoxContents || '',
    genericName: row.GenericName || row.ProductList || '',
    rank: row.Rank != null ? String(row.Rank) : '',
    sizeFlags,
    stockBySize,
    rawStockBySize,
    totalStock,
    modelNumber: row.ModelNumber || '',
    modelName: row.ModelName || '',
    boxContents: row.BoxContents || '',
    ageRange: row.AgeRange || '',
    country: row.Country || '',
    numberOfItems: row.NumberofItems != null ? String(row.NumberofItems) : '',
    globalTradeIdentificationNumber: row.GlobalTradeIdentificationNumber || '',
    importerContactInformation: row.ImporterContactInformation || '',
    manufacturerContactInformation: row.ManufacturerContactInformation || '',
    packerContactInformation: row.PackerContactInformation || '',
    itemTypeName: row.ItemTypeName || '',
    warranty: row.WarrantyDescription || '',
    warrantyDescription: row.WarrantyDescription || '',
    headphonesEarPlacement: row.HeadphonesEarPlacement || '',
    headphoneFormFactor: row.HeadphoneFormFactor || '',
    earpieceShape: row.EarpieceShape || '',
    controlType: row.ControlType || '',
    controlMethod: row.ControlMethod || '',
    batteryCharge: row.BatteryCharge || '',
    batteryAverage: row.BatteryAverage || '',
    impedanceUnitOfMeasure: row.ImpedanceUnitofMeasure || '',
    noiseControl: row.NoiseControl || '',
    frequencyRange: row.FrequencyRange || '',
    audioDriverType: row.AudioDriverType || '',
    audioDriverSize: row.AudioDriverSize || '',
    headphoneJack: row.HeadphoneJack || '',
    networkConnectivityTechnology: row.NetworkConnectivityTechnology || '',
    wirelessTechnologyType: row.WirelessTechnologyType || '',
    bluetoothRange: row.BluetoothRange || '',
    bluetoothVersion: row.BluetoothVersion || '',
    normalizeProductName: row.NormalizeProductName || '',
    productList: row.ProductList || '',
    productType: row.ProductType || '',
    soundMode: row.SoundMode || '',
    outputPower: row.OutputPower || '',
    loudSpeakerFrequencyRange: row.LoudSpeakerFrequencyRange || '',
    imageUrl: buildImageUrl(row.CategoryID),
  };
}

function createSellerService({
  sellerRepo = sellerRepository,
  prodRepo = productsRepository,
  prodService = null,
} = {}) {
  const activeProdService = prodService || (sellerRepo === sellerRepository ? productsService : null);
  const sortCombinedProducts = (list, sortBy = 'newest') => {
    list.sort((a, b) => {
      if (sortBy === 'price_asc') return (a.finalPrice || 0) - (b.finalPrice || 0);
      if (sortBy === 'price_desc') return (b.finalPrice || 0) - (a.finalPrice || 0);
      if (sortBy === 'stock_asc') return (a.totalStock || 0) - (b.totalStock || 0);
      if (sortBy === 'stock_desc') return (b.totalStock || 0) - (a.totalStock || 0);
      if (sortBy === 'name_asc') return String(a.productName || '').localeCompare(String(b.productName || ''));
      const tsDiff = parseSortableTimestamp(b.dateAdded) - parseSortableTimestamp(a.dateAdded);
      if (sortBy === 'oldest') {
        if (tsDiff !== 0) return -tsDiff;
        return String(a.categoryId).localeCompare(String(b.categoryId));
      }
      if (tsDiff !== 0) return tsDiff;
      return String(b.categoryId).localeCompare(String(a.categoryId));
    });
    return list;
  };
  return {
    async getDashboard(ownerEmail, dateStr) {
      const targetDate = dateStr || new Date().toISOString().slice(0, 10);
      const raw = await sellerRepo.getSellerDashboardData(ownerEmail, targetDate);

      // Compensate confirmed bug in SP_GetActiveProductCountsforSeller:
      // MaleCount actually holds MaleKids count and MaleKidsCount holds Mens count.
      const rc = raw.rawProductCounts || {};
      const activeCounts = {
        womens: Number(rc.WomensCount || 0),
        mens: Number(rc.MaleKidsCount || 0),
        femaleKids: Number(rc.FemaleKidsCount || 0),
        maleKids: Number(rc.MaleCount || 0),
        electronics: Number(raw.electronicsTotalCount || 0),
      };
      activeCounts.total =
        activeCounts.womens +
        activeCounts.mens +
        activeCounts.femaleKids +
        activeCounts.maleKids +
        activeCounts.electronics;

      return {
        date: targetDate,
        kpis: {
          totalSales: Number(raw.summary.TotalSales ?? raw.totalSales ?? 0),
          totalOrders: Number(raw.summary.TotalOrders ?? raw.paidOrders ?? 0),
          dailySales: Number(raw.summary.DailySales ?? raw.dailySales ?? 0),
          dailyOrders: Number(raw.summary.DailyOrders ?? raw.todayPaidOrders ?? 0),
          pendingOrders: raw.pendingOrders,
          notPackedOrders: raw.notPackedOrders,
          todayProductsSold: raw.todayProductsSold,
          refunds: 0,
          returns: 0,
        },
        activeProducts: activeCounts,
        orderStatusChart: (raw.chart || []).map((c) => ({
          status: c.PaymentStatus || 'Unknown',
          count: Number(c.Total || 0),
        })),
      };
    },

    async listProducts(
      ownerEmail,
      {
        segment = 'all',
        status = 'active',
        date,
        search,
        q,
        categoryName,
        brandName,
        stockStatus = 'all',
        minPrice,
        maxPrice,
        sortBy = 'newest',
        pageIndex = 1,
        pageSize = 20,
      }
    ) {
      const normalizedSegment = String(segment || 'all').trim().toLowerCase();
      const searchText = String(search ?? q ?? '').trim();
      const hasExtraFilters = Boolean(
        categoryName ||
          brandName ||
          (stockStatus && stockStatus !== 'all') ||
          minPrice !== undefined ||
          maxPrice !== undefined ||
          (sortBy && sortBy !== 'newest')
      );
      const extraFilters = hasExtraFilters
        ? { categoryName, brandName, stockStatus, minPrice, maxPrice, sortBy }
        : undefined;

      if (normalizedSegment === 'all') {
        const fetchLimit = Math.min(pageIndex * pageSize, 2000);
        let segmentCounts = {};
        let totalRecords = 0;
        const combined = [];
        const seenKeys = new Set();

        if (typeof sellerRepo.listAllMainProductsPaged === 'function') {
          const [mainRes, elecRes] = await Promise.all([
            sellerRepo.listAllMainProductsPaged(ownerEmail, {
              status,
              date,
              search: searchText,
              categoryName,
              brandName,
              stockStatus,
              minPrice,
              maxPrice,
              sortBy,
              fetchLimit,
            }),
            sellerRepo.listSellerProductsPaged(
              ownerEmail,
              SEGMENT_CONFIG.electronics,
              1,
              fetchLimit,
              date,
              status,
              searchText,
              extraFilters || {}
            ),
          ]);

          segmentCounts = {
            ...mainRes.segmentCounts,
            electronics: Number(elecRes.totalRecords || 0),
          };
          totalRecords =
            segmentCounts.womens +
            segmentCounts.mens +
            segmentCounts.girls +
            segmentCounts.boys +
            segmentCounts.electronics;

          for (const row of mainRes.rows || []) {
            const segKey = row.SegKey || 'womens';
            const normalized = normalizeSellerProductRow(row, segKey);
            const dedupeKey = `${segKey}_${normalized.categoryId}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              combined.push(normalized);
            }
          }
          for (const row of elecRes.rows || []) {
            const normalized = normalizeSellerProductRow(row, 'electronics');
            const dedupeKey = `electronics_${normalized.categoryId}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              combined.push(normalized);
            }
          }
        } else {
          const perSegmentResults = await Promise.all(
            ALL_SEGMENTS.map(async (segKey) => {
              const cfg = SEGMENT_CONFIG[segKey];
              const res = await sellerRepo.listSellerProductsPaged(
                ownerEmail,
                cfg,
                1,
                fetchLimit,
                date,
                status,
                searchText,
                extraFilters
              );
              return { segKey, rows: res.rows || [], totalRecords: Number(res.totalRecords || 0) };
            })
          );

          for (const res of perSegmentResults) {
            segmentCounts[res.segKey] = res.totalRecords;
            totalRecords += res.totalRecords;
            for (const row of res.rows) {
              const normalized = normalizeSellerProductRow(row, res.segKey);
              const dedupeKey = `${res.segKey}_${normalized.categoryId}`;
              if (!seenKeys.has(dedupeKey)) {
                seenKeys.add(dedupeKey);
                combined.push(normalized);
              }
            }
          }
        }

        sortCombinedProducts(combined, sortBy);

        const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
        const start = (pageIndex - 1) * pageSize;
        const pageItems = combined.slice(start, start + pageSize);
        activeProdService?.prewarmSlotOneImages?.(pageItems.map((i) => i.categoryId));

        return {
          segment: 'all',
          status,
          date: date || null,
          search: searchText || null,
          sortBy,
          stockStatus,
          pageIndex,
          pageSize,
          totalRecords,
          totalPages,
          segmentCounts,
          items: pageItems,
        };
      }

      const cfg = resolveSegmentByName(normalizedSegment);
      if (!cfg) {
        throw new AppError(`Invalid seller segment "${segment}".`, 400, 'INVALID_SEGMENT');
      }

      const { rows, totalRecords } = await sellerRepo.listSellerProductsPaged(
        ownerEmail,
        cfg,
        pageIndex,
        pageSize,
        date,
        status,
        searchText,
        extraFilters
      );

      const seenSeg = new Set();
      const dedupedItems = [];
      for (const row of rows || []) {
        const item = normalizeSellerProductRow(row, cfg.segment);
        if (!seenSeg.has(item.categoryId)) {
          seenSeg.add(item.categoryId);
          dedupedItems.push(item);
        }
      }

      activeProdService?.prewarmSlotOneImages?.(dedupedItems.map((i) => i.categoryId));

      return {
        segment: cfg.segment,
        status,
        date: date || null,
        search: searchText || null,
        sortBy,
        stockStatus,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items: dedupedItems,
      };
    },

    async getProductDetail(ownerEmail, categoryId) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const row = sellerRepo.getSellerProductDetailRaw
        ? await sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId)
        : await prodRepo.getProductDetailRaw(cfg, categoryId);

      if (!row) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = row.OwnerEmailId || row.OwnerEmailID || '';
      if (
        productOwner &&
        productOwner.toLowerCase() !== ownerEmail.toLowerCase() &&
        productOwner.toLowerCase() !== ownerEmail.slice(0, 25).toLowerCase()
      ) {
        throw new AppError('You do not own this product.', 403, 'FORBIDDEN');
      }

      const imageSlots = [];
      for (let slot = 1; slot <= 5; slot += 1) {
        const present = row[`hasImg${slot}`] || row[`img${slot}`] || row[`Img${slot}`];
        if (present) {
          imageSlots.push({
            slot,
            imageUrl: buildProductImagePath(categoryId, slot),
          });
        }
      }

      return {
        ...normalizeSellerProductRow(row, cfg.segment),
        imageSlots,
      };
    },

    async createProduct(ownerEmail, payload) {
      const cfg = resolveSegmentByName(payload.segment);
      if (!cfg) {
        throw new AppError('Invalid product segment.', 400, 'INVALID_SEGMENT');
      }

      const categoryId =
        cfg.segment === 'electronics'
          ? await sellerRepo.createElectronicsProduct(ownerEmail, payload)
          : await sellerRepo.createApparelProduct(cfg, ownerEmail, payload);

      productsService.invalidateProductImageCache(categoryId);
      productsService.invalidateHomeCache?.();
      return {
        categoryId,
        segment: cfg.segment,
        message: 'Product created. Upload up to 5 images using PUT /api/v1/seller/products/:categoryId/images/:slot.',
      };
    },

    async updateProduct(ownerEmail, categoryId, patch) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const isElec = cfg.segment === 'electronics';
      const normalizedPatch = { ...patch };

      if (!isElec && normalizedPatch.price !== undefined && normalizedPatch.price !== '' && normalizedPatch.finalPrice === undefined && normalizedPatch.discount !== undefined) {
        const mrp = Number(normalizedPatch.price);
        const disc = Number(normalizedPatch.discount || 0);
        if (mrp > 0 && disc >= 0 && disc <= 95) {
          normalizedPatch.finalPrice = Math.round(mrp * (1 - disc / 100) * 100) / 100;
        }
      }
      if (isElec) {
        const mrpInput = normalizedPatch.mrpPrice !== undefined && normalizedPatch.mrpPrice !== ''
          ? normalizedPatch.mrpPrice
          : normalizedPatch.price;
        if (mrpInput !== undefined && mrpInput !== '') {
          normalizedPatch.mrpPrice = mrpInput;
          if (normalizedPatch.finalPrice === undefined && normalizedPatch.discount !== undefined) {
            const mrp = Number(mrpInput);
            const disc = Number(normalizedPatch.discount || 0);
            if (mrp > 0 && disc >= 0 && disc <= 95) {
              normalizedPatch.finalPrice = Math.round(mrp * (1 - disc / 100) * 100) / 100;
            }
          }
        }
      }

      const updated = isElec
        ? await sellerRepo.updateElectronicsProduct(ownerEmail, categoryId, normalizedPatch)
        : await sellerRepo.updateApparelProduct(cfg, ownerEmail, categoryId, normalizedPatch);

      if (!updated) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      productsService.invalidateProductImageCache(categoryId);
      productsService.invalidateHomeCache?.();
      return this.getProductDetail(ownerEmail, categoryId).catch(() => ({
        categoryId,
        segment: cfg.segment,
        updated: true,
      }));
    },

    async toggleProductStatus(ownerEmail, categoryId, isActive) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const updated = await sellerRepo.setSellerProductActive(cfg, ownerEmail, categoryId, isActive);
      if (!updated) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      productsService.invalidateProductImageCache(categoryId);
      productsService.invalidateHomeCache?.();
      return { categoryId, segment: cfg.segment, isActive };
    },

    async deleteProduct(ownerEmail, categoryId) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const res = await sellerRepo.deleteSellerProduct(cfg, ownerEmail, categoryId);
      if (!res) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      productsService.invalidateProductImageCache(categoryId);
      productsService.invalidateHomeCache?.();
      return {
        categoryId,
        segment: cfg.segment,
        deleted: true,
        mode: res.mode,
      };
    },

    async uploadImage(ownerEmail, categoryId, slot, fileBuffer) {
      if (!fileBuffer || !fileBuffer.length) {
        throw new AppError('Image file is required.', 400, 'IMAGE_REQUIRED');
      }

      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const detail = sellerRepo.getSellerProductDetailRaw
        ? await sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId)
        : await prodRepo.getProductDetailRaw(cfg, categoryId);
      if (!detail) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = detail.OwnerEmailId || detail.OwnerEmailID || '';
      if (
        productOwner &&
        productOwner.toLowerCase() !== ownerEmail.toLowerCase() &&
        productOwner.toLowerCase() !== ownerEmail.slice(0, 25).toLowerCase()
      ) {
        throw new AppError('You do not own this product.', 403, 'FORBIDDEN');
      }

      await sellerRepo.uploadProductImageSlot(cfg, categoryId, slot, fileBuffer);
      productsService.invalidateProductImageCache(categoryId, slot);
      return {
        categoryId,
        slot,
        imageUrl: buildProductImagePath(categoryId, slot),
      };
    },

    async removeImage(ownerEmail, categoryId, slot) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const detail = sellerRepo.getSellerProductDetailRaw
        ? await sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId)
        : await prodRepo.getProductDetailRaw(cfg, categoryId);
      if (!detail) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = detail.OwnerEmailId || detail.OwnerEmailID || '';
      if (
        productOwner &&
        productOwner.toLowerCase() !== ownerEmail.toLowerCase() &&
        productOwner.toLowerCase() !== ownerEmail.slice(0, 25).toLowerCase()
      ) {
        throw new AppError('You do not own this product.', 403, 'FORBIDDEN');
      }

      await sellerRepo.clearProductImageSlot(cfg, categoryId, slot);
      productsService.invalidateProductImageCache(categoryId, slot);
      return {
        categoryId,
        slot,
        removed: true,
      };
    },

    async listOrders(
      ownerEmail,
      { filter, date, search, q, paymentMode = 'all', sortBy = 'newest', pageIndex, pageSize }
    ) {
      const searchText = String(search ?? q ?? '').trim();
      const hasExtra = Boolean((paymentMode && paymentMode !== 'all') || (sortBy && sortBy !== 'newest'));
      const args = [ownerEmail, filter, pageIndex, pageSize, date, searchText];
      if (hasExtra) args.push({ paymentMode, sortBy });
      const { rows, totalRecords } = await sellerRepo.listSellerOrdersPaged(...args);
      const items = rows.map(normalizeOrderRow);
      activeProdService?.prewarmSlotOneImages?.(items.map((i) => i.categoryId));
      return {
        filter,
        date: date || null,
        search: searchText || null,
        paymentMode,
        sortBy,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items,
      };
    },

    async updateOrderPacking(ownerEmail, orderId, { packingStatus, itemId }) {
      const res = await sellerRepo.updateSellerOrderPacking(
        ownerEmail,
        orderId,
        packingStatus,
        itemId
      );
      if (!res || res.rowsAffected === 0) {
        throw new AppError(`Order "${orderId}" not found for your seller account.`, 404, 'ORDER_NOT_FOUND');
      }
      return {
        orderId,
        itemId: itemId || null,
        packingStatus: res.packingStatus,
        packingDate: res.packingDate,
      };
    },

    async getProfile(ownerEmail) {
      const row = await sellerRepo.getSellerProfileDetails(ownerEmail);
      if (!row) {
        throw new AppError('Seller profile not found.', 404, 'SELLER_NOT_FOUND');
      }
      return {
        id: row.id,
        userName: row.UserName || '',
        email: row.Emailid || ownerEmail,
        mobile: row.Mobile || '',
        registrationDate: row.Acc_CreatedDate || '',
        activeStatus: row.ActiveStatus || '',
        extendedProfileSupported: false,
        missingTablesNote:
          'Business Information, Bank Account Information, and Seller Photo/Banner tables do not exist in the 4 restored SQL Server databases.',
      };
    },

    async unsupportedProductMutation() {
      throw new NotImplementedFeatureError(
        'Edit or deactivate single product',
        'No SP exists in DB01/DB04 to edit or deactivate an individual product by CategoryID.'
      );
    },

    async unsupportedFulfillmentMutation() {
      throw new NotImplementedFeatureError(
        'Update order PackingStatus / OrderVerification',
        'No SP exists in __________02PhilowinsCart to update PackingStatus, OrderVerification, or OrderSendDate.'
      );
    },
  };
}

module.exports = {
  createSellerService,
  sellerService: createSellerService(),
};
