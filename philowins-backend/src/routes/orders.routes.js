const express = require('express');
const ordersController = require('../controllers/orders.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  checkoutSchema,
  confirmPaymentSchema,
  ordersPageQuerySchema,
  orderIdParamSchema,
} = require('../validators/orders.validator');

const router = express.Router();

router.use(authenticate, authorizeRoles('customer'));

router.get('/', validate(ordersPageQuerySchema, 'query'), ordersController.listPaidOrders);
router.get('/all', ordersController.listAllOrders);
router.post('/checkout', validate(checkoutSchema), ordersController.checkout);
router.post(
  '/:orderId/payment/confirm',
  validate(orderIdParamSchema, 'params'),
  validate(confirmPaymentSchema),
  ordersController.confirmPayment
);
router.get('/:orderId', validate(orderIdParamSchema, 'params'), ordersController.getOrderDetail);

module.exports = router;
