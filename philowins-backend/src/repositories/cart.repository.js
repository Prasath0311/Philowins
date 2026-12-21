const { ensureConnected, sql } = require('../config/database');

async function getCartItemsByMobile(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('MobileNo', sql.VarChar(15), mobileNo.slice(0, 15))
    .execute('dbo.SP_GetCartItemsByUser');

  const items = res.recordsets?.[0] || [];
  const grandTotal = Number(res.recordsets?.[1]?.[0]?.GrandTotal || 0);
  return { items, grandTotal };
}

async function getCartCountByMobile(mobileNo) {
  const pool = await ensureConnected('cart');
  const [countRes, qtyRes] = await Promise.all([
    pool.request().input('MobileNo', sql.VarChar(20), mobileNo.slice(0, 20)).execute('dbo.SP_GetCartItemCountByMobile'),
    pool.request().input('MobileNo', sql.VarChar(15), mobileNo.slice(0, 15)).execute('dbo.SP_GetTotalQuantityinCart'),
  ]);

  const countRow = countRes.recordset?.[0] || {};
  const itemCount = Number(Object.values(countRow)[0] || 0);
  const totalQuantity = Number(qtyRes.recordset?.[0]?.TotalQuantity || 0);
  return { itemCount, totalQuantity };
}

async function insertCartItem(payload) {
  const pool = await ensureConnected('cart');
  await pool
    .request()
    .input('UserEmailid', sql.VarChar(50), String(payload.email || '').slice(0, 50))
    .input('MobileNo', sql.VarChar(15), String(payload.mobileNo || '').slice(0, 15))
    .input('ProductId', sql.VarChar(50), String(payload.productId || '').slice(0, 50))
    .input('ProductName', sql.VarChar(50), String(payload.productName || '').slice(0, 50))
    .input('Quantity', sql.VarChar(50), String(payload.quantity))
    .input('Date', sql.Date, payload.date)
    .input('Price', sql.VarChar(20), String(payload.price).slice(0, 20))
    .input('OrderPlacedStatus', sql.VarChar(50), 'Nill')
    .input('PaymentStatus', sql.VarChar(50), 'Nill')
    .input('HouseNo', sql.VarChar(50), String(payload.houseNo || '').slice(0, 50))
    .input('Street', sql.VarChar(100), String(payload.street || '').slice(0, 100))
    .input('VillageandTwonship', sql.VarChar(100), String(payload.village || '').slice(0, 100))
    .input('City', sql.VarChar(50), String(payload.city || '').slice(0, 50))
    .input('District', sql.VarChar(50), String(payload.district || '').slice(0, 50))
    .input('State', sql.VarChar(50), String(payload.state || '').slice(0, 50))
    .input('Country', sql.VarChar(50), String(payload.country || 'India').slice(0, 50))
    .input('OrderPlacedDate', sql.VarChar(50), 'Nill')
    .input('Name', sql.VarChar(100), String(payload.name || '').slice(0, 100))
    .input('Phone1', sql.VarChar(15), String(payload.phone1 || '').slice(0, 15))
    .input('Phone2', sql.VarChar(15), String(payload.phone2 || '').slice(0, 15))
    .input('Pincode', sql.VarChar(10), String(payload.pincode || '').slice(0, 10))
    .input('Size', sql.VarChar(10), String(payload.size || '').slice(0, 10))
    .input('ProductTitle', sql.VarChar(70), String(payload.productTitle || '').slice(0, 70))
    .input('Color', sql.VarChar(20), String(payload.color || '').slice(0, 20))
    .input('ProductOwnerEmaiid', sql.VarChar(25), String(payload.ownerEmail || '').slice(0, 25))
    .execute('dbo.SP_InsertCart');
}

async function incrementCartItemByProduct(mobileNo, productId) {
  const pool = await ensureConnected('cart');
  await pool
    .request()
    .input('MobileNo', sql.VarChar(15), mobileNo.slice(0, 15))
    .input('ProductId', sql.VarChar(50), productId.slice(0, 50))
    .execute('dbo.SP_UpdateCartQuantity');
}

async function deleteCartItemById(cartId) {
  const pool = await ensureConnected('cart');
  const res = await pool.request().input('CartId', sql.Int, cartId).execute('dbo.SP_DeleteCartItem');
  return Number(res.recordset?.[0]?.RowsAffected || 0);
}

module.exports = {
  getCartItemsByMobile,
  getCartCountByMobile,
  insertCartItem,
  incrementCartItemByProduct,
  deleteCartItemById,
};
