const { cartService } = require('../services/cart.service');
const { NotImplementedFeatureError } = require('../utils/errors');

const cartController = {
  getCart: async (req, res, next) => {
    try {
      const data = await cartService.getCart(req.user.mobile);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getCount: async (req, res, next) => {
    try {
      const data = await cartService.getCount(req.user.mobile);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  addItem: async (req, res, next) => {
    try {
      const data = await cartService.addItem(req.user, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  incrementItem: async (req, res, next) => {
    try {
      const data = await cartService.incrementItem(req.user.mobile, req.params.cartId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  updateQuantityUnsupported: async (_req, _res, next) => {
    next(
      new NotImplementedFeatureError(
        'Decrement or set exact cart item quantity',
        'No SP exists in __________02PhilowinsCart for setting or decrementing cart quantity.'
      )
    );
  },

  removeItem: async (req, res, next) => {
    try {
      const data = await cartService.removeItem(req.user.mobile, req.params.cartId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = cartController;
