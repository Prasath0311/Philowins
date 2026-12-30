const { ensureConnected, sql } = require('../config/database');
const { SEGMENT_CONFIG } = require('../utils/categoryPrefix');
const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const {
  getBusinessRegistrationByEmail,
  getSellerProfilePhotoMetaByEmail,
} = require('./seller.repository');

const APPAREL_SEGMENTS = ['womens', 'mens', 'girls', 'boys'];

const APPAREL_STOCK_EXPR = `COALESCE(
  TRY_CONVERT(INT, TotalStock),
  ISNULL(TRY_CONVERT(INT, StockQuantityForXSMALL), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityForSMALL), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityForMEDIUM), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityForLARGE), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityForXTRALARGE), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityFor2EXTRALARGE), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityFor3EXTRALARGE), 0) +
  ISNULL(TRY_CONVERT(INT, StockQuantityFor4EXTRALARGE), 0)
)`;

const APPAREL_STOCK_EXPR_P = `COALESCE(
  TRY_CONVERT(INT, p.TotalStock),
  ISNULL(TRY_CONVERT(INT, p.StockQuantityForXSMALL), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityForSMALL), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityForMEDIUM), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityForLARGE), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityForXTRALARGE), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityFor2EXTRALARGE), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityFor3EXTRALARGE), 0) +
  ISNULL(TRY_CONVERT(INT, p.StockQuantityFor4EXTRALARGE), 0)
)`;

const APPAREL_COLUMNS = `
  p.CategoryName, p.CategoryID, p.ProductName, p.BrandName, p.Material, p.Color, p.Size, p.Pattern,
  p.Style, p.Price, p.Discount, p.FinalPrice, p.IsAvailable, p.DateAdded, p.Description,
  p.IsActive, p.Gender, p.FitType, p.PantLength, p.Sleevetype, p.Neckstyle, p.Closuretype,
  p.ProductID, p.OwnerEmailId, p.Manufacturer, p.Packer, p.ItemWeight, p.IncludedComponents,
  p.GenericName, p.Rank, p.XSSize, p.SSize, p.MSize, p.LSize, p.XLSize, p.XXLSize,
  p.XXXLSize, p.XXXXLSize, p.StockQuantityForXSMALL, p.StockQuantityForSMALL,
  p.StockQuantityForMEDIUM, p.StockQuantityForLARGE, p.StockQuantityForXTRALARGE,
  p.StockQuantityFor2EXTRALARGE, p.StockQuantityFor3EXTRALARGE, p.StockQuantityFor4EXTRALARGE,
  p.TotalStock
`;

const ELECTRONICS_COLUMNS = `
  p.Id, p.CreatedDate, p.CategoryID, p.CategotyType, p.ProductName, p.BrandName, p.Color,
  p.ModelNumber, p.ModelName, p.BoxContents, p.AgeRange, p.Country, p.NumberofItems,
  p.GlobalTradeIdentificationNumber, p.Manufacturer, p.ImporterContactInformation,
  p.ManufacturerContactInformation, p.PackerContactInformation, p.ItemTypeName,
  p.WarrantyDescription, p.HeadphonesEarPlacement, p.HeadphoneFormFactor, p.EarpieceShape,
  p.ControlType, p.ControlMethod, p.BatteryCharge, p.BatteryAverage, p.ImpedanceUnitofMeasure,
  p.NoiseControl, p.FrequencyRange, p.AudioDriverType, p.AudioDriverSize, p.HeadphoneJack,
  p.NetworkConnectivityTechnology, p.WirelessTechnologyType, p.BluetoothRange, p.BluetoothVersion,
  p.Description, p.MRPPrice, p.FinalPrice, p.Discount, p.IsAvailable, p.NormalizeProductName,
  p.TotalStock, p.IsActive, p.Packer, p.ItemWeight, p.OwnerEmailID, p.ProductList, p.ProductType,
  p.SoundMode, p.OutputPower, p.LoudSpeakerFrequencyRange
`;

function bindOrderInClause(req, orderIds, prefix = 'ord') {
  const names = [];
  orderIds.forEach((oid, idx) => {
    const param = `${prefix}${idx}`;
    names.push(`@${param}`);
    req.input(param, sql.NVarChar(50), String(oid));
  });
  return names.join(', ');
}

async function getAllSellersRaw() {
  const pool = await ensureConnected('main');
  const res = await pool.request().query(
    `SELECT id, Acc_CreatedDate, UserName, Emailid, Mobile, ActiveStatus
     FROM dbo.AccountforSeller WITH (NOLOCK)
     ORDER BY id DESC;`
  );
  return res.recordset || [];
}

async function getSellerByEmailRaw(email) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('Emailid', sql.VarChar(50), email)
    .query(
      `SELECT TOP 1 id, Acc_CreatedDate, UserName, Emailid, Mobile, ActiveStatus
       FROM dbo.AccountforSeller WITH (NOLOCK)
       WHERE LOWER(LTRIM(RTRIM(Emailid))) = LOWER(LTRIM(RTRIM(@Emailid)))
       ORDER BY id DESC;`
    );
  return res.recordset?.[0] || null;
}

async function updateSellerAccountActiveStatus(email, activeStatus) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('Emailid', sql.VarChar(50), email)
    .input('ActiveStatus', sql.VarChar(50), activeStatus)
    .query(
      `UPDATE dbo.AccountforSeller
       SET ActiveStatus = @ActiveStatus
       WHERE LOWER(LTRIM(RTRIM(Emailid))) = LOWER(LTRIM(RTRIM(@Emailid)));`
    );
  return Number(res.rowsAffected?.[0] || 0);
}

async function getAllSellerProfilePhotosMetaRaw() {
  const pool = await ensureConnected('main');
  try {
    const res = await pool.request().query(
      `SELECT
         SellerEmail,
         ContentType,
         FileName,
         UpdatedOn,
         DATALENGTH(PhotoData) AS ByteSize
       FROM dbo.SellerProfilePhotos WITH (NOLOCK)
       WHERE PhotoData IS NOT NULL
         AND DATALENGTH(PhotoData) > 0;`
    );
    return { tableSupported: true, rows: res.recordset || [] };
  } catch (err) {
    if (err?.number === 208) {
      return { tableSupported: false, rows: [] };
    }
    throw err;
  }
}

async function getAllBusinessRegistrationsRaw() {
  const pool = await ensureConnected('main');
  const baseCols = `
    BusinessRegistrationID,
    BusinessName,
    BusinessRegistrationAddress,
    OfficeAddress,
    BusinessType,
    BusinessRegistrationNumber,
    GSTIN,
    BusinessPAN,
    YearOfEstablishment,
    BusinessCategory,
    AccountHolderName,
    BankName,
    AccountNumber,
    IFSCCode,
    BranchName,
    CreatedDate,
    SellerEmail
  `;

  try {
    const res = await pool.request().query(
      `SELECT
         ${baseCols},
         ApprovalStatus,
         RejectionReason,
         ReviewedDate
       FROM dbo.BusinessRegistrationDetails WITH (NOLOCK)
       ORDER BY BusinessRegistrationID DESC;`
    );
    return { tableSupported: true, hasApprovalColumns: true, rows: res.recordset || [] };
  } catch (err) {
    if (err?.number === 208) {
      return { tableSupported: false, hasApprovalColumns: false, rows: [] };
    }
    if (err?.number !== 207) throw err;
    const fallbackRes = await pool.request().query(
      `SELECT ${baseCols}
       FROM dbo.BusinessRegistrationDetails WITH (NOLOCK)
       ORDER BY BusinessRegistrationID DESC;`
    );
    return { tableSupported: true, hasApprovalColumns: false, rows: fallbackRes.recordset || [] };
  }
}

async function updateSellerBusinessApproval(email, { approvalStatus, rejectionReason = null }) {
  const existing = await getBusinessRegistrationByEmail(email);
  if (!existing.tableSupported || !existing.hasApprovalColumns) {
    throw new NotImplementedFeatureError(
      'Seller Business Approval',
      'BusinessRegistrationDetails or ApprovalStatus columns do not exist in the active database.'
    );
  }
  if (!existing.record) {
    throw new AppError(
      `Seller "${email}" has not submitted Business Registration details yet.`,
      404,
      'BUSINESS_REGISTRATION_NOT_FOUND'
    );
  }

  const pool = await ensureConnected('main');
  const nextReason =
    approvalStatus === 'Approved' || approvalStatus === 'Pending'
      ? null
      : rejectionReason
        ? String(rejectionReason).trim().slice(0, 500)
        : null;

  const updRes = await pool
    .request()
    .input('BusinessRegistrationID', sql.Int, Number(existing.record.BusinessRegistrationID))
    .input('ApprovalStatus', sql.VarChar(20), approvalStatus)
    .input('RejectionReason', sql.NVarChar(500), nextReason)
    .query(
      `UPDATE dbo.BusinessRegistrationDetails
       SET ApprovalStatus = @ApprovalStatus,
           RejectionReason = @RejectionReason,
           ReviewedDate = GETDATE()
       WHERE BusinessRegistrationID = @BusinessRegistrationID;`
    );

  const latest = await getBusinessRegistrationByEmail(email);
  return {
    rowsAffected: Number(updRes.rowsAffected?.[0] || 0),
    latest,
  };
}

async function getProductAggregatesByOwner() {
  const [mainPool, elecPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('electronics'),
  ]);

  const [mainRes, elecRes] = await Promise.all([
    mainPool.request().query(
      `WITH AllApparel AS (
         SELECT 'womens' AS Seg, OwnerEmailId, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforWoMens WITH (NOLOCK)
         UNION ALL
         SELECT 'mens' AS Seg, OwnerEmailId, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforMens WITH (NOLOCK)
         UNION ALL
         SELECT 'girls' AS Seg, OwnerEmailId, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK)
         UNION ALL
         SELECT 'boys' AS Seg, OwnerEmailId, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforMalesKids WITH (NOLOCK)
       )
       SELECT
         LOWER(LTRIM(RTRIM(ISNULL(OwnerEmailId, '')))) AS OwnerKey,
         Seg,
         COUNT(1) AS TotalCount,
         SUM(CASE WHEN IsActive = 'Yes' THEN 1 ELSE 0 END) AS ActiveCount,
         SUM(CASE WHEN ISNULL(IsActive, '') NOT IN ('Yes', 'DELETED') THEN 1 ELSE 0 END) AS InactiveCount,
         SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED' AND Stock <= 0 THEN 1 ELSE 0 END) AS OutOfStockCount,
         SUM(CASE WHEN UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED' AND Stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END) AS LowStockCount
       FROM AllApparel
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED'
       GROUP BY LOWER(LTRIM(RTRIM(ISNULL(OwnerEmailId, '')))), Seg;`
    ),
    elecPool.request().query(
      `SELECT
         LOWER(LTRIM(RTRIM(ISNULL(OwnerEmailID, '')))) AS OwnerKey,
         'electronics' AS Seg,
         COUNT(1) AS TotalCount,
         SUM(CASE WHEN IsActive = 'Yes' THEN 1 ELSE 0 END) AS ActiveCount,
         SUM(CASE WHEN ISNULL(IsActive, '') NOT IN ('Yes', 'DELETED') THEN 1 ELSE 0 END) AS InactiveCount,
         SUM(CASE WHEN ISNULL(TRY_CONVERT(INT, TotalStock), 0) <= 0 THEN 1 ELSE 0 END) AS OutOfStockCount,
         SUM(CASE WHEN ISNULL(TRY_CONVERT(INT, TotalStock), 0) BETWEEN 1 AND 5 THEN 1 ELSE 0 END) AS LowStockCount
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED'
       GROUP BY LOWER(LTRIM(RTRIM(ISNULL(OwnerEmailID, ''))));`
    ),
  ]);

  return [...(mainRes.recordset || []), ...(elecRes.recordset || [])];
}

async function getOrderAggregatesByOwner({ fromDate = null, toDate = null } = {}) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('FromDate', sql.VarChar(10), fromDate)
    .input('ToDate', sql.VarChar(10), toDate)
    .query(
      `SELECT
         LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) AS OwnerKey,
         COUNT(DISTINCT OrderId) AS TotalOrders,
         COUNT(DISTINCT CASE WHEN PaymentStatus = 'PAID' THEN OrderId END) AS PaidOrders,
         COUNT(DISTINCT CASE WHEN PaymentStatus = 'ACTIVE' THEN OrderId END) AS LegacyActiveOrders,
         COUNT(DISTINCT CASE WHEN PaymentStatus = 'Pending' THEN OrderId END) AS PendingOrders,
         COUNT(1) AS TotalLines,
         SUM(CASE WHEN PaymentStatus = 'PAID' THEN ISNULL(TRY_CONVERT(INT, ProductQuantity), 1) ELSE 0 END) AS PaidUnits,
         SUM(CASE WHEN PaymentStatus = 'PAID' THEN ISNULL(Amount, 0) ELSE 0 END) AS PaidGrossSales,
         SUM(CASE WHEN PaymentStatus = 'ACTIVE' THEN ISNULL(Amount, 0) ELSE 0 END) AS LegacyActiveGrossSales,
         SUM(CASE WHEN PaymentStatus = 'Pending' THEN ISNULL(Amount, 0) ELSE 0 END) AS PendingGrossSales,
         SUM(CASE WHEN PaymentStatus = 'PAID' AND PackingStatus = 'Packed' THEN 1 ELSE 0 END) AS PackedLines,
         SUM(CASE WHEN PaymentStatus = 'PAID' AND ISNULL(PackingStatus, '') <> 'Packed' THEN 1 ELSE 0 END) AS NotPackedLines,
         MAX(CreatedOn) AS LastOrderDate
       FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
       WHERE (@FromDate IS NULL OR CAST(CreatedOn AS DATE) >= CONVERT(DATE, @FromDate, 23))
         AND (@ToDate IS NULL OR CAST(CreatedOn AS DATE) <= CONVERT(DATE, @ToDate, 23))
       GROUP BY LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, ''))));`
    );
  return res.recordset || [];
}

async function getGlobalDashboardData({ period = 'daily', fromDate = null, toDate = null } = {}) {
  const [mainPool, elecPool, cartPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('electronics'),
    ensureConnected('cart'),
  ]);

  const bucketExpr =
    period === 'monthly'
      ? 'CONVERT(varchar(7), CreatedOn, 23)'
      : period === 'weekly'
        ? 'CONVERT(varchar(10), DATEADD(week, DATEDIFF(week, 0, CreatedOn), 0), 23)'
        : 'CONVERT(varchar(10), CreatedOn, 23)';

  const [mainRes, elecCountsRes, cartRes] = await Promise.all([
    mainPool.request().query(
      `SELECT
         (SELECT COUNT(1) FROM dbo.AccountforCustomer WITH (NOLOCK)) AS TotalCustomers,
         (SELECT COUNT(1) FROM dbo.AccountforCustomer WITH (NOLOCK) WHERE IsActive = 'ACTIVE') AS ActiveCustomers,
         (SELECT COUNT(1) FROM dbo.AccountforSeller WITH (NOLOCK)) AS TotalSellers,
         (SELECT COUNT(1) FROM dbo.AccountforSeller WITH (NOLOCK) WHERE ActiveStatus = 'ACTIVE') AS ActiveSellers,
         (SELECT COUNT(1) FROM dbo.AccountforSeller WITH (NOLOCK) WHERE ISNULL(ActiveStatus, '') <> 'ACTIVE') AS InactiveSellers,
         (SELECT COUNT(1) FROM dbo.ProductRatings WITH (NOLOCK)) AS TotalReviews;

       SELECT TOP 5 'seller_signup' AS Kind, id, UserName AS Title, Emailid AS Actor, Acc_CreatedDate AS Timestamp, ActiveStatus AS Status
       FROM dbo.AccountforSeller WITH (NOLOCK)
       ORDER BY id DESC;

       SELECT TOP 5 'customer_signup' AS Kind, id, Emailid AS Title, Mobile AS Actor, Acc_CreateDate AS Timestamp, IsActive AS Status
       FROM dbo.AccountforCustomer WITH (NOLOCK)
       ORDER BY id DESC;

       SELECT TOP 5 Id, ProductId, RatingValue, ReviewMessage, ReviewCustomerEmailid, CreatedDate
       FROM dbo.ProductRatings WITH (NOLOCK)
       ORDER BY Id DESC;`
    ),
    elecPool.request().query(
      `SELECT
         COUNT(1) AS TotalCount,
         SUM(CASE WHEN IsActive = 'Yes' THEN 1 ELSE 0 END) AS ActiveCount
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
    ),
    cartPool
      .request()
      .input('FromDate', sql.VarChar(10), fromDate)
      .input('ToDate', sql.VarChar(10), toDate)
      .query(
        `SELECT
           COUNT(1) AS ActiveCartLines,
           ISNULL(SUM(TRY_CONVERT(INT, Quantity)), 0) AS ActiveCartUnits
         FROM dbo.CartforallCustomers WITH (NOLOCK)
         WHERE ISNULL(PaymentStatus, 'Nill') = 'Nill';

         ;WITH OrderHdr AS (
           SELECT
             OrderId,
             MAX(CASE WHEN PaymentStatus = 'PAID' THEN 3 WHEN PaymentStatus = 'ACTIVE' THEN 2 ELSE 1 END) AS StatusRank,
             MAX(PaymentStatus) AS PaymentStatus,
             SUM(ISNULL(Amount, 0)) AS ItemsSubtotal,
             COALESCE(
               NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0),
               SUM(ISNULL(Amount, 0)) + MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0))
             ) AS OrderTotal,
             SUM(CASE WHEN PackingStatus = 'Packed' THEN 1 ELSE 0 END) AS PackedLines,
             SUM(CASE WHEN ISNULL(PackingStatus, '') <> 'Packed' THEN 1 ELSE 0 END) AS NotPackedLines,
             COUNT(DISTINCT CASE WHEN LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, ''))) = '' THEN '__unassigned__' ELSE LOWER(LTRIM(RTRIM(ProductOwnerEmailId))) END) AS SellerCount
           FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
           WHERE (@FromDate IS NULL OR CAST(CreatedOn AS DATE) >= CONVERT(DATE, @FromDate, 23))
             AND (@ToDate IS NULL OR CAST(CreatedOn AS DATE) <= CONVERT(DATE, @ToDate, 23))
           GROUP BY OrderId
         )
         SELECT
           COUNT(1) AS TotalOrders,
           SUM(CASE WHEN StatusRank = 3 THEN 1 ELSE 0 END) AS PaidOrders,
           SUM(CASE WHEN StatusRank = 2 THEN 1 ELSE 0 END) AS LegacyActiveOrders,
           SUM(CASE WHEN StatusRank = 1 THEN 1 ELSE 0 END) AS PendingOrders,
           SUM(CASE WHEN StatusRank = 3 AND NotPackedLines = 0 THEN 1 ELSE 0 END) AS FullyPackedPaidOrders,
           SUM(CASE WHEN StatusRank = 3 AND NotPackedLines > 0 THEN 1 ELSE 0 END) AS AwaitingPackPaidOrders,
           SUM(CASE WHEN SellerCount > 1 THEN 1 ELSE 0 END) AS MultiSellerOrders,
           SUM(CASE WHEN StatusRank = 3 THEN OrderTotal ELSE 0 END) AS PaidOrderTotalSales,
           SUM(CASE WHEN StatusRank = 3 THEN ItemsSubtotal ELSE 0 END) AS PaidItemSales,
           SUM(CASE WHEN StatusRank = 2 THEN OrderTotal ELSE 0 END) AS LegacyActiveTotalSales,
           SUM(CASE WHEN StatusRank = 1 THEN OrderTotal ELSE 0 END) AS PendingOrderTotalValue
         FROM OrderHdr;

         ;WITH OrderBuckets AS (
           SELECT
             ${bucketExpr} AS Bucket,
             OrderId,
             MAX(CASE WHEN PaymentStatus = 'PAID' THEN 3 WHEN PaymentStatus = 'ACTIVE' THEN 2 ELSE 1 END) AS StatusRank,
             SUM(ISNULL(Amount, 0)) AS ItemsSubtotal,
             COALESCE(
               NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0),
               SUM(ISNULL(Amount, 0)) + MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0))
             ) AS OrderTotal
           FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
           WHERE (@FromDate IS NULL OR CAST(CreatedOn AS DATE) >= CONVERT(DATE, @FromDate, 23))
             AND (@ToDate IS NULL OR CAST(CreatedOn AS DATE) <= CONVERT(DATE, @ToDate, 23))
           GROUP BY ${bucketExpr}, OrderId
         )
         SELECT TOP 30
           Bucket,
           COUNT(1) AS TotalOrders,
           SUM(CASE WHEN StatusRank = 3 THEN 1 ELSE 0 END) AS PaidOrders,
           SUM(CASE WHEN StatusRank = 2 THEN 1 ELSE 0 END) AS LegacyActiveOrders,
           SUM(CASE WHEN StatusRank = 1 THEN 1 ELSE 0 END) AS PendingOrders,
           SUM(CASE WHEN StatusRank = 3 THEN OrderTotal ELSE 0 END) AS PaidSales,
           SUM(CASE WHEN StatusRank = 2 THEN OrderTotal ELSE 0 END) AS LegacyActiveSales,
           SUM(CASE WHEN StatusRank = 1 THEN OrderTotal ELSE 0 END) AS PendingSales
         FROM OrderBuckets
         GROUP BY Bucket
         ORDER BY Bucket DESC;

         SELECT TOP 10
           ProductId,
           MAX(ProductTitle) AS ProductTitle,
           MAX(NULLIF(LTRIM(RTRIM(ProductOwnerEmailId)), '')) AS OwnerEmail,
           COUNT(DISTINCT OrderId) AS OrderCount,
           SUM(ISNULL(TRY_CONVERT(INT, ProductQuantity), 1)) AS UnitsSold,
           SUM(ISNULL(Amount, 0)) AS GrossSales,
           SUM(CASE WHEN PaymentStatus = 'PAID' THEN ISNULL(Amount, 0) ELSE 0 END) AS PaidSales
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         WHERE (@FromDate IS NULL OR CAST(CreatedOn AS DATE) >= CONVERT(DATE, @FromDate, 23))
           AND (@ToDate IS NULL OR CAST(CreatedOn AS DATE) <= CONVERT(DATE, @ToDate, 23))
         GROUP BY ProductId
         ORDER BY SUM(CASE WHEN PaymentStatus = 'PAID' THEN ISNULL(Amount, 0) ELSE 0 END) DESC, UnitsSold DESC;

         SELECT TOP 8 OrderId, MAX(CreatedOn) AS CreatedOn, MAX(PaymentStatus) AS PaymentStatus,
                MAX(PaymentMode) AS PaymentMode, MAX(DeliveryCustomerName) AS DeliveryCustomerName,
                MAX(CustomerPhone) AS CustomerPhone, SUM(ISNULL(Amount, 0)) AS ItemsSubtotal,
                COALESCE(NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0), SUM(ISNULL(Amount, 0))) AS OrderTotal,
                COUNT(1) AS ItemCount
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         GROUP BY OrderId
         ORDER BY MAX(CreatedOn) DESC;`
      ),
  ]);

  return {
    mainCounts: mainRes.recordsets?.[0]?.[0] || {},
    elecCounts: elecCountsRes.recordset?.[0] || {},
    cartSummary: cartRes.recordsets?.[0]?.[0] || {},
    orderSummary: cartRes.recordsets?.[1]?.[0] || {},
    salesTrend: (cartRes.recordsets?.[2] || []).slice().reverse(),
    topProducts: cartRes.recordsets?.[3] || [],
    recentOrders: cartRes.recordsets?.[4] || [],
    recentSellers: mainRes.recordsets?.[1] || [],
    recentCustomers: mainRes.recordsets?.[2] || [],
    recentRatings: mainRes.recordsets?.[3] || [],
  };
}

async function listGlobalProductsPaged({
  segment = 'all',
  status = 'all',
  stockStatus = 'all',
  ownerEmail = '',
  categoryName = '',
  brandName = '',
  search = '',
  sortBy = 'newest',
  pageIndex = 1,
  pageSize = 20,
}) {
  const offset = (pageIndex - 1) * pageSize;
  const fetchLimit = Math.min(pageIndex * pageSize, 2000);
  const normSegment = String(segment || 'all').toLowerCase();
  const normStatus = String(status || 'all').toLowerCase();
  const normStock = String(stockStatus || 'all').toLowerCase();
  const normOwner = String(ownerEmail || '').trim();
  const owner25 = normOwner ? normOwner.slice(0, 25) : null;
  const ownerFull = normOwner ? normOwner.slice(0, 50) : null;
  const catPattern = categoryName ? `%${String(categoryName).trim()}%` : null;
  const brandPattern = brandName ? `%${String(brandName).trim()}%` : null;
  const searchPattern = search && String(search).trim() ? `%${String(search).trim()}%` : null;
  const normSort = String(sortBy || 'newest').toLowerCase();

  const buildMainQuery = async (tableSegments) => {
    const pool = await ensureConnected('main');
    const whereClause = `
      WHERE (
        (@Status = 'active' AND p.IsActive = 'Yes') OR
        (@Status = 'inactive' AND ISNULL(p.IsActive, '') NOT IN ('Yes', 'DELETED')) OR
        (@Status = 'deleted' AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) = 'DELETED') OR
        (@Status = 'all' AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) <> 'DELETED')
      )
      AND (@OwnerFull IS NULL OR LOWER(LTRIM(RTRIM(ISNULL(p.OwnerEmailId, '')))) = LOWER(@OwnerFull))
      AND (@CatPattern IS NULL OR ISNULL(p.CategoryName, '') LIKE @CatPattern OR ISNULL(p.ProductName, '') LIKE @CatPattern)
      AND (@BrandPattern IS NULL OR ISNULL(p.BrandName, '') LIKE @BrandPattern)
      AND (@StockStatus = 'all'
        OR (@StockStatus = 'in_stock' AND ${APPAREL_STOCK_EXPR_P} > 0)
        OR (@StockStatus = 'low_stock' AND ${APPAREL_STOCK_EXPR_P} BETWEEN 1 AND 5)
        OR (@StockStatus = 'out_of_stock' AND ${APPAREL_STOCK_EXPR_P} <= 0))
      AND (@SearchPattern IS NULL OR (
        p.CategoryID LIKE @SearchPattern OR
        ISNULL(p.ProductName, '') LIKE @SearchPattern OR
        ISNULL(p.BrandName, '') LIKE @SearchPattern OR
        ISNULL(p.CategoryName, '') LIKE @SearchPattern OR
        ISNULL(p.OwnerEmailId, '') LIKE @SearchPattern OR
        ISNULL(p.Color, '') LIKE @SearchPattern
      ))
    `;

    const unionSql = tableSegments
      .map(
        (segKey) =>
          `SELECT '${segKey}' AS SegKey, ${APPAREL_COLUMNS}, ${APPAREL_STOCK_EXPR_P} AS ComputedTotalStock FROM dbo.[${SEGMENT_CONFIG[segKey].productTable}] p WITH (NOLOCK) ${whereClause}`
      )
      .join('\nUNION ALL\n');

    const req = pool
      .request()
      .input('Status', sql.VarChar(20), normStatus)
      .input('OwnerFull', sql.VarChar(50), ownerFull)
      .input('CatPattern', sql.NVarChar(150), catPattern)
      .input('BrandPattern', sql.NVarChar(150), brandPattern)
      .input('StockStatus', sql.VarChar(20), normStock)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('SortBy', sql.VarChar(20), normSort)
      .input('Offset', sql.Int, normSegment === 'all' ? 0 : offset)
      .input('FetchCount', sql.Int, normSegment === 'all' ? fetchLimit : pageSize);

    const res = await req.query(
      `WITH Combined AS (${unionSql})
       SELECT *,
         COUNT_BIG(1) OVER() AS TotalCount,
         SUM(CASE WHEN SegKey = 'womens' THEN 1 ELSE 0 END) OVER() AS womensCount,
         SUM(CASE WHEN SegKey = 'mens' THEN 1 ELSE 0 END) OVER() AS mensCount,
         SUM(CASE WHEN SegKey = 'girls' THEN 1 ELSE 0 END) OVER() AS girlsCount,
         SUM(CASE WHEN SegKey = 'boys' THEN 1 ELSE 0 END) OVER() AS boysCount
       FROM Combined
       ORDER BY
         CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END ASC,
         CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END DESC,
         CASE WHEN @SortBy = 'stock_asc' THEN ComputedTotalStock END ASC,
         CASE WHEN @SortBy = 'stock_desc' THEN ComputedTotalStock END DESC,
         CASE WHEN @SortBy = 'name_asc' THEN ProductName END ASC,
         CASE WHEN @SortBy = 'oldest' THEN TRY_CONVERT(DATETIME2, DateAdded) END ASC,
         TRY_CONVERT(DATETIME2, DateAdded) DESC,
         CategoryID DESC
       OFFSET @Offset ROWS FETCH NEXT @FetchCount ROWS ONLY;`
    );

    const rows = res.recordset || [];
    const first = rows[0] || {};
    let totalCount = Number(first.TotalCount || 0);
    if (rows.length === 0 && normSegment !== 'all' && offset > 0) {
      const cntRes = await pool
        .request()
        .input('Status', sql.VarChar(20), normStatus)
        .input('OwnerFull', sql.VarChar(50), ownerFull)
        .input('CatPattern', sql.NVarChar(150), catPattern)
        .input('BrandPattern', sql.NVarChar(150), brandPattern)
        .input('StockStatus', sql.VarChar(20), normStock)
        .input('SearchPattern', sql.NVarChar(150), searchPattern)
        .query(`WITH Combined AS (${unionSql}) SELECT COUNT_BIG(1) AS TotalCount FROM Combined;`);
      totalCount = Number(cntRes.recordset?.[0]?.TotalCount || 0);
    }

    return {
      rows,
      totalCount,
      segmentCounts: {
        womens: Number(first.womensCount || 0),
        mens: Number(first.mensCount || 0),
        girls: Number(first.girlsCount || 0),
        boys: Number(first.boysCount || 0),
      },
    };
  };

  const queryElectronics = async (useOffset, useLimit) => {
    const elecPool = await ensureConnected('electronics');
    const whereClause = `
      WHERE (
        (@Status = 'active' AND p.IsActive = 'Yes') OR
        (@Status = 'inactive' AND ISNULL(p.IsActive, '') NOT IN ('Yes', 'DELETED')) OR
        (@Status = 'deleted' AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) = 'DELETED') OR
        (@Status = 'all' AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) <> 'DELETED')
      )
      AND (@OwnerFull IS NULL OR LOWER(LTRIM(RTRIM(ISNULL(p.OwnerEmailID, '')))) IN (LOWER(@OwnerFull), LOWER(@Owner25)))
      AND (@CatPattern IS NULL OR ISNULL(p.CategotyType, '') LIKE @CatPattern OR ISNULL(p.ProductList, '') LIKE @CatPattern)
      AND (@BrandPattern IS NULL OR ISNULL(p.BrandName, '') LIKE @BrandPattern)
      AND (@StockStatus = 'all'
        OR (@StockStatus = 'in_stock' AND ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) > 0)
        OR (@StockStatus = 'low_stock' AND ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) BETWEEN 1 AND 5)
        OR (@StockStatus = 'out_of_stock' AND ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) <= 0))
      AND (@SearchPattern IS NULL OR (
        p.CategoryID LIKE @SearchPattern OR
        ISNULL(p.ProductName, '') LIKE @SearchPattern OR
        ISNULL(p.BrandName, '') LIKE @SearchPattern OR
        ISNULL(p.CategotyType, '') LIKE @SearchPattern OR
        ISNULL(p.ProductList, '') LIKE @SearchPattern OR
        ISNULL(p.OwnerEmailID, '') LIKE @SearchPattern OR
        ISNULL(p.ModelNumber, '') LIKE @SearchPattern OR
        ISNULL(p.ModelName, '') LIKE @SearchPattern
      ))
    `;

    const res = await elecPool
      .request()
      .input('Status', sql.VarChar(20), normStatus)
      .input('OwnerFull', sql.VarChar(50), ownerFull)
      .input('Owner25', sql.VarChar(25), owner25)
      .input('CatPattern', sql.NVarChar(150), catPattern)
      .input('BrandPattern', sql.NVarChar(150), brandPattern)
      .input('StockStatus', sql.VarChar(20), normStock)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('SortBy', sql.VarChar(20), normSort)
      .input('Offset', sql.Int, useOffset)
      .input('FetchCount', sql.Int, useLimit)
      .query(
        `SELECT 'electronics' AS SegKey, ${ELECTRONICS_COLUMNS}, COUNT_BIG(1) OVER() AS TotalCount
         FROM dbo.ElectronicsProducts p WITH (NOLOCK)
         ${whereClause}
         ORDER BY
           CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) END ASC,
           CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) END DESC,
           CASE WHEN @SortBy = 'stock_asc' THEN ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) END ASC,
           CASE WHEN @SortBy = 'stock_desc' THEN ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) END DESC,
           CASE WHEN @SortBy = 'name_asc' THEN p.ProductName END ASC,
           CASE WHEN @SortBy = 'oldest' THEN p.Id END ASC,
           p.Id DESC, p.CategoryID DESC
         OFFSET @Offset ROWS FETCH NEXT @FetchCount ROWS ONLY;`
      );
    const rows = res.recordset || [];
    let totalCount = Number(rows[0]?.TotalCount || 0);
    if (rows.length === 0 && useOffset > 0) {
      const cntRes = await elecPool
        .request()
        .input('Status', sql.VarChar(20), normStatus)
        .input('OwnerFull', sql.VarChar(50), ownerFull)
        .input('Owner25', sql.VarChar(25), owner25)
        .input('CatPattern', sql.NVarChar(150), catPattern)
        .input('BrandPattern', sql.NVarChar(150), brandPattern)
        .input('StockStatus', sql.VarChar(20), normStock)
        .input('SearchPattern', sql.NVarChar(150), searchPattern)
        .query(`SELECT COUNT_BIG(1) AS TotalCount FROM dbo.ElectronicsProducts p WITH (NOLOCK) ${whereClause};`);
      totalCount = Number(cntRes.recordset?.[0]?.TotalCount || 0);
    }
    return { rows, totalCount };
  };

  if (normSegment === 'electronics') {
    const elec = await queryElectronics(offset, pageSize);
    return {
      rows: elec.rows,
      totalRecords: elec.totalCount,
      segmentCounts: { electronics: elec.totalCount },
    };
  }

  if (APPAREL_SEGMENTS.includes(normSegment)) {
    const main = await buildMainQuery([normSegment]);
    return {
      rows: main.rows,
      totalRecords: main.totalCount,
      segmentCounts: { [normSegment]: main.totalCount },
    };
  }

  const [main, elec] = await Promise.all([
    buildMainQuery(APPAREL_SEGMENTS),
    queryElectronics(0, fetchLimit),
  ]);

  return {
    rows: [...main.rows, ...elec.rows],
    totalRecords: main.totalCount + elec.totalCount,
    segmentCounts: {
      ...main.segmentCounts,
      electronics: elec.totalCount,
    },
  };
}

async function getAdminProductDetailRaw(segmentCfg, categoryId) {
  const pool = await ensureConnected(segmentCfg.database);
  if (segmentCfg.segment === 'electronics') {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(25), categoryId)
      .query(
        `SELECT TOP 1 ${ELECTRONICS_COLUMNS},
                ISNULL(imgs.hasImg1, 0) AS hasImg1,
                ISNULL(imgs.hasImg2, 0) AS hasImg2,
                ISNULL(imgs.hasImg3, 0) AS hasImg3,
                ISNULL(imgs.hasImg4, 0) AS hasImg4,
                ISNULL(imgs.hasImg5, 0) AS hasImg5
         FROM dbo.ElectronicsProducts p WITH (NOLOCK)
         OUTER APPLY (
           SELECT
             MAX(CASE WHEN DATALENGTH(img.Img1) > 0 THEN 1 ELSE 0 END) AS hasImg1,
             MAX(CASE WHEN DATALENGTH(img.Img2) > 0 THEN 1 ELSE 0 END) AS hasImg2,
             MAX(CASE WHEN DATALENGTH(img.Img3) > 0 THEN 1 ELSE 0 END) AS hasImg3,
             MAX(CASE WHEN DATALENGTH(img.Img4) > 0 THEN 1 ELSE 0 END) AS hasImg4,
             MAX(CASE WHEN DATALENGTH(img.Img5) > 0 THEN 1 ELSE 0 END) AS hasImg5
           FROM dbo.[${segmentCfg.imageTable}] img WITH (NOLOCK)
           WHERE LTRIM(RTRIM(img.CategoryID)) = LTRIM(RTRIM(p.CategoryID))
         ) imgs
         WHERE LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID))
         ORDER BY p.Id DESC;`
      );
    return res.recordset?.[0] || null;
  }

  const res = await pool
    .request()
    .input('CategoryID', sql.VarChar(100), categoryId)
    .query(
      `SELECT TOP 1 ${APPAREL_COLUMNS},
              ISNULL(imgs.hasImg1, 0) AS hasImg1,
              ISNULL(imgs.hasImg2, 0) AS hasImg2,
              ISNULL(imgs.hasImg3, 0) AS hasImg3,
              ISNULL(imgs.hasImg4, 0) AS hasImg4,
              ISNULL(imgs.hasImg5, 0) AS hasImg5
       FROM dbo.[${segmentCfg.productTable}] p WITH (NOLOCK)
       OUTER APPLY (
         SELECT
           MAX(CASE WHEN DATALENGTH(img.img1) > 0 THEN 1 ELSE 0 END) AS hasImg1,
           MAX(CASE WHEN DATALENGTH(img.img2) > 0 THEN 1 ELSE 0 END) AS hasImg2,
           MAX(CASE WHEN DATALENGTH(img.img3) > 0 THEN 1 ELSE 0 END) AS hasImg3,
           MAX(CASE WHEN DATALENGTH(img.img4) > 0 THEN 1 ELSE 0 END) AS hasImg4,
           MAX(CASE WHEN DATALENGTH(img.img5) > 0 THEN 1 ELSE 0 END) AS hasImg5
         FROM dbo.[${segmentCfg.imageTable}] img WITH (NOLOCK)
         WHERE LTRIM(RTRIM(img.CategoryID)) = LTRIM(RTRIM(p.CategoryID))
       ) imgs
       WHERE LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID));`
    );
  return res.recordset?.[0] || null;
}

async function setAdminProductActive(segmentCfg, categoryId, isActive) {
  const pool = await ensureConnected(segmentCfg.database);
  const res = await pool
    .request()
    .input('CategoryID', sql.VarChar(100), categoryId)
    .input('IsActive', sql.VarChar(20), isActive)
    .query(
      `UPDATE dbo.[${segmentCfg.productTable}]
       SET IsActive = @IsActive
       WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
         AND UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
    );
  return Number(res.rowsAffected?.[0] || 0);
}

async function getAllProductApprovalsRaw() {
  const pool = await ensureConnected('main');
  try {
    const res = await pool.request().query(
      `SELECT ProductApprovalID, CategoryID, ProductSegment, SellerEmail,
              ApprovalStatus, SubmissionType, RejectionReason,
              SubmittedDate, ReviewedBy, ReviewedDate
       FROM dbo.ProductApprovals WITH (NOLOCK)
       ORDER BY SubmittedDate DESC, ProductApprovalID DESC;`
    );
    return { tableSupported: true, rows: res.recordset || [] };
  } catch (err) {
    if (err?.number === 208) {
      return { tableSupported: false, rows: [] };
    }
    throw err;
  }
}

async function getProductApprovalByCategoryId(categoryId) {
  const pool = await ensureConnected('main');
  const cleanId = String(categoryId || '').trim().slice(0, 100);
  if (!cleanId) return { tableSupported: true, record: null };
  try {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(100), cleanId)
      .query(
        `SELECT TOP 1
           ProductApprovalID, CategoryID, ProductSegment, SellerEmail,
           ApprovalStatus, SubmissionType, RejectionReason,
           SubmittedDate, ReviewedBy, ReviewedDate
         FROM dbo.ProductApprovals WITH (NOLOCK)
         WHERE UPPER(LTRIM(RTRIM(CategoryID))) = UPPER(LTRIM(RTRIM(@CategoryID)));`
      );
    return { tableSupported: true, record: res.recordset?.[0] || null };
  } catch (err) {
    if (err?.number === 208) {
      return { tableSupported: false, record: null };
    }
    throw err;
  }
}

async function updateProductApprovalDecision(
  categoryId,
  { segment, sellerEmail = '', approvalStatus, rejectionReason = null, reviewedBy = 'admin' }
) {
  const pool = await ensureConnected('main');
  const cleanId = String(categoryId || '').trim().slice(0, 100);
  const cleanSeg = String(segment || '').trim().toLowerCase().slice(0, 20);
  const cleanEmail = String(sellerEmail || '').trim().slice(0, 100);
  const cleanReviewer = String(reviewedBy || 'admin').trim().slice(0, 100) || 'admin';
  const nextReason =
    approvalStatus === 'Approved' || approvalStatus === 'Pending'
      ? null
      : rejectionReason
        ? String(rejectionReason).trim().slice(0, 500)
        : null;
  const setReviewStamp = approvalStatus !== 'Pending';

  try {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(100), cleanId)
      .input('ProductSegment', sql.VarChar(20), cleanSeg)
      .input('SellerEmail', sql.VarChar(100), cleanEmail)
      .input('ApprovalStatus', sql.VarChar(20), approvalStatus)
      .input('RejectionReason', sql.NVarChar(500), nextReason)
      .input('ReviewedBy', sql.VarChar(100), setReviewStamp ? cleanReviewer : null)
      .input('SetReviewStamp', sql.Bit, setReviewStamp ? 1 : 0)
      .query(
        `IF EXISTS (
           SELECT 1 FROM dbo.ProductApprovals WITH (UPDLOCK, HOLDLOCK)
           WHERE UPPER(LTRIM(RTRIM(CategoryID))) = UPPER(LTRIM(RTRIM(@CategoryID)))
         )
         BEGIN
           UPDATE dbo.ProductApprovals
           SET ApprovalStatus = @ApprovalStatus,
               RejectionReason = @RejectionReason,
               ReviewedBy = CASE WHEN @SetReviewStamp = 1 THEN @ReviewedBy ELSE NULL END,
               ReviewedDate = CASE WHEN @SetReviewStamp = 1 THEN SYSUTCDATETIME() ELSE NULL END
           WHERE UPPER(LTRIM(RTRIM(CategoryID))) = UPPER(LTRIM(RTRIM(@CategoryID)));
         END
         ELSE
         BEGIN
           INSERT INTO dbo.ProductApprovals (
             CategoryID, ProductSegment, SellerEmail,
             ApprovalStatus, SubmissionType, RejectionReason,
             SubmittedDate, ReviewedBy, ReviewedDate
           )
           VALUES (
             @CategoryID, @ProductSegment, @SellerEmail,
             @ApprovalStatus, 'AdminModerated', @RejectionReason,
             SYSUTCDATETIME(),
             CASE WHEN @SetReviewStamp = 1 THEN @ReviewedBy ELSE NULL END,
             CASE WHEN @SetReviewStamp = 1 THEN SYSUTCDATETIME() ELSE NULL END
           );
         END

         SELECT TOP 1
           ProductApprovalID, CategoryID, ProductSegment, SellerEmail,
           ApprovalStatus, SubmissionType, RejectionReason,
           SubmittedDate, ReviewedBy, ReviewedDate
         FROM dbo.ProductApprovals WITH (NOLOCK)
         WHERE UPPER(LTRIM(RTRIM(CategoryID))) = UPPER(LTRIM(RTRIM(@CategoryID)));`
      );
    return {
      updated: true,
      record: res.recordset?.[0] || null,
    };
  } catch (err) {
    if (err?.number === 208) {
      throw new NotImplementedFeatureError(
        'Product Approval Moderation',
        'dbo.ProductApprovals table does not exist in __________01Philowins yet.'
      );
    }
    throw err;
  }
}

async function getRatingSummariesForIds(categoryIds) {
  if (!categoryIds.length) return new Map();
  const pool = await ensureConnected('main');
  const req = pool.request();
  const inParams = [];
  categoryIds.slice(0, 100).forEach((id, idx) => {
    const p = `pid${idx}`;
    inParams.push(`@${p}`);
    req.input(p, sql.VarChar(50), String(id));
  });
  const res = await req.query(
    `SELECT ProductId, COUNT(1) AS ReviewCount, AVG(CAST(RatingValue AS FLOAT)) AS AvgRating
     FROM dbo.ProductRatings WITH (NOLOCK)
     WHERE ProductId IN (${inParams.join(', ')})
     GROUP BY ProductId;`
  );
  const map = new Map();
  for (const row of res.recordset || []) {
    map.set(String(row.ProductId).trim(), {
      reviewCount: Number(row.ReviewCount || 0),
      avgRating: Number(Number(row.AvgRating || 0).toFixed(1)),
    });
  }
  return map;
}

async function listProductRatingsPaged({ productId = '', minRating = null, search = '', pageIndex = 1, pageSize = 20 }) {
  const pool = await ensureConnected('main');
  const offset = (pageIndex - 1) * pageSize;
  const searchPattern = search && String(search).trim() ? `%${String(search).trim()}%` : null;
  const pid = productId ? String(productId).trim() : null;

  const whereSql = `
    WHERE (@ProductId IS NULL OR LTRIM(RTRIM(ProductId)) = @ProductId)
      AND (@MinRating IS NULL OR RatingValue >= @MinRating)
      AND (@SearchPattern IS NULL OR (
        ISNULL(ProductId, '') LIKE @SearchPattern OR
        ISNULL(ReviewMessage, '') LIKE @SearchPattern OR
        ISNULL(ReviewCustomerEmailid, '') LIKE @SearchPattern
      ))
  `;

  const res = await pool
    .request()
    .input('ProductId', sql.VarChar(50), pid)
    .input('MinRating', sql.Int, minRating ?? null)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT Id, ProductId, RatingValue, CreatedDate, ReviewMessage, ReviewCustomerEmailid, ReviewerCount,
              COUNT_BIG(1) OVER() AS TotalRecords
       FROM dbo.ProductRatings WITH (NOLOCK)
       ${whereSql}
       ORDER BY Id DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );

  const rows = res.recordset || [];
  let totalRecords = Number(rows[0]?.TotalRecords || 0);
  if (rows.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('ProductId', sql.VarChar(50), pid)
      .input('MinRating', sql.Int, minRating ?? null)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .query(`SELECT COUNT_BIG(1) AS TotalRecords FROM dbo.ProductRatings WITH (NOLOCK) ${whereSql};`);
    totalRecords = Number(cntRes.recordset?.[0]?.TotalRecords || 0);
  }
  return { rows, totalRecords };
}

async function getCategoriesOverviewRaw() {
  const [mainPool, elecPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('electronics'),
  ]);

  const [mainRes, elecCatRes] = await Promise.all([
    mainPool.request().query(
      `SELECT 'womens' AS Seg, id, ProductListandName AS Name, Productid AS Code FROM dbo.ProductListforwomens WITH (NOLOCK)
       UNION ALL
       SELECT 'mens' AS Seg, id, ProductListandName AS Name, Productid AS Code FROM dbo.ProductListforMale WITH (NOLOCK)
       UNION ALL
       SELECT 'girls' AS Seg, id, ProductListandName AS Name, Productid AS Code FROM dbo.ProductListforFemaleKids WITH (NOLOCK)
       UNION ALL
       SELECT 'boys' AS Seg, id, ProductListandName AS Name, Productid AS Code FROM dbo.ProductListforMaleKids WITH (NOLOCK);

       ;WITH AllSkus AS (
         SELECT 'womens' AS Seg, CategoryName, ProductName, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforWoMens WITH (NOLOCK)
         UNION ALL
         SELECT 'mens' AS Seg, CategoryName, ProductName, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforMens WITH (NOLOCK)
         UNION ALL
         SELECT 'girls' AS Seg, CategoryName, ProductName, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK)
         UNION ALL
         SELECT 'boys' AS Seg, CategoryName, ProductName, IsActive, ${APPAREL_STOCK_EXPR} AS Stock FROM dbo.InsertProductListforMalesKids WITH (NOLOCK)
       )
       SELECT Seg, LTRIM(RTRIM(ISNULL(CategoryName, ''))) AS CategoryName,
              LTRIM(RTRIM(ISNULL(ProductName, ''))) AS ProductName,
              COUNT(1) AS TotalSkus,
              SUM(CASE WHEN IsActive = 'Yes' THEN 1 ELSE 0 END) AS ActiveSkus,
              SUM(CASE WHEN ISNULL(IsActive, '') NOT IN ('Yes', 'DELETED') THEN 1 ELSE 0 END) AS InactiveSkus,
              SUM(CASE WHEN Stock <= 0 THEN 1 ELSE 0 END) AS OutOfStockSkus,
              SUM(Stock) AS TotalStock
       FROM AllSkus
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED'
       GROUP BY Seg, LTRIM(RTRIM(ISNULL(CategoryName, ''))), LTRIM(RTRIM(ISNULL(ProductName, '')));

       SELECT 'Color' AS Name, COUNT(1) AS Total FROM dbo.Color WITH (NOLOCK)
       UNION ALL SELECT 'Materials', COUNT(1) FROM dbo.Materials WITH (NOLOCK)
       UNION ALL SELECT 'FitType', COUNT(1) FROM dbo.FitType WITH (NOLOCK)
       UNION ALL SELECT 'Length', COUNT(1) FROM dbo.Length WITH (NOLOCK)
       UNION ALL SELECT 'Neckstyle', COUNT(1) FROM dbo.Neckstyle WITH (NOLOCK)
       UNION ALL SELECT 'Pattern', COUNT(1) FROM dbo.Pattern WITH (NOLOCK)
       UNION ALL SELECT 'SleeveType', COUNT(1) FROM dbo.SleeveType WITH (NOLOCK)
       UNION ALL SELECT 'Style', COUNT(1) FROM dbo.Style WITH (NOLOCK)
       UNION ALL SELECT 'Closuretype', COUNT(1) FROM dbo.Closuretype WITH (NOLOCK)
       UNION ALL SELECT 'SearchKeywords', COUNT(1) FROM dbo.SearchKeywords WITH (NOLOCK)
       UNION ALL SELECT 'SearchSynonyms', COUNT(1) FROM dbo.SearchSynonyms WITH (NOLOCK);`
    ),
    elecPool.request().query(
      `SELECT 'electronics' AS Seg,
              LTRIM(RTRIM(ISNULL(CategotyType, ''))) AS CategoryName,
              LTRIM(RTRIM(ISNULL(ProductList, ''))) AS ProductName,
              LTRIM(RTRIM(ISNULL(ProductType, ''))) AS ProductType,
              COUNT(1) AS TotalSkus,
              SUM(CASE WHEN IsActive = 'Yes' THEN 1 ELSE 0 END) AS ActiveSkus,
              SUM(CASE WHEN ISNULL(IsActive, '') NOT IN ('Yes', 'DELETED') THEN 1 ELSE 0 END) AS InactiveSkus,
              SUM(CASE WHEN ISNULL(TRY_CONVERT(INT, TotalStock), 0) <= 0 THEN 1 ELSE 0 END) AS OutOfStockSkus,
              SUM(ISNULL(TRY_CONVERT(INT, TotalStock), 0)) AS TotalStock
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED'
       GROUP BY LTRIM(RTRIM(ISNULL(CategotyType, ''))),
                LTRIM(RTRIM(ISNULL(ProductList, ''))),
                LTRIM(RTRIM(ISNULL(ProductType, '')));`
    ),
  ]);

  return {
    taxonomyRows: mainRes.recordsets?.[0] || [],
    apparelGroups: mainRes.recordsets?.[1] || [],
    electronicsGroups: elecCatRes.recordset || [],
    attributeCounts: mainRes.recordsets?.[2] || [],
  };
}

async function listGlobalOrdersPaged({
  status = 'all',
  paymentMode = '',
  sellerEmail = '',
  fromDate = null,
  toDate = null,
  search = '',
  sortBy = 'newest',
  pageIndex = 1,
  pageSize = 20,
}) {
  const pool = await ensureConnected('cart');
  const offset = (pageIndex - 1) * pageSize;
  const normStatus = String(status || 'all').toLowerCase();
  const modeVal = paymentMode && paymentMode.toLowerCase() !== 'all' ? paymentMode.trim() : null;
  const sellerVal = sellerEmail ? sellerEmail.trim().toLowerCase() : null;
  const seller25Val = sellerVal ? sellerVal.slice(0, 25) : null;
  const searchPattern = search && search.trim() ? `%${search.trim()}%` : null;
  const normSort = String(sortBy || 'newest').toLowerCase();

  const havingClause = `
    HAVING
      (@StatusFilter = 'all'
        OR (@StatusFilter = 'paid' AND MAX(CASE WHEN PaymentStatus = 'PAID' THEN 1 ELSE 0 END) = 1)
        OR (@StatusFilter = 'pending' AND MAX(CASE WHEN PaymentStatus = 'Pending' THEN 1 ELSE 0 END) = 1 AND MAX(CASE WHEN PaymentStatus = 'PAID' THEN 1 ELSE 0 END) = 0)
        OR (@StatusFilter = 'active' AND MAX(CASE WHEN PaymentStatus = 'ACTIVE' THEN 1 ELSE 0 END) = 1)
        OR (@StatusFilter = 'packed' AND MAX(CASE WHEN PaymentStatus = 'PAID' THEN 1 ELSE 0 END) = 1 AND SUM(CASE WHEN ISNULL(PackingStatus, '') <> 'Packed' THEN 1 ELSE 0 END) = 0)
        OR (@StatusFilter = 'not_packed' AND MAX(CASE WHEN PaymentStatus = 'PAID' THEN 1 ELSE 0 END) = 1 AND SUM(CASE WHEN ISNULL(PackingStatus, '') <> 'Packed' THEN 1 ELSE 0 END) > 0)
        OR (@StatusFilter = 'multi_seller' AND COUNT(DISTINCT CASE WHEN LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, ''))) = '' THEN '__unassigned__' ELSE LOWER(LTRIM(RTRIM(ProductOwnerEmailId))) END) > 1))
      AND (@PaymentMode IS NULL OR MAX(ISNULL(PaymentMode, '')) = @PaymentMode)
      AND (@SellerEmail IS NULL OR SUM(CASE
        WHEN LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) = @SellerEmail
          OR (@SellerEmail25 IS NOT NULL AND LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) = @SellerEmail25)
        THEN 1 ELSE 0 END) > 0)
      AND (@SearchPattern IS NULL OR (
        OrderId LIKE @SearchPattern
        OR ISNULL(MAX(CustomerName), '') LIKE @SearchPattern
        OR ISNULL(MAX(CustomerEmail), '') LIKE @SearchPattern
        OR ISNULL(MAX(CustomerPhone), '') LIKE @SearchPattern
        OR ISNULL(MAX(DeliveryCustomerName), '') LIKE @SearchPattern
        OR ISNULL(MAX(DeliveryCustomerCity), '') LIKE @SearchPattern
        OR SUM(CASE
          WHEN ISNULL(ProductTitle, '') LIKE @SearchPattern
            OR ISNULL(ProductId, '') LIKE @SearchPattern
            OR ISNULL(ProductOwnerEmailId, '') LIKE @SearchPattern
          THEN 1 ELSE 0 END) > 0
      ))
  `;

  const hdrRes = await pool
    .request()
    .input('StatusFilter', sql.VarChar(20), normStatus)
    .input('PaymentMode', sql.VarChar(50), modeVal)
    .input('SellerEmail', sql.VarChar(50), sellerVal)
    .input('SellerEmail25', sql.VarChar(25), seller25Val)
    .input('FromDate', sql.VarChar(10), fromDate || null)
    .input('ToDate', sql.VarChar(10), toDate || null)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('SortBy', sql.VarChar(20), normSort)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `WITH Grouped AS (
         SELECT
           OrderId,
           MAX(CreatedOn) AS CreatedOn,
           MAX(CASE WHEN PaymentStatus = 'PAID' THEN 3 WHEN PaymentStatus = 'ACTIVE' THEN 2 ELSE 1 END) AS StatusRank,
           MAX(PaymentStatus) AS PaymentStatus,
           MAX(PaymentMode) AS PaymentMode,
           MAX(Message) AS Message,
           MAX(NULLIF(LTRIM(RTRIM(CustomerName)), '')) AS CustomerName,
           MAX(NULLIF(LTRIM(RTRIM(CustomerEmail)), '')) AS CustomerEmail,
           MAX(NULLIF(LTRIM(RTRIM(CustomerPhone)), '')) AS CustomerPhone,
           MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerName)), '')) AS DeliveryCustomerName,
           MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerHouseNo)), '')) AS DeliveryCustomerHouseNo,
           MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerCity)), '')) AS DeliveryCustomerCity,
           MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerDistrictname)), '')) AS DeliveryCustomerDistrictname,
           MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerdeliveryState)), '')) AS DeliveryCustomerState,
           MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerpincode)), '')) AS DeliveryCustomerPincode,
           SUM(ISNULL(Amount, 0)) AS ItemsSubtotal,
           MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0)) AS DeliveryCharges,
           COALESCE(
             NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0),
             SUM(ISNULL(Amount, 0)) + MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0))
           ) AS OrderTotal,
           COUNT(1) AS LineCount,
           SUM(ISNULL(TRY_CONVERT(INT, ProductQuantity), 1)) AS TotalQty,
           COUNT(DISTINCT CASE WHEN LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, ''))) = '' THEN '__unassigned__' ELSE LOWER(LTRIM(RTRIM(ProductOwnerEmailId))) END) AS SellerCount,
           SUM(CASE WHEN PackingStatus = 'Packed' THEN 1 ELSE 0 END) AS PackedLines,
           SUM(CASE WHEN ISNULL(PackingStatus, '') <> 'Packed' THEN 1 ELSE 0 END) AS NotPackedLines
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         WHERE (@FromDate IS NULL OR CreatedOn >= CONVERT(DATETIME2, @FromDate, 23))
           AND (@ToDate IS NULL OR CreatedOn < DATEADD(DAY, 1, CONVERT(DATETIME2, @ToDate, 23)))
         GROUP BY OrderId
         ${havingClause}
       )
       SELECT *, COUNT_BIG(1) OVER() AS TotalRecords
       FROM Grouped
       ORDER BY
         CASE WHEN @SortBy = 'amount_desc' THEN OrderTotal END DESC,
         CASE WHEN @SortBy = 'amount_asc' THEN OrderTotal END ASC,
         CASE WHEN @SortBy = 'oldest' THEN CreatedOn END ASC,
         CreatedOn DESC, OrderId DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );

  const headers = hdrRes.recordset || [];
  let totalRecords = Number(headers[0]?.TotalRecords || 0);
  if (headers.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('StatusFilter', sql.VarChar(20), normStatus)
      .input('PaymentMode', sql.VarChar(50), modeVal)
      .input('SellerEmail', sql.VarChar(50), sellerVal)
      .input('SellerEmail25', sql.VarChar(25), seller25Val)
      .input('FromDate', sql.VarChar(10), fromDate || null)
      .input('ToDate', sql.VarChar(10), toDate || null)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .query(
        `SELECT COUNT_BIG(1) AS TotalRecords FROM (
           SELECT OrderId
           FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
           WHERE (@FromDate IS NULL OR CreatedOn >= CONVERT(DATETIME2, @FromDate, 23))
             AND (@ToDate IS NULL OR CreatedOn < DATEADD(DAY, 1, CONVERT(DATETIME2, @ToDate, 23)))
           GROUP BY OrderId
           ${havingClause}
         ) X;`
      );
    totalRecords = Number(cntRes.recordset?.[0]?.TotalRecords || 0);
  }

  let lines = [];
  if (headers.length > 0) {
    const orderIds = headers.map((h) => h.OrderId);
    const lineReq = pool.request();
    const inClause = bindOrderInClause(lineReq, orderIds);
    const linesRes = await lineReq.query(
      `SELECT Id, CreatedOn, OrderId, ProductTitle, ProductId, ProductSize, ProductColor,
              ProductQuantity, Amount, PaymentMode, PaymentStatus, TotalDeliveryCharges,
              TotalAmount, ProductOwnerEmailId, PackingStatus, PackingDate,
              OrderVerification, OrderSendDate
       FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
       WHERE OrderId IN (${inClause})
       ORDER BY Id ASC;`
    );
    lines = linesRes.recordset || [];
  }

  return { headers, lines, totalRecords };
}

async function getAdminOrderDetailById(orderId) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('OrderId', sql.NVarChar(50), orderId)
    .query(
      `SELECT Id, CreatedOn, OrderId, ProductTitle, ProductId, ProductSize, ProductColor,
              ProductQuantity, ProductedIDGrouping, ProductTotalQuantity, CustomerName,
              CustomerEmail, CustomerPhone, Amount, PaymentMode, PaymentStatus, Message,
              TotalDeliveryCharges, TotalAmount, ProductOwnerEmailId,
              DeliveryCustomerName, DeliveryCustomerHouseNo, DeliveryCustomerCity,
              DeliveryCustomerDistrictname, DeliveryCustomerdeliveryState,
              DeliveryCustomerdeliveryCountry, DeliveryCustomerpincode,
              PackingStatus, PackingDate, OrderVerification, OrderSendDate
       FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
       WHERE LTRIM(RTRIM(OrderId)) = LTRIM(RTRIM(@OrderId))
       ORDER BY Id ASC;`
    );
  return res.recordset || [];
}

async function getCustomersOverviewData() {
  const [mainPool, cartPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('cart'),
  ]);

  const [custRes, addrRes, orderAggRes] = await Promise.all([
    mainPool.request().query(
      `SELECT id, Acc_CreateDate, Emailid, Mobile, IsActive, OTPverified
       FROM dbo.AccountforCustomer WITH (NOLOCK)
       ORDER BY id DESC;`
    ),
    cartPool.request().query(
      `SELECT id, MobileNo, UserEmailid, Name, HouseNo, Street, VillageandTwonship,
              City, District, State, Country, Pincode, DefaultAddress, Date
       FROM dbo.CustomersDeliveryAddress WITH (NOLOCK)
       ORDER BY id DESC;`
    ),
    cartPool.request().query(
      `WITH PerOrder AS (
         SELECT
           LTRIM(RTRIM(ISNULL(CustomerPhone, ''))) AS Phone,
           OrderId,
           MAX(CreatedOn) AS CreatedOn,
           MAX(CASE WHEN PaymentStatus = 'PAID' THEN 3 WHEN PaymentStatus = 'ACTIVE' THEN 2 ELSE 1 END) AS StatusRank,
           COALESCE(
             NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0),
             SUM(ISNULL(Amount, 0)) + MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0))
           ) AS OrderTotal
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         GROUP BY LTRIM(RTRIM(ISNULL(CustomerPhone, ''))), OrderId
       )
       SELECT Phone,
              COUNT(1) AS TotalOrders,
              SUM(CASE WHEN StatusRank = 3 THEN 1 ELSE 0 END) AS PaidOrders,
              SUM(CASE WHEN StatusRank = 2 THEN 1 ELSE 0 END) AS LegacyActiveOrders,
              SUM(CASE WHEN StatusRank = 1 THEN 1 ELSE 0 END) AS PendingOrders,
              SUM(CASE WHEN StatusRank = 3 THEN OrderTotal ELSE 0 END) AS PaidSpend,
              SUM(CASE WHEN StatusRank IN (2, 3) THEN OrderTotal ELSE 0 END) AS CompletedSpend,
              MAX(CreatedOn) AS LastOrderDate
       FROM PerOrder
       GROUP BY Phone;`
    ),
  ]);

  return {
    customers: custRes.recordset || [],
    addresses: addrRes.recordset || [],
    orderAggs: orderAggRes.recordset || [],
  };
}

async function getCustomerDetailByMobile(mobile) {
  const [mainPool, cartPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('cart'),
  ]);

  const [acctRes, addrRes, ordersRes] = await Promise.all([
    mainPool
      .request()
      .input('Mobile', sql.VarChar(50), mobile)
      .query(
        `SELECT TOP 1 id, Acc_CreateDate, Emailid, Mobile, IsActive, OTPverified
         FROM dbo.AccountforCustomer WITH (NOLOCK)
         WHERE LTRIM(RTRIM(Mobile)) = LTRIM(RTRIM(@Mobile))
         ORDER BY id DESC;`
      ),
    cartPool
      .request()
      .input('Mobile', sql.VarChar(15), mobile.slice(0, 15))
      .query(
        `SELECT id, Date, UserEmailid, MobileNo, HouseNo, Street, VillageandTwonship,
                City, District, State, Country, Name, Phone1, Phone2, Pincode, DefaultAddress
         FROM dbo.CustomersDeliveryAddress WITH (NOLOCK)
         WHERE LTRIM(RTRIM(MobileNo)) = LTRIM(RTRIM(@Mobile))
         ORDER BY id DESC;`
      ),
    cartPool
      .request()
      .input('Mobile', sql.NVarChar(20), mobile.slice(0, 20))
      .query(
        `SELECT Id, CreatedOn, OrderId, ProductTitle, ProductId, ProductSize, ProductColor,
                ProductQuantity, Amount, PaymentMode, PaymentStatus, Message,
                TotalDeliveryCharges, TotalAmount, ProductOwnerEmailId,
                PackingStatus, PackingDate, DeliveryCustomerName, DeliveryCustomerCity
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         WHERE LTRIM(RTRIM(ISNULL(CustomerPhone, ''))) = LTRIM(RTRIM(@Mobile))
         ORDER BY CreatedOn DESC, Id DESC;`
      ),
  ]);

  return {
    account: acctRes.recordset?.[0] || null,
    addresses: addrRes.recordset || [],
    orderLines: ordersRes.recordset || [],
  };
}

async function listPaymentsPaged({
  paymentStatus = 'all',
  paymentMode = '',
  sellerEmail = '',
  fromDate = null,
  toDate = null,
  search = '',
  pageIndex = 1,
  pageSize = 20,
}) {
  const pool = await ensureConnected('cart');
  const offset = (pageIndex - 1) * pageSize;
  const modeVal = paymentMode && paymentMode.toLowerCase() !== 'all' ? paymentMode.trim() : null;
  const sellerVal = sellerEmail ? sellerEmail.trim().toLowerCase() : null;
  const seller25Val = sellerVal ? sellerVal.slice(0, 25) : null;
  const searchPattern = search && search.trim() ? `%${search.trim()}%` : null;

  const whereSql = `
    WHERE (@Status = 'all' OR PaymentStatus = @Status)
      AND (@PaymentMode IS NULL OR ISNULL(PaymentMode, '') = @PaymentMode)
      AND (@SellerEmail IS NULL OR LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) IN (@SellerEmail, @SellerEmail25))
      AND (@FromDate IS NULL OR CreatedOn >= CONVERT(DATETIME2, @FromDate, 23))
      AND (@ToDate IS NULL OR CreatedOn < DATEADD(DAY, 1, CONVERT(DATETIME2, @ToDate, 23)))
      AND (@SearchPattern IS NULL OR (
        OrderId LIKE @SearchPattern OR
        ISNULL(ProductId, '') LIKE @SearchPattern OR
        ISNULL(ProductTitle, '') LIKE @SearchPattern OR
        ISNULL(CustomerName, '') LIKE @SearchPattern OR
        ISNULL(CustomerEmail, '') LIKE @SearchPattern OR
        ISNULL(CustomerPhone, '') LIKE @SearchPattern OR
        ISNULL(ProductOwnerEmailId, '') LIKE @SearchPattern OR
        ISNULL(Message, '') LIKE @SearchPattern
      ))
  `;

  const [listRes, summaryRes] = await Promise.all([
    pool
      .request()
      .input('Status', sql.VarChar(30), paymentStatus)
      .input('PaymentMode', sql.VarChar(50), modeVal)
      .input('SellerEmail', sql.VarChar(50), sellerVal)
      .input('SellerEmail25', sql.VarChar(25), seller25Val)
      .input('FromDate', sql.VarChar(10), fromDate || null)
      .input('ToDate', sql.VarChar(10), toDate || null)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('Offset', sql.Int, offset)
      .input('PageSize', sql.Int, pageSize)
      .query(
        `WITH OrderTxn AS (
           SELECT
             OrderId,
             MAX(CreatedOn) AS CreatedOn,
             MAX(PaymentStatus) AS PaymentStatus,
             MAX(PaymentMode) AS PaymentMode,
             MAX(Message) AS Message,
             MAX(NULLIF(LTRIM(RTRIM(CustomerName)), '')) AS CustomerName,
             MAX(NULLIF(LTRIM(RTRIM(CustomerEmail)), '')) AS CustomerEmail,
             MAX(NULLIF(LTRIM(RTRIM(CustomerPhone)), '')) AS CustomerPhone,
             MAX(NULLIF(LTRIM(RTRIM(DeliveryCustomerName)), '')) AS DeliveryCustomerName,
             SUM(ISNULL(Amount, 0)) AS ItemsSubtotal,
             MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0)) AS DeliveryCharges,
             COALESCE(
               NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0),
               SUM(ISNULL(Amount, 0)) + MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0))
             ) AS OrderTotal,
             COUNT(1) AS LineCount
           FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
           ${whereSql}
           GROUP BY OrderId
         )
         SELECT *, COUNT_BIG(1) OVER() AS TotalRecords
         FROM OrderTxn
         ORDER BY CreatedOn DESC, OrderId DESC
         OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
      ),
    pool
      .request()
      .input('SellerEmail', sql.VarChar(50), sellerVal)
      .input('SellerEmail25', sql.VarChar(25), seller25Val)
      .input('FromDate', sql.VarChar(10), fromDate || null)
      .input('ToDate', sql.VarChar(10), toDate || null)
      .query(
        `WITH OrderAll AS (
           SELECT
             OrderId,
             MAX(PaymentStatus) AS PaymentStatus,
             COALESCE(
               NULLIF(MAX(TRY_CONVERT(DECIMAL(18, 2), TotalAmount)), 0),
               SUM(ISNULL(Amount, 0)) + MAX(ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalDeliveryCharges), 0))
             ) AS OrderTotal
           FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
           WHERE (@FromDate IS NULL OR CreatedOn >= CONVERT(DATETIME2, @FromDate, 23))
             AND (@ToDate IS NULL OR CreatedOn < DATEADD(DAY, 1, CONVERT(DATETIME2, @ToDate, 23)))
             AND (@SellerEmail IS NULL OR LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) IN (@SellerEmail, @SellerEmail25))
           GROUP BY OrderId
         )
         SELECT
           COUNT(1) AS TotalTransactions,
           SUM(CASE WHEN PaymentStatus = 'PAID' THEN 1 ELSE 0 END) AS PaidCount,
           SUM(CASE WHEN PaymentStatus = 'PAID' THEN OrderTotal ELSE 0 END) AS PaidAmount,
           SUM(CASE WHEN PaymentStatus = 'ACTIVE' THEN 1 ELSE 0 END) AS LegacyActiveCount,
           SUM(CASE WHEN PaymentStatus = 'ACTIVE' THEN OrderTotal ELSE 0 END) AS LegacyActiveAmount,
           SUM(CASE WHEN PaymentStatus = 'Pending' THEN 1 ELSE 0 END) AS PendingCount,
           SUM(CASE WHEN PaymentStatus = 'Pending' THEN OrderTotal ELSE 0 END) AS PendingAmount
         FROM OrderAll;`
      ),
  ]);

  const rows = listRes.recordset || [];
  let totalRecords = Number(rows[0]?.TotalRecords || 0);
  if (rows.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('Status', sql.VarChar(30), paymentStatus)
      .input('PaymentMode', sql.VarChar(50), modeVal)
      .input('SellerEmail', sql.VarChar(50), sellerVal)
      .input('SellerEmail25', sql.VarChar(25), seller25Val)
      .input('FromDate', sql.VarChar(10), fromDate || null)
      .input('ToDate', sql.VarChar(10), toDate || null)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .query(
        `SELECT COUNT_BIG(DISTINCT OrderId) AS TotalRecords
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         ${whereSql};`
      );
    totalRecords = Number(cntRes.recordset?.[0]?.TotalRecords || 0);
  }

  let linesByOrder = [];
  if (rows.length > 0) {
    const lineReq = pool.request();
    const inClause = bindOrderInClause(lineReq, rows.map((r) => r.OrderId));
    const linesRes = await lineReq.query(
      `SELECT OrderId, ProductOwnerEmailId, ProductId, ProductTitle, Amount
       FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
       WHERE OrderId IN (${inClause});`
    );
    linesByOrder = linesRes.recordset || [];
  }

  return {
    rows,
    linesByOrder,
    totalRecords,
    summary: summaryRes.recordset?.[0] || {},
  };
}

async function getEarningsBreakdownRaw({ fromDate = null, toDate = null, sellerEmail = null } = {}) {
  const pool = await ensureConnected('cart');
  const seller25 = sellerEmail ? sellerEmail.slice(0, 25) : null;
  const [monthlyRes, modeRes] = await Promise.all([
    pool
      .request()
      .input('FromDate', sql.VarChar(10), fromDate)
      .input('ToDate', sql.VarChar(10), toDate)
      .input('SellerEmail', sql.VarChar(50), sellerEmail)
      .input('SellerEmail25', sql.VarChar(25), seller25)
      .query(
        `SELECT
           CONVERT(varchar(7), CreatedOn, 23) AS MonthKey,
           LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) AS OwnerKey,
           COUNT(DISTINCT OrderId) AS OrdersCount,
           SUM(ISNULL(TRY_CONVERT(INT, ProductQuantity), 1)) AS Units,
           SUM(CASE WHEN PaymentStatus = 'PAID' THEN ISNULL(Amount, 0) ELSE 0 END) AS PaidGrossSales,
           SUM(CASE WHEN PaymentStatus = 'ACTIVE' THEN ISNULL(Amount, 0) ELSE 0 END) AS LegacyActiveSales,
           SUM(CASE WHEN PaymentStatus = 'Pending' THEN ISNULL(Amount, 0) ELSE 0 END) AS PendingSales
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         WHERE (@FromDate IS NULL OR CreatedOn >= CONVERT(DATETIME2, @FromDate, 23))
           AND (@ToDate IS NULL OR CreatedOn < DATEADD(DAY, 1, CONVERT(DATETIME2, @ToDate, 23)))
           AND (@SellerEmail IS NULL OR LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) IN (LOWER(@SellerEmail), LOWER(@SellerEmail25)))
         GROUP BY CONVERT(varchar(7), CreatedOn, 23), LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, ''))))
         ORDER BY MonthKey DESC, PaidGrossSales DESC;`
      ),
    pool
      .request()
      .input('FromDate', sql.VarChar(10), fromDate)
      .input('ToDate', sql.VarChar(10), toDate)
      .input('SellerEmail', sql.VarChar(50), sellerEmail)
      .input('SellerEmail25', sql.VarChar(25), seller25)
      .query(
        `SELECT
           ISNULL(NULLIF(LTRIM(RTRIM(PaymentMode)), ''), 'UNKNOWN') AS PaymentMode,
           PaymentStatus,
           COUNT(DISTINCT OrderId) AS OrdersCount,
           SUM(ISNULL(Amount, 0)) AS LineAmount
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         WHERE (@FromDate IS NULL OR CreatedOn >= CONVERT(DATETIME2, @FromDate, 23))
           AND (@ToDate IS NULL OR CreatedOn < DATEADD(DAY, 1, CONVERT(DATETIME2, @ToDate, 23)))
           AND (@SellerEmail IS NULL OR LOWER(LTRIM(RTRIM(ISNULL(ProductOwnerEmailId, '')))) IN (LOWER(@SellerEmail), LOWER(@SellerEmail25)))
         GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(PaymentMode)), ''), 'UNKNOWN'), PaymentStatus
         ORDER BY LineAmount DESC;`
      ),
  ]);

  return {
    monthly: monthlyRes.recordset || [],
    byMode: modeRes.recordset || [],
  };
}

async function getDiscountedProductsOverview() {
  const [mainPool, elecPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('electronics'),
  ]);

  const [mainRes, elecRes] = await Promise.all([
    mainPool.request().query(
      `WITH Discounted AS (
         SELECT 'womens' AS Segment, CategoryID, ProductName, BrandName, CategoryName, OwnerEmailId, Price, Discount, FinalPrice, TotalStock FROM dbo.InsertProductListforWoMens WITH (NOLOCK) WHERE IsActive = 'Yes' AND ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) > 0
         UNION ALL
         SELECT 'mens' AS Segment, CategoryID, ProductName, BrandName, CategoryName, OwnerEmailId, Price, Discount, FinalPrice, TotalStock FROM dbo.InsertProductListforMens WITH (NOLOCK) WHERE IsActive = 'Yes' AND ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) > 0
         UNION ALL
         SELECT 'girls' AS Segment, CategoryID, ProductName, BrandName, CategoryName, OwnerEmailId, Price, Discount, FinalPrice, TotalStock FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK) WHERE IsActive = 'Yes' AND ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) > 0
         UNION ALL
         SELECT 'boys' AS Segment, CategoryID, ProductName, BrandName, CategoryName, OwnerEmailId, Price, Discount, FinalPrice, TotalStock FROM dbo.InsertProductListforMalesKids WITH (NOLOCK) WHERE IsActive = 'Yes' AND ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) > 0
       )
       SELECT TOP 30 * FROM Discounted ORDER BY TRY_CONVERT(DECIMAL(18, 2), Discount) DESC, CategoryID DESC;`
    ),
    elecPool.request().query(
      `SELECT TOP 15 'electronics' AS Segment, CategoryID, ProductName, BrandName, CategotyType AS CategoryName, OwnerEmailID AS OwnerEmailId, MRPPrice AS Price, Discount, FinalPrice, TotalStock
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE IsActive = 'Yes' AND ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) > 0
       ORDER BY TRY_CONVERT(DECIMAL(18, 2), Discount) DESC, Id DESC;`
    ),
  ]);

  return [...(mainRes.recordset || []), ...(elecRes.recordset || [])];
}

async function getNotificationsSignalsRaw() {
  const [mainPool, cartPool, elecPool, loggerPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('cart'),
    ensureConnected('electronics'),
    ensureConnected('logger'),
  ]);

  const [mainRes, cartRes, elecRes, loggerRes] = await Promise.all([
    mainPool.request().query(
      `SELECT
         (SELECT COUNT(1) FROM dbo.AccountforSeller WITH (NOLOCK) WHERE ISNULL(ActiveStatus, '') <> 'ACTIVE') AS InactiveSellers,
         (SELECT COUNT(1) FROM dbo.AccountforCustomer WITH (NOLOCK) WHERE ISNULL(IsActive, '') <> 'ACTIVE') AS UnverifiedCustomers;
       SELECT TOP 6 CategoryID, ProductName, OwnerEmailId, ${APPAREL_STOCK_EXPR} AS TotalStock, 'womens' AS Seg FROM dbo.InsertProductListforWoMens WITH (NOLOCK) WHERE ISNULL(IsActive,'') = 'Yes' AND ${APPAREL_STOCK_EXPR} <= 5
       UNION ALL
       SELECT TOP 6 CategoryID, ProductName, OwnerEmailId, ${APPAREL_STOCK_EXPR} AS TotalStock, 'mens' AS Seg FROM dbo.InsertProductListforMens WITH (NOLOCK) WHERE ISNULL(IsActive,'') = 'Yes' AND ${APPAREL_STOCK_EXPR} <= 5
       UNION ALL
       SELECT TOP 6 CategoryID, ProductName, OwnerEmailId, ${APPAREL_STOCK_EXPR} AS TotalStock, 'girls' AS Seg FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK) WHERE ISNULL(IsActive,'') = 'Yes' AND ${APPAREL_STOCK_EXPR} <= 5
       UNION ALL
       SELECT TOP 6 CategoryID, ProductName, OwnerEmailId, ${APPAREL_STOCK_EXPR} AS TotalStock, 'boys' AS Seg FROM dbo.InsertProductListforMalesKids WITH (NOLOCK) WHERE ISNULL(IsActive,'') = 'Yes' AND ${APPAREL_STOCK_EXPR} <= 5;`
    ),
    cartPool.request().query(
      `SELECT TOP 8 OrderId, CreatedOn, PaymentMode, PaymentStatus, PackingStatus, DeliveryCustomerName, CustomerPhone, ProductOwnerEmailId, Amount, TotalAmount
       FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
       WHERE PaymentStatus IN ('PAID', 'Pending')
       ORDER BY CreatedOn DESC, Id DESC;`
    ),
    elecPool.request().query(
      `SELECT TOP 6 CategoryID, ProductName, OwnerEmailID AS OwnerEmailId, ISNULL(TRY_CONVERT(INT, TotalStock), 0) AS TotalStock, 'electronics' AS Seg
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE ISNULL(IsActive, '') = 'Yes' AND ISNULL(TRY_CONVERT(INT, TotalStock), 0) <= 5;`
    ),
    loggerPool.request().query(`SELECT COUNT(1) AS ErrorCount FROM dbo.ELMAH_ErrorLogger WITH (NOLOCK);`),
  ]);

  return {
    accountSignals: mainRes.recordsets?.[0]?.[0] || {},
    lowStockItems: [...(mainRes.recordsets?.[1] || []), ...(elecRes.recordset || [])],
    recentOrders: cartRes.recordset || [],
    errorCount: Number(loggerRes.recordset?.[0]?.ErrorCount || 0),
  };
}

async function listErrorLogsPaged(pageIndex = 1, pageSize = 20) {
  const pool = await ensureConnected('logger');
  const offset = (pageIndex - 1) * pageSize;
  const res = await pool
    .request()
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT ErrorId, Application, Host, Type, Source, Message, Users, StatusCode, TimeUtc, Sequence,
              COUNT_BIG(1) OVER() AS TotalRecords
       FROM dbo.ELMAH_ErrorLogger WITH (NOLOCK)
       ORDER BY Sequence DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );
  const rows = res.recordset || [];
  return {
    rows,
    totalRecords: Number(rows[0]?.TotalRecords || 0),
  };
}

module.exports = {
  getAllSellersRaw,
  getSellerByEmailRaw,
  updateSellerAccountActiveStatus,
  getAllBusinessRegistrationsRaw,
  getAllSellerProfilePhotosMetaRaw,
  getBusinessRegistrationByEmail,
  getSellerProfilePhotoMetaByEmail,
  updateSellerBusinessApproval,
  getProductAggregatesByOwner,
  getOrderAggregatesByOwner,
  getGlobalDashboardData,
  listGlobalProductsPaged,
  getAdminProductDetailRaw,
  setAdminProductActive,
  getAllProductApprovalsRaw,
  getProductApprovalByCategoryId,
  updateProductApprovalDecision,
  getRatingSummariesForIds,
  listProductRatingsPaged,
  getCategoriesOverviewRaw,
  listGlobalOrdersPaged,
  getAdminOrderDetailById,
  getCustomersOverviewData,
  getCustomerDetailByMobile,
  listPaymentsPaged,
  getEarningsBreakdownRaw,
  getDiscountedProductsOverview,
  getNotificationsSignalsRaw,
  listErrorLogsPaged,
};
