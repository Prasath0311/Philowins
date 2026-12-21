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

  deleteAddress: async (req, res, next) => {
    try {
      const addresses = await customerService.deleteAddress(req.user.mobile, req.params.id);
      res.status(200).json({
        success: true,
        data: { message: 'Delivery address deleted.', addresses },
      });
    } catch (err) {
      next(err);
    }
  },

  setDefaultAddress: async (req, res, next) => {
    try {
      const addresses = await customerService.setDefaultAddress(req.user.mobile, req.params.id);
      res.status(200).json({
        success: true,
        data: { message: 'Default delivery address updated.', addresses },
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
};

module.exports = customerController;
