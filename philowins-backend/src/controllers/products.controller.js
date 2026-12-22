const { productsService } = require('../services/products.service');

const productsController = {
  getHome: async (req, res, next) => {
    try {
      const customerMobile = req.user?.role === 'customer' ? req.user.mobile : undefined;
      const data = await productsService.getHome({ customerMobile });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  listBySegment: async (req, res, next) => {
    try {
      const data = await productsService.listBySegment(req.params.segment, req.query);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  search: async (req, res, next) => {
    try {
      const data = await productsService.search(req.query);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getLookups: async (req, res, next) => {
    try {
      const data = await productsService.getLookups(req.params.type);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getElectronicsFieldLookups: async (_req, res, next) => {
    try {
      const data = await productsService.getElectronicsFieldLookups();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getBrowseHistory: async (req, res, next) => {
    try {
      const items = await productsService.getBrowseHistory(req.user.mobile);
      res.status(200).json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  },

  recordBrowseHistory: async (req, res, next) => {
    try {
      await productsService.recordBrowseHistory(req.user.mobile, req.body.categoryId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  getProductDetail: async (req, res, next) => {
    try {
      const data = await productsService.getProductDetail(req.params.categoryId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getProductImage: async (req, res, next) => {
    try {
      const { categoryId, slot } = req.params;
      const { buffer, mimeType, etag } = await productsService.getProductImageBinary(categoryId, slot);
      if (etag && req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      if (etag) res.setHeader('ETag', etag);
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  },

  getReviews: async (req, res, next) => {
    try {
      const page = Number(req.query.page || 1);
      const pageSize = Number(req.query.pageSize || 10);
      const data = await productsService.getReviews(req.params.categoryId, page, pageSize);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  createReviewUnsupported: async (req, res, next) => {
    try {
      await productsService.createReviewUnsupported();
    } catch (err) {
      next(err);
    }
  },
};

module.exports = productsController;
