const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const authRepository = require('../repositories/auth.repository');
const customerRepository = require('../repositories/customer.repository');

function parseAddressId(rawId) {
  const parsed = Number.parseInt(String(rawId || ''), 10);
  if (!Number.isInteger(parsed) || parsed <= 0 || String(parsed) !== String(rawId).trim()) {
    throw new AppError('Invalid delivery address ID.', 400, 'VALIDATION_ERROR');
  }
  return parsed;
}

function normalizeAddress(row) {
  if (!row) return null;
  return {
    id: row.id,
    date: row.Date,
    email: row.UserEmailid,
    mobileNo: row.MobileNo,
    name: row.Name,
    houseNo: row.HouseNo,
    street: row.Street,
    village: row.VillageandTwonship,
    city: row.City,
    district: row.District,
    state: row.State,
    country: row.Country,
    phone1: row.Phone1,
    phone2: row.Phone2,
    pincode: row.Pincode,
    isDefault: String(row.DefaultAddress || '').trim().toUpperCase() === 'YES',
  };
}

function createCustomerService({ customerRepo = customerRepository, authRepo = authRepository } = {}) {
  return {
    async getProfile(user) {
      const [email, defaultAddr] = await Promise.all([
        user.email ? Promise.resolve(user.email) : authRepo.getCustomerEmailByMobile(user.mobile),
        customerRepo.getDefaultAddressByMobile(user.mobile),
      ]);
      const normalized = normalizeAddress(defaultAddr);
      return {
        role: 'customer',
        mobile: user.mobile,
        email: email || '',
        // AccountforCustomer has no Name column; derived from default delivery address (MI-05)
        name: normalized?.name || null,
        defaultAddress: normalized,
      };
    },

    async listAddresses(mobileNo) {
      const rows = await customerRepo.getAddressesByMobile(mobileNo);
      return rows.map(normalizeAddress);
    },

    async getDefaultAddress(mobileNo) {
      const row = await customerRepo.getDefaultAddressByMobile(mobileNo);
      return normalizeAddress(row);
    },

    async addAddress(user, payload) {
      const email = (user.email || (await authRepo.getCustomerEmailByMobile(user.mobile)) || '').slice(0, 30);
      await customerRepo.insertAddress({
        date: new Date().toISOString().slice(0, 10),
        email,
        mobileNo: user.mobile.slice(0, 15),
        houseNo: payload.houseNo,
        street: payload.street,
        village: payload.village || '',
        city: payload.city,
        district: payload.district,
        state: payload.state,
        country: payload.country || 'India',
        name: payload.name,
        phone1: payload.phone1,
        phone2: payload.phone2 || '',
        pincode: payload.pincode,
        isDefault: Boolean(payload.isDefault),
      });
      return this.listAddresses(user.mobile);
    },

    async setDefaultAddress(mobileNo, rawId) {
      const addressId = parseAddressId(rawId);
      const updated = await customerRepo.setDefaultAddress(mobileNo.slice(0, 15), addressId);
      if (!updated) {
        throw new AppError('Delivery address not found.', 404, 'ADDRESS_NOT_FOUND');
      }
      return this.listAddresses(mobileNo);
    },

    async deleteAddress(mobileNo, rawId) {
      const addressId = parseAddressId(rawId);
      const deleted = await customerRepo.deleteAddressById(mobileNo.slice(0, 15), addressId);
      if (!deleted) {
        throw new AppError('Delivery address not found.', 404, 'ADDRESS_NOT_FOUND');
      }
      return this.listAddresses(mobileNo);
    },

    async unsupportedAddressMutation(action) {
      throw new NotImplementedFeatureError(
        `Address ${action}`,
        'No stored procedure exists in __________02PhilowinsCart to edit existing columns on CustomersDeliveryAddress.'
      );
    },
  };
}

module.exports = {
  normalizeAddress,
  createCustomerService,
  customerService: createCustomerService(),
};
