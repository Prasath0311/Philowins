const { customerService } = require('../services/customer.service');

const customerController = {
  getProfile: async (req, res, next) => {
    try {
      const data = await customerService.getProfile(req.user);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  listAddresses: async (req, res, next) => {
    try {
      const addresses = await customerService.listAddresses(req.user.mobile);
      res.status(200).json({ success: true, data: { addresses } });
    } catch (err) {
      next(err);
    }
  },

  getDefaultAddress: async (req, res, next) => {
    try {
      const address = await customerService.getDefaultAddress(req.user.mobile);
      res.status(200).json({ success: true, data: { address } });
    } catch (err) {
      next(err);
    }
  },

  addAddress: async (req, res, next) => {
    try {
      const addresses = await customerService.addAddress(req.user, req.body);
      res.status(201).json({
        success: true,
        data: { message: 'Delivery address saved.', addresses },
      });
    } catch (err) {
      next(err);
    }
  },

  updateAddressUnsupported: async (req, res, next) => {
    try {
      await customerService.unsupportedAddressMutation('update');
    } catch (err) {
      next(err);
    }
  },

  deleteAddressUnsupported: async (req, res, next) => {
    try {
      await customerService.unsupportedAddressMutation('delete');
    } catch (err) {
      next(err);
    }
  },

  setDefaultAddressUnsupported: async (req, res, next) => {
    try {
      await customerService.unsupportedAddressMutation('set-default');
    } catch (err) {
      next(err);
    }
  },
};

module.exports = customerController;
