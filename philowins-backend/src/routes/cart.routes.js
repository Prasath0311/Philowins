const express = require('express');
const cartController = require('../controllers/cart.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  addToCartSchema,
  cartIdParamSchema,
  updateCartQtySchema,
} = require('../validators/cart.validator');

const router = express.Router();

router.use(authenticate, authorizeRoles('customer'));

router.get('/', cartController.getCart);
router.get('/count', cartController.getCount);
router.post('/items', validate(addToCartSchema), cartController.addItem);
router.patch(
  '/items/:cartId/increment',
  validate(cartIdParamSchema, 'params'),
  cartController.incrementItem
);
router.patch(
  '/items/:cartId',
  validate(cartIdParamSchema, 'params'),
  validate(updateCartQtySchema),
  cartController.updateQuantityUnsupported
);
router.delete('/items/:cartId', validate(cartIdParamSchema, 'params'), cartController.removeItem);

module.exports = router;
