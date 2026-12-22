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

async function getCustomerPaidOrdersPaged(mobileNo, pageIndex, pageSize, filters = {}) {
  const pool = await ensureConnected('cart');
  const status = String(filters.status || 'paid').toLowerCase();
  const dateStr = filters.date ? String(filters.date).trim().slice(0, 10) : null;
  const trimmedSearch = String(filters.search || '').trim();
  const searchPattern = trimmedSearch ? `%${trimmedSearch}%` : null;
  const offset = (pageIndex - 1) * pageSize;

  const res = await pool
    .request()
    .input('CustomerPhone', sql.NVarChar(50), mobileNo.slice(0, 50))
    .input('StatusFilter', sql.VarChar(20), status)
    .input('TargetDateStr', sql.VarChar(10), dateStr)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `;WITH FilteredOrders AS (
         SELECT O.Id, O.CreatedOn, O.OrderId, O.ProductTitle, O.ProductId, O.ProductSize, O.ProductColor,
                O.ProductQuantity, O.ProductedIDGrouping, O.ProductTotalQuantity, O.CustomerName,
                O.CustomerEmail, O.CustomerPhone, O.Amount, O.PaymentMode, O.PaymentStatus, O.Message,
                O.TotalDeliveryCharges, O.TotalAmount, O.ProductOwnerEmailId,
                O.PackingStatus, O.PackingDate, O.OrderVerification, O.OrderSendDate,
                ISNULL(O.DeliveryCustomerName, A.Name) AS DeliveryCustomerName,
                ISNULL(O.DeliveryCustomerHouseNo, A.HouseNo) AS DeliveryCustomerHouseNo,
                ISNULL(O.DeliveryCustomerCity, A.City) AS DeliveryCustomerCity,
                ISNULL(O.DeliveryCustomerDistrictname, A.District) AS DeliveryCustomerDistrictname,
                ISNULL(O.DeliveryCustomerdeliveryState, A.State) AS DeliveryCustomerdeliveryState,
                ISNULL(O.DeliveryCustomerdeliveryCountry, A.Country) AS DeliveryCustomerdeliveryCountry,
                ISNULL(O.DeliveryCustomerpincode, A.Pincode) AS DeliveryCustomerpincode
         FROM dbo.OrderPaymentsConfirmation O WITH (NOLOCK)
         LEFT JOIN dbo.CustomersDeliveryAddress A WITH (NOLOCK)
           ON A.MobileNo = O.CustomerPhone
          AND A.DefaultAddress = 'YES'
         WHERE O.CustomerPhone = @CustomerPhone
           AND (
             @StatusFilter = 'all' OR
             (@StatusFilter = 'paid' AND O.PaymentStatus = 'PAID') OR
             (@StatusFilter = 'pending' AND O.PaymentStatus = 'Pending') OR
             (@StatusFilter = 'packed' AND O.PaymentStatus = 'PAID' AND O.PackingStatus = 'Packed') OR
             (@StatusFilter = 'not_packed' AND O.PaymentStatus = 'PAID' AND ISNULL(O.PackingStatus, '') <> 'Packed')
           )
           AND (@TargetDateStr IS NULL OR CAST(O.CreatedOn AS DATE) = CONVERT(DATE, @TargetDateStr, 23))
           AND (@SearchPattern IS NULL OR (
             O.OrderId LIKE @SearchPattern OR
             O.ProductTitle LIKE @SearchPattern OR
             O.ProductId LIKE @SearchPattern OR
             ISNULL(O.PaymentMode, '') LIKE @SearchPattern OR
             ISNULL(O.PackingStatus, '') LIKE @SearchPattern
           ))
       )
       SELECT *, COUNT_BIG(1) OVER() AS TotalRecords
       FROM FilteredOrders
       ORDER BY CreatedOn DESC, Id DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );

  const rows = res.recordset || [];
  let totalRecords = Number(rows[0]?.TotalRecords || 0);
  if (rows.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('CustomerPhone', sql.NVarChar(50), mobileNo.slice(0, 50))
      .input('StatusFilter', sql.VarChar(20), status)
      .input('TargetDateStr', sql.VarChar(10), dateStr)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .query(
        `SELECT COUNT_BIG(1) AS TotalRecords
         FROM dbo.OrderPaymentsConfirmation O WITH (NOLOCK)
         WHERE O.CustomerPhone = @CustomerPhone
           AND (
             @StatusFilter = 'all' OR
             (@StatusFilter = 'paid' AND O.PaymentStatus = 'PAID') OR
             (@StatusFilter = 'pending' AND O.PaymentStatus = 'Pending') OR
             (@StatusFilter = 'packed' AND O.PaymentStatus = 'PAID' AND O.PackingStatus = 'Packed') OR
             (@StatusFilter = 'not_packed' AND O.PaymentStatus = 'PAID' AND ISNULL(O.PackingStatus, '') <> 'Packed')
           )
           AND (@TargetDateStr IS NULL OR CAST(O.CreatedOn AS DATE) = CONVERT(DATE, @TargetDateStr, 23))
           AND (@SearchPattern IS NULL OR (
             O.OrderId LIKE @SearchPattern OR
             O.ProductTitle LIKE @SearchPattern OR
             O.ProductId LIKE @SearchPattern OR
             ISNULL(O.PaymentMode, '') LIKE @SearchPattern OR
             ISNULL(O.PackingStatus, '') LIKE @SearchPattern
           ));`
      );
    totalRecords = Number(cntRes.recordset?.[0]?.TotalRecords || 0);
  }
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
