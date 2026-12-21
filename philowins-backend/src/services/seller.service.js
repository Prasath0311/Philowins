const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const { resolveSegmentByCategoryId, resolveSegmentByName } = require('../utils/categoryPrefix');
const { buildProductImagePath } = require('../utils/imageMime');
const productsRepository = require('../repositories/products.repository');
const sellerRepository = require('../repositories/seller.repository');
const { productsService } = require('./products.service');
const { normalizeOrderRow } = require('./orders.service');

function buildImageUrl(categoryId) {
  return buildProductImagePath(categoryId, 1);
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
        },
        activeProducts: activeCounts,
        orderStatusChart: (raw.chart || []).map((c) => ({
          status: c.PaymentStatus || 'Unknown',
          count: Number(c.Total || 0),
        })),
      };
    },

    async listProducts(ownerEmail, { segment, pageIndex, pageSize }) {
      const cfg = resolveSegmentByName(segment);
      if (!cfg) {
        throw new AppError(`Invalid seller segment "${segment}".`, 400, 'INVALID_SEGMENT');
      }

      const { rows, totalRecords } = await sellerRepo.listSellerProductsPaged(
        ownerEmail,
        cfg,
        pageIndex,
        pageSize
      );

      return {
        segment: cfg.segment,
        pageIndex,
        pageSize,
        totalRecords,
        items: rows.map((row) => ({
          categoryId: row.CategoryID,
          productName: row.ProductName,
          brandName: row.BrandName || '',
          categoryName: row.CategoryName || row.CategotyType || '',
          price: Number.parseFloat(row.Price || row.MRPPrice || '0') || 0,
          discount: Number.parseFloat(row.Discount || '0') || 0,
          finalPrice: Number.parseFloat(row.FinalPrice || '0') || 0,
          totalStock: Number.parseInt(row.TotalStock || '0', 10) || 0,
          dateAdded: row.DateAdded || row.CreatedDate || '',
          imageUrl: buildImageUrl(row.CategoryID),
        })),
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
