const { sellerService } = require('../services/seller.service');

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
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  deleteProduct: async (req, res, next) => {
    try {
      const data = await sellerService.deleteProduct(req.user.email, req.params.categoryId);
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
