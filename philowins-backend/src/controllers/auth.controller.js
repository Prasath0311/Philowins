const { authService } = require('../services/auth.service');

function createAuthController(service = authService) {
  return {
    registerCustomer: async (req, res, next) => {
      try {
        const data = await service.registerCustomer(req.body);
        res.status(201).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    verifyCustomerOtp: async (req, res, next) => {
      try {
        const data = await service.verifyCustomerOtp(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    loginCustomer: async (req, res, next) => {
      try {
        const data = await service.loginCustomer(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    requestCustomerOtp: async (req, res, next) => {
      try {
        const data = await service.requestCustomerOtp(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    resetCustomerPassword: async (req, res, next) => {
      try {
        const data = await service.resetCustomerPassword(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    registerSeller: async (req, res, next) => {
      try {
        const data = await service.registerSeller(req.body);
        res.status(201).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    verifySellerOtp: async (req, res, next) => {
      try {
        const data = await service.verifySellerOtp(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    loginSeller: async (req, res, next) => {
      try {
        const data = await service.loginSeller(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    loginAdmin: async (req, res, next) => {
      try {
        const data = await service.loginAdmin(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    requestSellerOtp: async (req, res, next) => {
      try {
        const data = await service.requestSellerOtp(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    resetSellerPassword: async (req, res, next) => {
      try {
        const data = await service.resetSellerPassword(req.body);
        res.status(200).json({ success: true, data });
      } catch (err) {
        next(err);
      }
    },

    me: async (req, res) => {
      res.status(200).json({
        success: true,
        data: { user: req.user },
      });
    },
  };
}

module.exports = {
  createAuthController,
  authController: createAuthController(),
};
