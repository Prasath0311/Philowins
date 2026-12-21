const { ensureConnected, sql } = require('../config/database');

async function insertOrderConfirmationTvp(orderLines) {
  const pool = await ensureConnected('cart');
  const tvp = new sql.Table('dbo.OrderProductType');

  tvp.columns.add('OrderId', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('ProductTitle', sql.NVarChar(250), { nullable: true });
  tvp.columns.add('ProductId', sql.NVarChar(250), { nullable: true });
  tvp.columns.add('ProductSize', sql.NVarChar(20), { nullable: true });
  tvp.columns.add('ProductColor', sql.NVarChar(20), { nullable: true });
  tvp.columns.add('ProductQuantity', sql.NVarChar(20), { nullable: true });
  tvp.columns.add('ProductedIDGrouping', sql.NVarChar(500), { nullable: true });
  tvp.columns.add('ProductTotalQuantity', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('CustomerName', sql.NVarChar(150), { nullable: true });
  tvp.columns.add('CustomerEmail', sql.NVarChar(150), { nullable: true });
  tvp.columns.add('CustomerPhone', sql.NVarChar(20), { nullable: true });
  tvp.columns.add('Amount', sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add('PaymentMode', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('PaymentStatus', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('Message', sql.NVarChar(sql.MAX), { nullable: true });
  tvp.columns.add('TotalDeliveryCharges', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('TotalAmount', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('ProductOwnerEmailId', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('DeliveryCustomerName', sql.NVarChar(150), { nullable: true });
  tvp.columns.add('DeliveryCustomerHouseNo', sql.NVarChar(100), { nullable: true });
  tvp.columns.add('DeliveryCustomerCity', sql.NVarChar(100), { nullable: true });
  tvp.columns.add('DeliveryCustomerDistrictname', sql.NVarChar(100), { nullable: true });
  tvp.columns.add('DeliveryCustomerdeliveryState', sql.NVarChar(100), { nullable: true });
  tvp.columns.add('DeliveryCustomerdeliveryCountry', sql.NVarChar(100), { nullable: true });
  tvp.columns.add('DeliveryCustomerpincode', sql.NVarChar(20), { nullable: true });

  for (const row of orderLines) {
    tvp.rows.add(
      String(row.OrderId).slice(0, 50),
      String(row.ProductTitle || '').slice(0, 150),
      String(row.ProductId || '').slice(0, 50),
      String(row.ProductSize || '').slice(0, 20),
      String(row.ProductColor || '').slice(0, 20),
      String(row.ProductQuantity || '1').slice(0, 20),
      String(row.ProductedIDGrouping || '').slice(0, 500),
      String(row.ProductTotalQuantity || '1').slice(0, 50),
      String(row.CustomerName || '').slice(0, 150),
      String(row.CustomerEmail || '').slice(0, 150),
      String(row.CustomerPhone || '').slice(0, 20),
      Number(row.Amount || 0),
      String(row.PaymentMode || 'Pending').slice(0, 50),
      String(row.PaymentStatus || 'Pending').slice(0, 50),
      String(row.Message || ''),
      String(row.TotalDeliveryCharges || '0').slice(0, 50),
      String(row.TotalAmount || '0').slice(0, 50),
      String(row.ProductOwnerEmailId || '').slice(0, 50),
      String(row.DeliveryCustomerName || '').slice(0, 150),
      String(row.DeliveryCustomerHouseNo || '').slice(0, 100),
      String(row.DeliveryCustomerCity || '').slice(0, 100),
      String(row.DeliveryCustomerDistrictname || '').slice(0, 100),
      String(row.DeliveryCustomerdeliveryState || '').slice(0, 100),
      String(row.DeliveryCustomerdeliveryCountry || '').slice(0, 100),
      String(row.DeliveryCustomerpincode || '').slice(0, 20)
    );
  }

  await pool.request().input('OrderProducts', tvp).execute('dbo.SP_InsertOrderPaymentConfirmation_TVP');
}

async function updateOrderPaymentTvp({ orderId, paymentMode, paymentStatus, message }) {
  const pool = await ensureConnected('cart');
  const tvp = new sql.Table('dbo.OrderPaymentUpdateType');

  tvp.columns.add('OrderId', sql.NVarChar(50), { nullable: false });
  tvp.columns.add('PaymentMode', sql.NVarChar(50), { nullable: true });
  tvp.columns.add('PaymentStatus', sql.NVarChar(25), { nullable: true });
  tvp.columns.add('Message', sql.NVarChar(500), { nullable: true });

  tvp.rows.add(
    String(orderId).slice(0, 50),
    String(paymentMode).slice(0, 50),
    String(paymentStatus).slice(0, 25),
    String(message || '').slice(0, 500)
  );

  await pool.request().input('Updates', tvp).execute('dbo.SP_UpdatePayment');
}

async function getConfirmedOrderItemsForStock(orderId) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('OrderId', sql.VarChar(50), orderId.slice(0, 50))
    .execute('dbo.SP_GetOrderPaymentByProductId');
  return res.recordset || [];
}

async function markCartPaidAfterCheckout(email, productId) {
  const pool = await ensureConnected('cart');
  await pool
    .request()
    .input('UserEmailid', sql.VarChar(100), String(email || '').slice(0, 100))
    .input('ProductId', sql.VarChar(50), String(productId || '').slice(0, 50))
    .execute('dbo.SP_UpdateCartforallCustomersAfterPayment');
}

async function decrementApparelStockAfterPayment(categoryId, size, qty) {
  const pool = await ensureConnected('main');
  await pool
    .request()
    .input('CategoryID', sql.VarChar(20), String(categoryId).slice(0, 20))
    .input('Size', sql.VarChar(10), String(size || '').slice(0, 10))
    .input('PurchaseQty', sql.Int, Number(qty))
    .execute('dbo.SP_UpdateStockAfterPayment');
}

async function getCustomerPaidOrdersPaged(mobileNo, pageIndex, pageSize) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('CustomerPhone', sql.NVarChar(50), mobileNo.slice(0, 50))
    .input('PageIndex', sql.Int, pageIndex)
    .input('PageSize', sql.Int, pageSize)
    .execute('dbo.SP_GetUserPaidOrdersHistory_Paged');
  const rows = res.recordsets?.[0] || [];
  const totalRow = res.recordsets?.[1]?.[0] || {};
  const totalRecords = Number(Object.values(totalRow)[0] || 0);
  return { rows, totalRecords };
}

async function getAllCustomerOrders(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('CustomerPhone', sql.NVarChar(20), mobileNo.slice(0, 20))
    .execute('dbo.SP_GetPaymentsConfirmationOrdersByCustomerPhone');
  return res.recordset || [];
}

async function getCustomerOrderDetailByOrderId(orderId, mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('OrderId', sql.NVarChar(50), orderId.slice(0, 50))
    .input('CustomerPhone', sql.NVarChar(20), mobileNo.slice(0, 20))
    .query(
      `SELECT Id, CreatedOn, OrderId, ProductTitle, ProductId, ProductSize, ProductColor,
              ProductQuantity, ProductedIDGrouping, ProductTotalQuantity, CustomerName,
              CustomerEmail, CustomerPhone, Amount, PaymentMode, PaymentStatus, Message,
              TotalDeliveryCharges, TotalAmount, ProductOwnerEmailId,
              DeliveryCustomerName, DeliveryCustomerHouseNo, DeliveryCustomerCity,
              DeliveryCustomerDistrictname, DeliveryCustomerdeliveryState,
              DeliveryCustomerdeliveryCountry, DeliveryCustomerpincode,
              PackingStatus, PackingDate, OrderVerification, OrderSendDate
       FROM dbo.OrderPaymentsConfirmation
       WHERE OrderId = @OrderId AND CustomerPhone = @CustomerPhone
       ORDER BY Id ASC;`
    );
  return res.recordset || [];
}

module.exports = {
  insertOrderConfirmationTvp,
  updateOrderPaymentTvp,
  getConfirmedOrderItemsForStock,
  markCartPaidAfterCheckout,
  decrementApparelStockAfterPayment,
  getCustomerPaidOrdersPaged,
  getAllCustomerOrders,
  getCustomerOrderDetailByOrderId,
};
