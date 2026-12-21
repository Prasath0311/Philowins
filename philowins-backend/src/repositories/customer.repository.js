const { ensureConnected, sql } = require('../config/database');

async function getAddressesByMobile(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('MobileNo', sql.VarChar(15), mobileNo)
    .execute('dbo.SP_GetDeliveryAddress');
  return res.recordset || [];
}

async function getDefaultAddressByMobile(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('MobileNo', sql.VarChar(15), mobileNo)
    .execute('dbo.SP_GetDeliveryDefaultAddresstoCart');
  return res.recordset[0] || null;
}

async function insertAddress(address) {
  const pool = await ensureConnected('cart');
  await pool
    .request()
    .input('Date', sql.VarChar(30), address.date)
    .input('UserEmailid', sql.VarChar(30), address.email)
    .input('MobileNo', sql.VarChar(15), address.mobileNo)
    .input('HouseNo', sql.VarChar(10), address.houseNo)
    .input('Street', sql.VarChar(20), address.street)
    .input('VillageandTwonship', sql.VarChar(20), address.village)
    .input('City', sql.VarChar(20), address.city)
    .input('District', sql.VarChar(20), address.district)
    .input('State', sql.VarChar(20), address.state)
    .input('Country', sql.VarChar(10), address.country)
    .input('Name', sql.VarChar(30), address.name)
    .input('Phone1', sql.VarChar(15), address.phone1)
    .input('Phone2', sql.VarChar(15), address.phone2)
    .input('Pincode', sql.VarChar(10), address.pincode)
    .input('DefaultAddress', sql.VarChar(10), address.isDefault ? 'YES' : 'NO')
    .execute('dbo.SP_InsertDeliveryAddress');
}

module.exports = {
  getAddressesByMobile,
  getDefaultAddressByMobile,
  insertAddress,
};
