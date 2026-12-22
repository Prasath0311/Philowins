const express = require('express');
const multer = require('multer');
const sellerController = require('../controllers/seller.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { AppError } = require('../utils/errors');
const {
  sellerDashboardQuerySchema,
  sellerProductsQuerySchema,
  sellerOrdersQuerySchema,
  orderPackingParamsSchema,
  updateOrderPackingSchema,
  createSellerProductSchema,
  productIdParamsSchema,
  updateSellerProductSchema,
  updateSellerProductStatusSchema,
  uploadImageParamsSchema,
} = require('../validators/seller.validator');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, and WebP images are supported.', 400, 'INVALID_IMAGE_TYPE'));
    }
    return cb(null, true);
  },
});

const router = express.Router();

router.use(authenticate, authorizeRoles('seller'));

router.get('/dashboard', validate(sellerDashboardQuerySchema, 'query'), sellerController.getDashboard);
router.get('/profile', sellerController.getProfile);
router.get('/products', validate(sellerProductsQuerySchema, 'query'), sellerController.listProducts);
router.get('/products/:categoryId', validate(productIdParamsSchema, 'params'), sellerController.getProductDetail);
router.post('/products', validate(createSellerProductSchema), sellerController.createProduct);
router.put(
  '/products/:categoryId/images/:slot',
  validate(uploadImageParamsSchema, 'params'),
  upload.single('image'),
  sellerController.uploadImage
);
router.delete(
  '/products/:categoryId/images/:slot',
  validate(uploadImageParamsSchema, 'params'),
  sellerController.removeImage
);
router.put(
  '/products/:categoryId',
  validate(productIdParamsSchema, 'params'),
  validate(updateSellerProductSchema),
  sellerController.updateProduct
);
router.patch(
  '/products/:categoryId',
  validate(productIdParamsSchema, 'params'),
  validate(updateSellerProductSchema),
  sellerController.updateProduct
);
router.patch(
  '/products/:categoryId/status',
  validate(productIdParamsSchema, 'params'),
  validate(updateSellerProductStatusSchema),
  sellerController.toggleProductStatus
);
router.delete(
  '/products/:categoryId',
  validate(productIdParamsSchema, 'params'),
  sellerController.deleteProduct
);

router.get('/orders', validate(sellerOrdersQuerySchema, 'query'), sellerController.listOrders);
router.patch(
  '/orders/:orderId/packing',
  validate(orderPackingParamsSchema, 'params'),
  validate(updateOrderPackingSchema),
  sellerController.updateOrderPacking
);
router.patch('/orders/:orderId/fulfillment', sellerController.unsupportedFulfillmentMutation);

module.exports = router;
