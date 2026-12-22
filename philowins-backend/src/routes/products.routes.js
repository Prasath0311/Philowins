const express = require('express');
const productsController = require('../controllers/products.controller');
const { authenticate, optionalAuthenticate, authorizeRoles } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  categoryIdParamSchema,
  imageParamsSchema,
  searchQuerySchema,
  segmentPageQuerySchema,
  browseHistoryBodySchema,
  reviewCreateSchema,
} = require('../validators/products.validator');

const router = express.Router();

router.get('/home', optionalAuthenticate, productsController.getHome);
router.get('/search', validate(searchQuerySchema, 'query'), productsController.search);
router.get('/categories/:segment', validate(segmentPageQuerySchema, 'query'), productsController.listBySegment);
router.get('/by-type/:segment', validate(segmentPageQuerySchema, 'query'), productsController.listBySegment);
router.get('/lookups/electronics-fields', productsController.getElectronicsFieldLookups);
router.get('/lookups/:type', productsController.getLookups);

router.get('/browse-history', authenticate, authorizeRoles('customer'), productsController.getBrowseHistory);
router.post(
  '/browse-history',
  authenticate,
  authorizeRoles('customer'),
  validate(browseHistoryBodySchema),
  productsController.recordBrowseHistory
);

router.get(
  '/:categoryId/images/:slot',
  validate(imageParamsSchema, 'params'),
  productsController.getProductImage
);
router.get('/:categoryId/reviews', validate(categoryIdParamSchema, 'params'), productsController.getReviews);
router.post(
  '/:categoryId/reviews',
  authenticate,
  authorizeRoles('customer'),
  validate(categoryIdParamSchema, 'params'),
  validate(reviewCreateSchema),
  productsController.createReviewUnsupported
);
router.get('/:categoryId', validate(categoryIdParamSchema, 'params'), productsController.getProductDetail);

module.exports = router;
