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
  createSellerProductSchema,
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
router.get('/products', validate(sellerProductsQuerySchema, 'query'), sellerController.listProducts);
router.post('/products', validate(createSellerProductSchema), sellerController.createProduct);
router.put(
  '/products/:categoryId/images/:slot',
  validate(uploadImageParamsSchema, 'params'),
  upload.single('image'),
  sellerController.uploadImage
);
router.put('/products/:categoryId', sellerController.unsupportedProductMutation);
router.delete('/products/:categoryId', sellerController.unsupportedProductMutation);

router.get('/orders', validate(sellerOrdersQuerySchema, 'query'), sellerController.listOrders);
router.patch('/orders/:orderId/fulfillment', sellerController.unsupportedFulfillmentMutation);

module.exports = router;
