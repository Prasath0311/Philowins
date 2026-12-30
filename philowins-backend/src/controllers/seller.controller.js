const { sellerService } = require('../services/seller.service');
const { adminService } = require('../services/admin.service');

const sellerController = {
  getDashboard: async (req, res, next) => {
    try {
      const data = await sellerService.getDashboard(req.user.email, req.query.date);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getProfile: async (req, res, next) => {
    try {
      const data = await sellerService.getProfile(req.user.email);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getProfilePhotoMeta: async (req, res, next) => {
    try {
      const data = await sellerService.getProfilePhotoMeta(req.user.email);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  uploadProfilePhoto: async (req, res, next) => {
    try {
      const data = await sellerService.uploadProfilePhoto(req.user.email, req.file);
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  removeProfilePhoto: async (req, res, next) => {
    try {
      const data = await sellerService.removeProfilePhoto(req.user.email);
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getProfilePhotoBinary: async (req, res, next) => {
    try {
      const { buffer, mimeType, etag } = await sellerService.getProfilePhotoBinary(req.params.sellerId);
      if (etag && req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      if (etag) res.setHeader('ETag', etag);
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  },

  getBusinessRegistration: async (req, res, next) => {
    try {
      const data = await sellerService.getBusinessRegistration(req.user.email);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getBusinessRegistrationOptions: async (_req, res, next) => {
    try {
      const data = await sellerService.getBusinessRegistrationOptions();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  submitBusinessRegistration: async (req, res, next) => {
    try {
      const data = await sellerService.submitBusinessRegistration(req.user.email, req.body);
      adminService.clearCache?.();
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  refreshSession: async (req, res, next) => {
    try {
      const data = await sellerService.refreshSellerSession(req.user.email);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  listProducts: async (req, res, next) => {
    try {
      const data = await sellerService.listProducts(req.user.email, req.query);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getProductDetail: async (req, res, next) => {
    try {
      const data = await sellerService.getProductDetail(req.user.email, req.params.categoryId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  createProduct: async (req, res, next) => {
    try {
      const data = await sellerService.createProduct(req.user.email, req.body);
      adminService.clearCache?.();
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  updateProduct: async (req, res, next) => {
    try {
      const data = await sellerService.updateProduct(
        req.user.email,
        req.params.categoryId,
        req.body
      );
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  toggleProductStatus: async (req, res, next) => {
    try {
      const data = await sellerService.toggleProductStatus(
        req.user.email,
        req.params.categoryId,
        req.body.isActive
      );
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  deleteProduct: async (req, res, next) => {
    try {
      const data = await sellerService.deleteProduct(req.user.email, req.params.categoryId);
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  uploadImage: async (req, res, next) => {
    try {
      const data = await sellerService.uploadImage(
        req.user.email,
        req.params.categoryId,
        req.params.slot,
        req.file?.buffer
      );
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  removeImage: async (req, res, next) => {
    try {
      const data = await sellerService.removeImage(
        req.user.email,
        req.params.categoryId,
        req.params.slot
      );
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  listOrders: async (req, res, next) => {
    try {
      const data = await sellerService.listOrders(req.user.email, req.query);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  updateOrderPacking: async (req, res, next) => {
    try {
      const data = await sellerService.updateOrderPacking(
        req.user.email,
        req.params.orderId,
        req.body
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  unsupportedProductMutation: async (_req, _res, next) => {
    try {
      await sellerService.unsupportedProductMutation();
    } catch (err) {
      next(err);
    }
  },

  unsupportedFulfillmentMutation: async (_req, _res, next) => {
    try {
      await sellerService.unsupportedFulfillmentMutation();
    } catch (err) {
      next(err);
    }
  },
};

module.exports = sellerController;
