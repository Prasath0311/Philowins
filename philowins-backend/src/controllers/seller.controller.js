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

  listProducts: async (req, res, next) => {
    try {
      const data = await sellerService.listProducts(req.user.email, req.query);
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

  listOrders: async (req, res, next) => {
    try {
      const data = await sellerService.listOrders(req.user.email, req.query);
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
