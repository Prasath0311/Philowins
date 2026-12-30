const { ordersService } = require('../services/orders.service');
const { adminService } = require('../services/admin.service');

const ordersController = {
  checkout: async (req, res, next) => {
    try {
      const data = await ordersService.checkout(req.user, req.body);
      adminService.clearCache?.();
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  confirmPayment: async (req, res, next) => {
    try {
      const data = await ordersService.confirmPayment(req.user, req.params.orderId, req.body);
      adminService.clearCache?.();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  listPaidOrders: async (req, res, next) => {
    try {
      const data = await ordersService.listPaidOrders(
        req.user.mobile,
        req.query.pageIndex,
        req.query.pageSize,
        {
          status: req.query.status,
          date: req.query.date,
          search: req.query.search ?? req.query.q,
        }
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  listAllOrders: async (req, res, next) => {
    try {
      const data = await ordersService.listAllOrders(req.user.mobile);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  getOrderDetail: async (req, res, next) => {
    try {
      const data = await ordersService.getOrderDetail(req.params.orderId, req.user.mobile);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = ordersController;
