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
  const isoCandidate = String(dateStr).trim();
  const parsed = Date.parse(isoCandidate.replace(' ', 'T'));
  if (Number.isFinite(parsed)) return parsed;
  const fallback = Date.parse(isoCandidate);
  return Number.isFinite(fallback) ? fallback : 0;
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

  return {
    segment,
    categoryId: row.CategoryID,
    productId: row.ProductID || row.CategoryID || '',
    productName: row.ProductName || '',
    brandName: row.BrandName || '',
    categoryName: row.CategoryName || row.CategotyType || '',
    material: row.Material || '',
    color: row.Color || '',
    size: row.Size || (isElec ? 'STD' : ''),
    pattern: row.Pattern || '',
    style: row.Style || row.ProductType || '',
    price: Number.parseFloat(row.Price || row.MRPPrice || '0') || 0,
    discount: Number.parseFloat(row.Discount || '0') || 0,
    finalPrice: Number.parseFloat(row.FinalPrice || '0') || 0,
    isAvailable: row.IsAvailable || '',
    dateAdded: row.DateAdded || row.CreatedDate || '',
    description: row.Description || '',
    isActive: row.IsActive || 'Yes',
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
    totalStock,
    modelNumber: row.ModelNumber || '',
    modelName: row.ModelName || '',
    warranty: row.WarrantyDescription || '',
    batteryAverage: row.BatteryAverage || '',
    bluetoothVersion: row.BluetoothVersion || '',
    productType: row.ProductType || '',
    imageUrl: buildImageUrl(row.CategoryID),
  };
}

function createSellerService({
  sellerRepo = sellerRepository,
  prodRepo = productsRepository,
} = {}) {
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

    async listProducts(ownerEmail, { segment = 'all', date, pageIndex = 1, pageSize = 20 }) {
      const normalizedSegment = String(segment || 'all').trim().toLowerCase();

      if (normalizedSegment === 'all') {
        const fetchLimit = Math.min(pageIndex * pageSize, 100);
        const perSegmentResults = await Promise.all(
          ALL_SEGMENTS.map(async (segKey) => {
            const cfg = SEGMENT_CONFIG[segKey];
            const res = await sellerRepo.listSellerProductsPaged(
              ownerEmail,
              cfg,
              1,
              fetchLimit,
              date
            );
            return { segKey, rows: res.rows || [], totalRecords: Number(res.totalRecords || 0) };
          })
        );

        const segmentCounts = {};
        let totalRecords = 0;
        const combined = [];

        for (const res of perSegmentResults) {
          segmentCounts[res.segKey] = res.totalRecords;
          totalRecords += res.totalRecords;
          for (const row of res.rows) {
            combined.push(normalizeSellerProductRow(row, res.segKey));
          }
        }

        combined.sort((a, b) => {
          const tsDiff = parseSortableTimestamp(b.dateAdded) - parseSortableTimestamp(a.dateAdded);
          if (tsDiff !== 0) return tsDiff;
          return String(b.categoryId).localeCompare(String(a.categoryId));
        });

        const start = (pageIndex - 1) * pageSize;
        return {
          segment: 'all',
          date: date || null,
          pageIndex,
          pageSize,
          totalRecords,
          segmentCounts,
          items: combined.slice(start, start + pageSize),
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
        date
      );

      return {
        segment: cfg.segment,
        date: date || null,
        pageIndex,
        pageSize,
        totalRecords,
        items: (rows || []).map((row) => normalizeSellerProductRow(row, cfg.segment)),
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

      return {
        categoryId,
        segment: cfg.segment,
        message: 'Product created. Upload up to 5 images using PUT /api/v1/seller/products/:categoryId/images/:slot.',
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

      const detail = await prodRepo.getProductDetailRaw(cfg, categoryId);
      if (!detail) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = detail.OwnerEmailId || detail.OwnerEmailID || '';
      if (productOwner.toLowerCase() !== ownerEmail.toLowerCase()) {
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

    async listOrders(ownerEmail, { filter, pageIndex, pageSize }) {
      const { rows, totalRecords } = await sellerRepo.listSellerOrdersPaged(
        ownerEmail,
        filter,
        pageIndex,
        pageSize
      );
      return {
        filter,
        pageIndex,
        pageSize,
        totalRecords,
        items: rows.map(normalizeOrderRow),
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
