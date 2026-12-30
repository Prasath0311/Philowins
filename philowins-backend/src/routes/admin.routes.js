const express = require('express');
const { adminController } = require('../controllers/admin.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const { compressionMiddleware } = require('../middleware/compression.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  sellerDashboardQuerySchema,
  sellerProductsQuerySchema,
  sellerOrdersQuerySchema,
} = require('../validators/seller.validator');
const {
  adminSellerParamsSchema,
  adminSellerStatusBodySchema,
  adminSellerApprovalBodySchema,
  adminSellerRejectBodySchema,
  adminDashboardQuerySchema,
  adminSellersQuerySchema,
  adminProductsQuerySchema,
  adminProductParamsSchema,
  adminProductStatusBodySchema,
  adminProductApprovalBodySchema,
  adminProductRejectBodySchema,
  adminRatingsQuerySchema,
  adminOrdersQuerySchema,
  adminOrderParamsSchema,
  adminCustomersQuerySchema,
  adminCustomerParamsSchema,
  adminPaymentsQuerySchema,
  adminEarningsQuerySchema,
  adminReportsQuerySchema,
  adminLogsQuerySchema,
  adminSettingsUpdateSchema,
  adminProfileUpdateSchema,
} = require('../validators/admin.validator');

const router = express.Router();

router.use(compressionMiddleware);
router.use(authenticate, authorizeRoles('admin'));

// System & Settings
router.get('/system', adminController.system);
router.get('/capabilities', adminController.capabilities);
router.get('/settings', adminController.settingsGet);
router.patch('/settings', validate(adminSettingsUpdateSchema, 'body'), adminController.settingsUpdate);
router.patch('/profile', validate(adminProfileUpdateSchema, 'body'), adminController.profileUpdate);

// Global Dashboard & Analytics
router.get('/dashboard', validate(adminDashboardQuerySchema, 'query'), adminController.dashboard);

// Seller Management
router.get('/seller-options', adminController.sellerOptions);
router.get('/sellers', validate(adminSellersQuerySchema, 'query'), adminController.sellersList);
router.get('/sellers/:email', validate(adminSellerParamsSchema, 'params'), adminController.sellerDetail);
router.patch(
  '/sellers/:email/status',
  validate(adminSellerParamsSchema, 'params'),
  validate(adminSellerStatusBodySchema, 'body'),
  adminController.sellerUpdateStatus
);
router.post(
  '/sellers/:email/approve-kyc',
  validate(adminSellerParamsSchema, 'params'),
  adminController.sellerApproveKyc
);
router.post(
  '/sellers/:email/reject-kyc',
  validate(adminSellerParamsSchema, 'params'),
  validate(adminSellerRejectBodySchema, 'body'),
  adminController.sellerRejectKyc
);
router.patch(
  '/sellers/:email/approval',
  validate(adminSellerParamsSchema, 'params'),
  validate(adminSellerApprovalBodySchema, 'body'),
  adminController.sellerUpdateApproval
);

// Existing Seller Inspector routes (preserved)
router.get(
  '/sellers/:email/dashboard',
  validate(adminSellerParamsSchema, 'params'),
  validate(sellerDashboardQuerySchema, 'query'),
  adminController.sellerDashboard
);
router.get(
  '/sellers/:email/products',
  validate(adminSellerParamsSchema, 'params'),
  validate(sellerProductsQuerySchema, 'query'),
  adminController.sellerProducts
);
router.get(
  '/sellers/:email/orders',
  validate(adminSellerParamsSchema, 'params'),
  validate(sellerOrdersQuerySchema, 'query'),
  adminController.sellerOrders
);

// Product & Ratings Management
router.get('/products', validate(adminProductsQuerySchema, 'query'), adminController.productsList);
router.get('/products/:categoryId', validate(adminProductParamsSchema, 'params'), adminController.productDetail);
router.patch(
  '/products/:categoryId/status',
  validate(adminProductParamsSchema, 'params'),
  validate(adminProductStatusBodySchema, 'body'),
  adminController.productUpdateStatus
);
router.post(
  '/products/:categoryId/approve',
  validate(adminProductParamsSchema, 'params'),
  adminController.productApprove
);
router.post(
  '/products/:categoryId/reject',
  validate(adminProductParamsSchema, 'params'),
  validate(adminProductRejectBodySchema, 'body'),
  adminController.productReject
);
router.patch(
  '/products/:categoryId/approval',
  validate(adminProductParamsSchema, 'params'),
  validate(adminProductApprovalBodySchema, 'body'),
  adminController.productUpdateApproval
);
router.get('/ratings', validate(adminRatingsQuerySchema, 'query'), adminController.ratingsList);

// Category Management
router.get('/categories', adminController.categoriesList);
router.post('/categories', adminController.unsupportedCategoryWrite);
router.patch('/categories/:id', adminController.unsupportedCategoryWrite);

// Order Management (Multi-seller aware)
router.get('/orders', validate(adminOrdersQuerySchema, 'query'), adminController.ordersList);
router.get('/orders/:orderId', validate(adminOrderParamsSchema, 'params'), adminController.orderDetail);

// Customer Management
router.get('/customers', validate(adminCustomersQuerySchema, 'query'), adminController.customersList);
router.get('/customers/:mobile', validate(adminCustomerParamsSchema, 'params'), adminController.customerDetail);

// Payments, Earnings, Settlements & Refunds
router.get('/payments', validate(adminPaymentsQuerySchema, 'query'), adminController.paymentsList);
router.get('/earnings', validate(adminEarningsQuerySchema, 'query'), adminController.earnings);
router.get('/settlements', adminController.unsupportedSettlements);
router.post('/settlements/initiate', adminController.unsupportedSettlements);
router.get('/refunds', adminController.unsupportedRefunds);
router.post('/refunds/:orderId/mark-refunded', adminController.unsupportedRefunds);

// Promotions, Reports, Notifications, RBAC & Logs
router.get('/promotions', adminController.promotions);
router.post('/promotions', adminController.unsupportedPromotionsWrite);
router.get('/reports', validate(adminReportsQuerySchema, 'query'), adminController.reports);
router.get('/notifications', adminController.notifications);
router.get('/users', adminController.adminUsers);
router.post('/users', adminController.unsupportedAdminUsersWrite);
router.get('/activity-logs', validate(adminLogsQuerySchema, 'query'), adminController.activityLogs);

module.exports = router;
