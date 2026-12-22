const { ensureConnected, sql } = require('../config/database');
const { SEGMENT_CONFIG } = require('../utils/categoryPrefix');

async function fetchActiveApparelCounts(mainPool, ownerEmail) {
  try {
    const res = await mainPool
      .request()
      .input('OwnerEmailId', sql.NVarChar(500), ownerEmail)
      .execute('dbo.SP_GetActiveProductCountsforSeller');
    return res.recordset?.[0] || {};
  } catch (err) {
    if (err?.number !== 2812) throw err;
    const emailFull = String(ownerEmail || '').slice(0, 50);
    const email25 = String(ownerEmail || '').slice(0, 25);
    const res = await mainPool
      .request()
      .input('OwnerFull', sql.VarChar(50), emailFull)
      .input('Owner25', sql.VarChar(25), email25)
      .query(
        `SELECT
           (SELECT COUNT_BIG(1) FROM dbo.InsertProductListforWoMens WITH (NOLOCK)
            WHERE IsActive = 'Yes' AND (OwnerEmailId = @OwnerFull OR OwnerEmailId = @Owner25)) AS WomensCount,
           (SELECT COUNT_BIG(1) FROM dbo.InsertProductListforMens WITH (NOLOCK)
            WHERE IsActive = 'Yes' AND (OwnerEmailId = @OwnerFull OR OwnerEmailId = @Owner25)) AS MaleKidsCount,
           (SELECT COUNT_BIG(1) FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK)
            WHERE IsActive = 'Yes' AND (OwnerEmailId = @OwnerFull OR OwnerEmailId = @Owner25)) AS FemaleKidsCount,
           (SELECT COUNT_BIG(1) FROM dbo.InsertProductListforMalesKids WITH (NOLOCK)
            WHERE IsActive = 'Yes' AND (OwnerEmailId = @OwnerFull OR OwnerEmailId = @Owner25)) AS MaleCount;`
      );
    return res.recordset?.[0] || {};
  }
}

async function getSellerDashboardData(ownerEmail, dateStr) {
  const [cartPool, mainPool, elecPool] = await Promise.all([
    ensureConnected('cart'),
    ensureConnected('main'),
    ensureConnected('electronics'),
  ]);

  const email50 = ownerEmail.slice(0, 50);
  const email150 = ownerEmail.slice(0, 150);
  const email255 = ownerEmail.slice(0, 255);
  const dateObj = new Date(`${dateStr}T00:00:00.000Z`);

  const [cartRes, rawProductCounts, elecSellerRes] = await Promise.all([
    cartPool
      .request()
      .input('Email50', sql.NVarChar(50), email50)
      .input('Email150', sql.NVarChar(150), email150)
      .input('Email255', sql.NVarChar(255), email255)
      .input('SelectedDate', sql.Date, dateObj)
      .query(
        `EXEC dbo.usp_GetDashboardSummary_ByDate_forSeller @ProductOwnerEmailId = @Email150, @SelectedDate = @SelectedDate;
         EXEC dbo.usp_GetTotalSales_ByOwner @ProductOwnerEmailId = @Email255;
         EXEC dbo.usp_GetDailySales_ByOwner @ProductOwnerEmailId = @Email150, @CreatedOn = @SelectedDate;
         EXEC dbo.usp_GetPaidOrderCount @ProductOwnerEmailId = @Email255;
         EXEC dbo.usp_GetPendingOrderCount @ProductOwnerEmailId = @Email255;
         EXEC dbo.usp_GetTodayPaidOrderCount @ProductOwnerEmailId = @Email255, @CreatedOn = @SelectedDate;
         EXEC dbo.usp_GetTodayOrderProductCount @ProductOwnerEmailId = @Email50, @CreatedOn = @SelectedDate;
         EXEC dbo.usp_GetPendingOrdersNotPackedCount_ByOwner @ProductOwnerEmailId = @Email50;
         EXEC PhilowinsCart.SP_GetOrderStatusSummaryforCreatingChart @ProductOwnerEmailId = @Email50;`
      ),
    fetchActiveApparelCounts(mainPool, ownerEmail),
    elecPool
      .request()
      .input('ProductOwnerEmail', sql.VarChar(50), ownerEmail.slice(0, 25))
      .input('PageIndex', sql.Int, 1)
      .input('PageSize', sql.Int, 1)
      .execute('dbo.SP_ElectronicsProducts_PagingFast_SellerPoint'),
  ]);

  const rs = cartRes.recordsets || [];
  return {
    summary: rs[0]?.[0] || {},
    totalSales: Number(rs[1]?.[0]?.TotalCost || 0),
    dailySales: Number(rs[2]?.[0]?.TotalCost || 0),
    paidOrders: Number(rs[3]?.[0]?.PaidCount || 0),
    pendingOrders: Number(rs[4]?.[0]?.PaidCount || 0),
    todayPaidOrders: Number(rs[5]?.[0]?.PaidOrderCount || 0),
    todayProductsSold: Number(rs[6]?.[0]?.TotalProducts || 0),
    notPackedOrders: Number(rs[7]?.[0]?.NotPackedCount || 0),
    chart: rs[8] || [],
    rawProductCounts,
    electronicsTotalCount: Number(elecSellerRes.recordsets?.[1]?.[0]?.TotalCount || 0),
  };
}

const APPAREL_SELLER_COLUMNS = `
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

const ELECTRONICS_SELLER_COLUMNS = `
  Id, CreatedDate, CategoryID, CategotyType, ProductName, BrandName, Color, ModelNumber,
  ModelName, BoxContents, AgeRange, Country, NumberofItems, GlobalTradeIdentificationNumber,
  Manufacturer, ImporterContactInformation, ManufacturerContactInformation,
  PackerContactInformation, ItemTypeName, WarrantyDescription, HeadphonesEarPlacement,
  HeadphoneFormFactor, EarpieceShape, ControlType, ControlMethod, BatteryCharge,
  BatteryAverage, ImpedanceUnitofMeasure, NoiseControl, FrequencyRange, AudioDriverType,
  AudioDriverSize, HeadphoneJack, NetworkConnectivityTechnology, WirelessTechnologyType,
  BluetoothRange, BluetoothVersion, Description, MRPPrice, FinalPrice, Discount,
  IsAvailable, NormalizeProductName, TotalStock, IsActive, Packer, ItemWeight,
  OwnerEmailID, ProductList, ProductType, SoundMode, OutputPower,
  LoudSpeakerFrequencyRange
`;

async function listSellerProductsPaged(
  ownerEmail,
  segmentCfg,
  pageIndex,
  pageSize,
  dateAdded,
  status = 'active',
  search = '',
  extraFilters = {}
) {
  const pool = await ensureConnected(segmentCfg.database);
  const emailVal = ownerEmail.slice(0, 50);
  const email25 = ownerEmail.slice(0, 25);

  const normalizedStatus = String(status || 'active').toLowerCase();
  const offset = (pageIndex - 1) * pageSize;
  const targetDateStr = dateAdded ? String(dateAdded).trim().slice(0, 10) : null;
  const trimmedSearch = String(search || '').trim();
  const searchPattern = trimmedSearch ? `%${trimmedSearch}%` : null;
  const categoryPattern = extraFilters.categoryName ? `%${String(extraFilters.categoryName).trim()}%` : null;
  const brandPattern = extraFilters.brandName ? `%${String(extraFilters.brandName).trim()}%` : null;
  const stockStatus = String(extraFilters.stockStatus || 'all').toLowerCase();
  const minPrice = extraFilters.minPrice !== undefined && extraFilters.minPrice !== null ? Number(extraFilters.minPrice) : null;
  const maxPrice = extraFilters.maxPrice !== undefined && extraFilters.maxPrice !== null ? Number(extraFilters.maxPrice) : null;
  const sortBy = String(extraFilters.sortBy || 'newest').toLowerCase();

  if (segmentCfg.segment === 'electronics') {
    const req = pool
      .request()
      .input('OwnerEmailFull', sql.VarChar(50), emailVal)
      .input('OwnerEmail25', sql.VarChar(25), email25)
      .input('Status', sql.VarChar(20), normalizedStatus)
      .input('TargetDateStr', sql.VarChar(10), targetDateStr)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('CategoryPattern', sql.NVarChar(150), categoryPattern)
      .input('BrandPattern', sql.NVarChar(150), brandPattern)
      .input('StockStatus', sql.VarChar(20), stockStatus)
      .input('MinPrice', sql.Decimal(18, 2), minPrice)
      .input('MaxPrice', sql.Decimal(18, 2), maxPrice)
      .input('SortBy', sql.VarChar(20), sortBy)
      .input('Offset', sql.Int, offset)
      .input('PageSize', sql.Int, pageSize);

    const whereSql = `
      WHERE (p.OwnerEmailID = @OwnerEmailFull OR p.OwnerEmailID = @OwnerEmail25)
        AND (
          (@Status = 'active' AND p.IsActive = 'Yes') OR
          (@Status = 'inactive' AND ISNULL(p.IsActive, '') NOT IN ('Yes', 'DELETED')) OR
          (@Status = 'all' AND ISNULL(p.IsActive, '') <> 'DELETED')
        )
        AND (@TargetDateStr IS NULL OR TRY_CONVERT(date, p.CreatedDate) = CONVERT(date, @TargetDateStr, 23))
        AND (@CategoryPattern IS NULL OR ISNULL(p.CategotyType, '') LIKE @CategoryPattern OR ISNULL(p.ProductList, '') LIKE @CategoryPattern)
        AND (@BrandPattern IS NULL OR ISNULL(p.BrandName, '') LIKE @BrandPattern)
        AND (@StockStatus = 'all'
          OR (@StockStatus = 'in_stock' AND ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) > 0)
          OR (@StockStatus = 'low_stock' AND ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) BETWEEN 1 AND 5)
          OR (@StockStatus = 'out_of_stock' AND ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) <= 0))
        AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) >= @MinPrice)
        AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) <= @MaxPrice)
        AND (@SearchPattern IS NULL OR (
          p.CategoryID LIKE @SearchPattern OR
          ISNULL(p.ProductName, '') LIKE @SearchPattern OR
          ISNULL(p.BrandName, '') LIKE @SearchPattern OR
          ISNULL(p.CategotyType, '') LIKE @SearchPattern OR
          ISNULL(p.Color, '') LIKE @SearchPattern OR
          ISNULL(p.ModelNumber, '') LIKE @SearchPattern OR
          ISNULL(p.ModelName, '') LIKE @SearchPattern OR
          ISNULL(p.ProductList, '') LIKE @SearchPattern OR
          ISNULL(p.ProductType, '') LIKE @SearchPattern
        ))
    `;

    const res = await req.query(
      `SELECT ${ELECTRONICS_SELLER_COLUMNS}, COUNT_BIG(1) OVER() AS TotalCount
       FROM dbo.ElectronicsProducts p WITH (NOLOCK)
       ${whereSql}
       ORDER BY
         CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) END ASC,
         CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) END DESC,
         CASE WHEN @SortBy = 'stock_asc' THEN ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) END ASC,
         CASE WHEN @SortBy = 'stock_desc' THEN ISNULL(TRY_CONVERT(INT, p.TotalStock), 0) END DESC,
         CASE WHEN @SortBy = 'name_asc' THEN p.ProductName END ASC,
         CASE WHEN @SortBy = 'oldest' THEN p.Id END ASC,
         p.Id DESC, p.CategoryID DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );
    const rows = res.recordset || [];
    let totalRecords = Number(rows[0]?.TotalCount || 0);
    if (rows.length === 0 && offset > 0) {
      const cntRes = await pool
        .request()
        .input('OwnerEmailFull', sql.VarChar(50), emailVal)
        .input('OwnerEmail25', sql.VarChar(25), email25)
        .input('Status', sql.VarChar(20), normalizedStatus)
        .input('TargetDateStr', sql.VarChar(10), targetDateStr)
        .input('SearchPattern', sql.NVarChar(150), searchPattern)
        .input('CategoryPattern', sql.NVarChar(150), categoryPattern)
        .input('BrandPattern', sql.NVarChar(150), brandPattern)
        .input('StockStatus', sql.VarChar(20), stockStatus)
        .input('MinPrice', sql.Decimal(18, 2), minPrice)
        .input('MaxPrice', sql.Decimal(18, 2), maxPrice)
        .query(`SELECT COUNT_BIG(1) AS TotalCount FROM dbo.ElectronicsProducts p WITH (NOLOCK) ${whereSql};`);
      totalRecords = Number(cntRes.recordset?.[0]?.TotalCount || 0);
    }
    return { rows, totalRecords };
  }

  const req = pool
    .request()
    .input('OwnerEmailId', sql.VarChar(50), emailVal)
    .input('Status', sql.VarChar(20), normalizedStatus)
    .input('TargetDateStr', sql.VarChar(10), targetDateStr)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('CategoryPattern', sql.NVarChar(150), categoryPattern)
    .input('BrandPattern', sql.NVarChar(150), brandPattern)
    .input('StockStatus', sql.VarChar(20), stockStatus)
    .input('MinPrice', sql.Decimal(18, 2), minPrice)
    .input('MaxPrice', sql.Decimal(18, 2), maxPrice)
    .input('SortBy', sql.VarChar(20), sortBy)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize);

  const whereSql = `
    WHERE p.OwnerEmailId = @OwnerEmailId
      AND (
        (@Status = 'active' AND p.IsActive = 'Yes') OR
        (@Status = 'inactive' AND ISNULL(p.IsActive, '') NOT IN ('Yes', 'DELETED')) OR
        (@Status = 'all' AND ISNULL(p.IsActive, '') <> 'DELETED')
      )
      AND (@TargetDateStr IS NULL OR TRY_CONVERT(date, p.DateAdded) = CONVERT(date, @TargetDateStr, 23))
      AND (@CategoryPattern IS NULL OR ISNULL(p.CategoryName, '') LIKE @CategoryPattern)
      AND (@BrandPattern IS NULL OR ISNULL(p.BrandName, '') LIKE @BrandPattern)
      AND (@StockStatus = 'all'
        OR (@StockStatus = 'in_stock' AND ISNULL(p.TotalStock, 0) > 0)
        OR (@StockStatus = 'low_stock' AND ISNULL(p.TotalStock, 0) BETWEEN 1 AND 5)
        OR (@StockStatus = 'out_of_stock' AND ISNULL(p.TotalStock, 0) <= 0))
      AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) >= @MinPrice)
      AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) <= @MaxPrice)
      AND (@SearchPattern IS NULL OR (
        p.CategoryID LIKE @SearchPattern OR
        ISNULL(p.ProductName, '') LIKE @SearchPattern OR
        ISNULL(p.BrandName, '') LIKE @SearchPattern OR
        ISNULL(p.CategoryName, '') LIKE @SearchPattern OR
        ISNULL(p.Color, '') LIKE @SearchPattern OR
        ISNULL(p.Material, '') LIKE @SearchPattern OR
        ISNULL(p.Pattern, '') LIKE @SearchPattern OR
        ISNULL(p.Style, '') LIKE @SearchPattern
      ))
  `;

  const res = await req.query(
    `SELECT ${APPAREL_SELLER_COLUMNS}, COUNT_BIG(1) OVER() AS TotalCount
     FROM dbo.[${segmentCfg.productTable}] p WITH (NOLOCK)
     ${whereSql}
     ORDER BY
       CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) END ASC,
       CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) END DESC,
       CASE WHEN @SortBy = 'stock_asc' THEN ISNULL(p.TotalStock, 0) END ASC,
       CASE WHEN @SortBy = 'stock_desc' THEN ISNULL(p.TotalStock, 0) END DESC,
       CASE WHEN @SortBy = 'name_asc' THEN p.ProductName END ASC,
       CASE WHEN @SortBy = 'oldest' THEN p.ProductID END ASC,
       p.ProductID DESC, p.CategoryID DESC
     OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
  );
  const rows = res.recordset || [];
  let totalRecords = Number(rows[0]?.TotalCount || 0);
  if (rows.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('OwnerEmailId', sql.VarChar(50), emailVal)
      .input('Status', sql.VarChar(20), normalizedStatus)
      .input('TargetDateStr', sql.VarChar(10), targetDateStr)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('CategoryPattern', sql.NVarChar(150), categoryPattern)
      .input('BrandPattern', sql.NVarChar(150), brandPattern)
      .input('StockStatus', sql.VarChar(20), stockStatus)
      .input('MinPrice', sql.Decimal(18, 2), minPrice)
      .input('MaxPrice', sql.Decimal(18, 2), maxPrice)
      .query(`SELECT COUNT_BIG(1) AS TotalCount FROM dbo.[${segmentCfg.productTable}] p WITH (NOLOCK) ${whereSql};`);
    totalRecords = Number(cntRes.recordset?.[0]?.TotalCount || 0);
  }
  return { rows, totalRecords };
}

async function listAllMainProductsPaged(
  ownerEmail,
  {
    status = 'active',
    date,
    search = '',
    categoryName = '',
    brandName = '',
    stockStatus = 'all',
    minPrice,
    maxPrice,
    sortBy = 'newest',
    fetchLimit = 20,
  } = {}
) {
  const pool = await ensureConnected('main');
  const emailVal = ownerEmail.slice(0, 50);
  const normalizedStatus = String(status || 'active').toLowerCase();
  const targetDateStr = date ? String(date).trim().slice(0, 10) : null;
  const trimmedSearch = String(search || '').trim();
  const searchPattern = trimmedSearch ? `%${trimmedSearch}%` : null;
  const categoryPattern = categoryName ? `%${String(categoryName).trim()}%` : null;
  const brandPattern = brandName ? `%${String(brandName).trim()}%` : null;
  const stockFilter = String(stockStatus || 'all').toLowerCase();
  const minP = minPrice !== undefined && minPrice !== null ? Number(minPrice) : null;
  const maxP = maxPrice !== undefined && maxPrice !== null ? Number(maxPrice) : null;
  const sort = String(sortBy || 'newest').toLowerCase();

  const perTableWhere = `
    WHERE p.OwnerEmailId = @OwnerEmailId
      AND (
        (@Status = 'active' AND p.IsActive = 'Yes') OR
        (@Status = 'inactive' AND ISNULL(p.IsActive, '') NOT IN ('Yes', 'DELETED')) OR
        (@Status = 'all' AND ISNULL(p.IsActive, '') <> 'DELETED')
      )
      AND (@TargetDateStr IS NULL OR TRY_CONVERT(date, p.DateAdded) = CONVERT(date, @TargetDateStr, 23))
      AND (@CategoryPattern IS NULL OR ISNULL(p.CategoryName, '') LIKE @CategoryPattern)
      AND (@BrandPattern IS NULL OR ISNULL(p.BrandName, '') LIKE @BrandPattern)
      AND (@StockStatus = 'all'
        OR (@StockStatus = 'in_stock' AND ISNULL(p.TotalStock, 0) > 0)
        OR (@StockStatus = 'low_stock' AND ISNULL(p.TotalStock, 0) BETWEEN 1 AND 5)
        OR (@StockStatus = 'out_of_stock' AND ISNULL(p.TotalStock, 0) <= 0))
      AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) >= @MinPrice)
      AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), p.FinalPrice), 0) <= @MaxPrice)
      AND (@SearchPattern IS NULL OR (
        p.CategoryID LIKE @SearchPattern OR
        ISNULL(p.ProductName, '') LIKE @SearchPattern OR
        ISNULL(p.BrandName, '') LIKE @SearchPattern OR
        ISNULL(p.CategoryName, '') LIKE @SearchPattern OR
        ISNULL(p.Color, '') LIKE @SearchPattern OR
        ISNULL(p.Material, '') LIKE @SearchPattern OR
        ISNULL(p.Pattern, '') LIKE @SearchPattern OR
        ISNULL(p.Style, '') LIKE @SearchPattern
      ))
  `;

  const req = pool
    .request()
    .input('OwnerEmailId', sql.VarChar(50), emailVal)
    .input('Status', sql.VarChar(20), normalizedStatus)
    .input('TargetDateStr', sql.VarChar(10), targetDateStr)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('CategoryPattern', sql.NVarChar(150), categoryPattern)
    .input('BrandPattern', sql.NVarChar(150), brandPattern)
    .input('StockStatus', sql.VarChar(20), stockFilter)
    .input('MinPrice', sql.Decimal(18, 2), minP)
    .input('MaxPrice', sql.Decimal(18, 2), maxP)
    .input('SortBy', sql.VarChar(20), sort)
    .input('FetchLimit', sql.Int, Math.max(1, fetchLimit));

  const res = await req.query(
    `WITH MainUnion AS (
       SELECT 'womens' AS SegKey, ${APPAREL_SELLER_COLUMNS} FROM dbo.InsertProductListforWoMens p WITH (NOLOCK) ${perTableWhere}
       UNION ALL
       SELECT 'mens' AS SegKey, ${APPAREL_SELLER_COLUMNS} FROM dbo.InsertProductListforMens p WITH (NOLOCK) ${perTableWhere}
       UNION ALL
       SELECT 'girls' AS SegKey, ${APPAREL_SELLER_COLUMNS} FROM dbo.InsertProductListforFemaleKids p WITH (NOLOCK) ${perTableWhere}
       UNION ALL
       SELECT 'boys' AS SegKey, ${APPAREL_SELLER_COLUMNS} FROM dbo.InsertProductListforMalesKids p WITH (NOLOCK) ${perTableWhere}
     )
     SELECT *,
       SUM(CASE WHEN SegKey = 'womens' THEN 1 ELSE 0 END) OVER() AS womensCount,
       SUM(CASE WHEN SegKey = 'mens' THEN 1 ELSE 0 END) OVER() AS mensCount,
       SUM(CASE WHEN SegKey = 'girls' THEN 1 ELSE 0 END) OVER() AS girlsCount,
       SUM(CASE WHEN SegKey = 'boys' THEN 1 ELSE 0 END) OVER() AS boysCount
     FROM MainUnion
     ORDER BY
       CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END ASC,
       CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END DESC,
       CASE WHEN @SortBy = 'stock_asc' THEN ISNULL(TotalStock, 0) END ASC,
       CASE WHEN @SortBy = 'stock_desc' THEN ISNULL(TotalStock, 0) END DESC,
       CASE WHEN @SortBy = 'name_asc' THEN ProductName END ASC,
       CASE WHEN @SortBy = 'oldest' THEN TRY_CONVERT(DATETIME2, DateAdded) END ASC,
       TRY_CONVERT(DATETIME2, DateAdded) DESC,
       CategoryID DESC
     OFFSET 0 ROWS FETCH NEXT @FetchLimit ROWS ONLY;`
  );

  const rows = res.recordset || [];
  const first = rows[0] || {};
  return {
    rows,
    segmentCounts: {
      womens: Number(first.womensCount || 0),
      mens: Number(first.mensCount || 0),
      girls: Number(first.girlsCount || 0),
      boys: Number(first.boysCount || 0),
    },
  };
}

async function getSellerProductDetailRaw(segmentCfg, ownerEmail, categoryId) {
  const pool = await ensureConnected(segmentCfg.database);
  const emailVal = ownerEmail.slice(0, 50);
  const email25 = ownerEmail.slice(0, 25);

  if (segmentCfg.segment === 'electronics') {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(25), categoryId)
      .input('OwnerEmailFull', sql.VarChar(50), emailVal)
      .input('OwnerEmail25', sql.VarChar(25), email25)
      .query(
        `SELECT TOP 1 ${ELECTRONICS_SELLER_COLUMNS},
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
           AND (LTRIM(RTRIM(p.OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmailFull))
                OR LTRIM(RTRIM(p.OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmail25)))
           AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) <> 'DELETED'
         ORDER BY p.Id DESC;`
      );
    return res.recordset?.[0] || null;
  }

  try {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(100), categoryId)
      .input('OwnerEmailId', sql.VarChar(50), emailVal)
      .query(
        `SELECT TOP 1 ${APPAREL_SELLER_COLUMNS},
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
         WHERE LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND LTRIM(RTRIM(p.OwnerEmailId)) = LTRIM(RTRIM(@OwnerEmailId))
           AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) <> 'DELETED';`
      );
    return res.recordset?.[0] || null;
  } catch (err) {
    if (err?.number !== 208) throw err;
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(100), categoryId)
      .input('OwnerEmailId', sql.VarChar(50), emailVal)
      .query(
        `SELECT TOP 1 ${APPAREL_SELLER_COLUMNS},
                0 AS hasImg1, 0 AS hasImg2, 0 AS hasImg3, 0 AS hasImg4, 0 AS hasImg5
         FROM dbo.[${segmentCfg.productTable}] p WITH (NOLOCK)
         WHERE LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND LTRIM(RTRIM(p.OwnerEmailId)) = LTRIM(RTRIM(@OwnerEmailId))
           AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) <> 'DELETED';`
      );
    return res.recordset?.[0] || null;
  }
}

async function createApparelProduct(segmentCfg, ownerEmail, data) {
  const pool = await ensureConnected('main');
  const nextIdRes = await pool.request().execute(segmentCfg.nextIdSp);
  const categoryId = nextIdRes.recordset?.[0]?.NewCategoryID;
  if (!categoryId) {
    throw new Error(`Failed to generate CategoryID via ${segmentCfg.nextIdSp}`);
  }

  const s = data.stock || {};
  const flags = data.sizeFlags || {};
  const stockQty = (val) => (val === undefined || val === null || val === '' ? '' : String(val));
  const stockFlag = (key) => flags[key] || '';
  const dateAdded = new Date().toISOString().slice(0, 10);

  await pool
    .request()
    .input('CategoryName', sql.VarChar(50), data.categoryName || '')
    .input('CategoryID', sql.VarChar(100), categoryId)
    .input('ProductID', sql.VarChar(50), categoryId)
    .input('ProductName', sql.VarChar(50), data.productName || '')
    .input('BrandName', sql.VarChar(50), data.brandName || '')
    .input('Material', sql.VarChar(50), data.material || '')
    .input('Color', sql.VarChar(50), data.color || '')
    .input('Size', sql.VarChar(50), data.sizeSummary || '')
    .input('Pattern', sql.VarChar(50), data.pattern || '')
    .input('Style', sql.VarChar(50), data.style || '')
    .input('Price', sql.VarChar(20), data.price !== undefined && data.price !== '' ? String(data.price) : '')
    .input('Discount', sql.VarChar(20), data.discount !== undefined && data.discount !== '' ? String(data.discount) : '')
    .input('FinalPrice', sql.VarChar(20), data.finalPrice !== undefined && data.finalPrice !== '' ? String(data.finalPrice) : '')
    .input('StockQuantityForXSMALL', sql.VarChar(50), stockQty(s.XS))
    .input('StockQuantityForSMALL', sql.VarChar(50), stockQty(s.S))
    .input('StockQuantityForMEDIUM', sql.VarChar(50), stockQty(s.M))
    .input('StockQuantityForLARGE', sql.VarChar(50), stockQty(s.L))
    .input('StockQuantityForXTRALARGE', sql.VarChar(50), stockQty(s.XL))
    .input('StockQuantityFor2EXTRALARGE', sql.VarChar(50), stockQty(s.XXL))
    .input('StockQuantityFor3EXTRALARGE', sql.VarChar(50), stockQty(s.XXXL))
    .input('StockQuantityFor4EXTRALARGE', sql.VarChar(50), stockQty(s.XXXXL))
    .input('IsAvailable', sql.VarChar(20), data.isAvailable || '')
    .input('DateAdded', sql.VarChar(50), dateAdded)
    .input('Description', sql.VarChar(1000), data.description || '')
    .input('IsActive', sql.VarChar(20), data.isActive || '')
    .input('Gender', sql.VarChar(20), data.gender || '')
    .input('FitType', sql.VarChar(50), data.fitType || '')
    .input('PantLength', sql.VarChar(50), data.pantLength || '')
    .input('SleeveType', sql.VarChar(50), data.sleeveType || '')
    .input('NeckStyle', sql.VarChar(50), data.neckStyle || '')
    .input('ClosureType', sql.VarChar(50), data.closureType || '')
    .input('OwnerEmailId', sql.VarChar(50), ownerEmail.slice(0, 50))
    .input('Manufacturer', sql.VarChar(50), data.manufacturer || '')
    .input('Packer', sql.VarChar(30), String(data.packer || '').slice(0, 30))
    .input('ItemWeight', sql.VarChar(30), String(data.itemWeight || '').slice(0, 30))
    .input('IncludedComponents', sql.VarChar(30), String(data.includedComponents || '').slice(0, 30))
    .input('GenericName', sql.VarChar(30), String(data.genericName || '').slice(0, 30))
    .input('XSSize', sql.VarChar(10), stockFlag('XS'))
    .input('SSize', sql.VarChar(10), stockFlag('S'))
    .input('MSize', sql.VarChar(10), stockFlag('M'))
    .input('LSize', sql.VarChar(10), stockFlag('L'))
    .input('XLSize', sql.VarChar(10), stockFlag('XL'))
    .input('XXLSize', sql.VarChar(10), stockFlag('XXL'))
    .input('XXXLSize', sql.VarChar(10), stockFlag('XXXL'))
    .input('XXXXLSize', sql.VarChar(10), stockFlag('XXXXL'))
    .execute(segmentCfg.insertProductSp);

  await pool
    .request()
    .input('CategoryID', sql.VarChar(15), categoryId.slice(0, 15))
    .input('OwnerEmailId', sql.VarChar(30), ownerEmail.slice(0, 30))
    .execute(segmentCfg.initImageSp);

  return categoryId;
}

async function createElectronicsProduct(ownerEmail, data) {
  const cfg = SEGMENT_CONFIG.electronics;
  const pool = await ensureConnected('electronics');
  const nextIdRes = await pool.request().execute(cfg.nextIdSp);
  const categoryId = nextIdRes.recordset?.[0]?.NewCategoryID;
  if (!categoryId) {
    throw new Error(`Failed to generate CategoryID via ${cfg.nextIdSp}`);
  }

  const createdDate = new Date().toISOString().slice(0, 10);
  const normalizedName = data.productName.toLowerCase().replace(/[^a-z0-9]/g, '');

  await pool
    .request()
    .input('CreatedDate', sql.VarChar(25), createdDate)
    .input('CategoryID', sql.VarChar(20), categoryId)
    .input('CategotyType', sql.VarChar(200), data.categoryType || '')
    .input('ProductName', sql.VarChar(200), data.productName || '')
    .input('BrandName', sql.VarChar(200), data.brandName || '')
    .input('Color', sql.VarChar(100), data.color || '')
    .input('ModelNumber', sql.VarChar(100), data.modelNumber || '')
    .input('ModelName', sql.VarChar(200), data.modelName || '')
    .input('BoxContents', sql.VarChar(sql.MAX), data.boxContents || '')
    .input('AgeRange', sql.VarChar(50), data.ageRange || '')
    .input('Country', sql.VarChar(100), data.country || '')
    .input(
      'NumberofItems',
      sql.VarChar(10),
      data.numberOfItems !== undefined && data.numberOfItems !== '' ? String(data.numberOfItems).slice(0, 10) : ''
    )
    .input('GlobalTradeIdentificationNumber', sql.VarChar(100), data.globalTradeIdentificationNumber || '')
    .input('Manufacturer', sql.VarChar(200), data.manufacturer || '')
    .input('ImporterContactInformation', sql.VarChar(300), data.importerContactInformation || '')
    .input('ManufacturerContactInformation', sql.VarChar(300), data.manufacturerContactInformation || '')
    .input('PackerContactInformation', sql.VarChar(300), data.packerContactInformation || '')
    .input('ItemTypeName', sql.VarChar(200), data.itemTypeName || '')
    .input('WarrantyDescription', sql.VarChar(300), data.warrantyDescription || '')
    .input('HeadphonesEarPlacement', sql.VarChar(100), data.headphonesEarPlacement || '')
    .input('HeadphoneFormFactor', sql.VarChar(100), data.headphoneFormFactor || '')
    .input('EarpieceShape', sql.VarChar(100), data.earpieceShape || '')
    .input('ControlType', sql.VarChar(100), data.controlType || '')
    .input('ControlMethod', sql.VarChar(100), data.controlMethod || '')
    .input('BatteryCharge', sql.VarChar(100), data.batteryCharge || '')
    .input('BatteryAverage', sql.VarChar(100), data.batteryAverage || '')
    .input('ImpedanceUnitofMeasure', sql.VarChar(100), data.impedanceUnitOfMeasure || '')
    .input('NoiseControl', sql.VarChar(100), data.noiseControl || '')
    .input('FrequencyRange', sql.VarChar(100), data.frequencyRange || '')
    .input('AudioDriverType', sql.VarChar(100), data.audioDriverType || '')
    .input('AudioDriverSize', sql.VarChar(100), data.audioDriverSize || '')
    .input('HeadphoneJack', sql.VarChar(100), data.headphoneJack || '')
    .input('NetworkConnectivityTechnology', sql.VarChar(100), data.networkConnectivityTechnology || '')
    .input('WirelessTechnologyType', sql.VarChar(100), data.wirelessTechnologyType || '')
    .input('BluetoothRange', sql.VarChar(100), data.bluetoothRange || '')
    .input('BluetoothVersion', sql.VarChar(50), data.bluetoothVersion || '')
    .input('Description', sql.VarChar(1500), data.description || '')
    .input('MRPPrice', sql.VarChar(25), data.mrpPrice !== undefined && data.mrpPrice !== '' ? String(data.mrpPrice) : '')
    .input('FinalPrice', sql.VarChar(25), data.finalPrice !== undefined && data.finalPrice !== '' ? String(data.finalPrice) : '')
    .input('Discount', sql.VarChar(25), data.discount !== undefined && data.discount !== '' ? String(data.discount) : '')
    .input('IsAvailable', sql.VarChar(25), data.isAvailable || '')
    .input('NormalizeProductName', sql.VarChar(300), normalizedName)
    .input('SoundMode', sql.VarChar(50), data.soundMode || '')
    .input('OutputPower', sql.VarChar(50), data.outputPower || '')
    .input('LoudSpeakerFrequencyRange', sql.VarChar(50), data.loudSpeakerFrequencyRange || '')
    .input('TotalStock', sql.VarChar(20), data.totalStock !== undefined && data.totalStock !== '' ? String(data.totalStock) : '')
    .input('IsActive', sql.VarChar(10), data.isActive || '')
    .input('Packer', sql.VarChar(50), data.packer || '')
    .input('ItemWeight', sql.VarChar(10), String(data.itemWeight || '').slice(0, 10))
    .input('OwnerEmailID', sql.VarChar(25), ownerEmail.slice(0, 25))
    .input('ProductList', sql.VarChar(50), data.productList || '')
    .input('ProductType', sql.VarChar(50), data.productType || '')
    .execute(cfg.insertProductSp);

  await pool
    .request()
    .input('CategoryID', sql.VarChar(25), categoryId)
    .input('CreatedDate', sql.VarChar(100), createdDate)
    .input('ProductName', sql.VarChar(150), data.productName.slice(0, 150))
    .input('ProductOwnerEmail', sql.VarChar(100), ownerEmail.slice(0, 100))
    .execute(cfg.initImageSp);

  return categoryId;
}

async function updateApparelProduct(segmentCfg, ownerEmail, categoryId, patch) {
  const pool = await ensureConnected('main');
  const req = pool
    .request()
    .input('CategoryID', sql.VarChar(100), categoryId)
    .input('OwnerEmailId', sql.VarChar(50), ownerEmail.slice(0, 50));

  const sets = [];
  const addSet = (col, param, type, val) => {
    req.input(param, type, val);
    sets.push(`[${col}] = @${param}`);
  };

  if (patch.categoryName !== undefined) addSet('CategoryName', 'CategoryName', sql.VarChar(100), patch.categoryName);
  if (patch.productName !== undefined) addSet('ProductName', 'ProductName', sql.VarChar(100), patch.productName.slice(0, 50));
  if (patch.brandName !== undefined) addSet('BrandName', 'BrandName', sql.VarChar(100), patch.brandName);
  if (patch.material !== undefined) addSet('Material', 'Material', sql.VarChar(100), patch.material);
  if (patch.color !== undefined) addSet('Color', 'Color', sql.VarChar(100), patch.color);
  if (patch.sizeSummary !== undefined) addSet('Size', 'Size', sql.VarChar(100), patch.sizeSummary);
  if (patch.pattern !== undefined) addSet('Pattern', 'Pattern', sql.VarChar(100), patch.pattern);
  if (patch.style !== undefined) addSet('Style', 'Style', sql.VarChar(100), patch.style);
  if (patch.price !== undefined) addSet('Price', 'Price', sql.VarChar(100), String(patch.price));
  if (patch.discount !== undefined) addSet('Discount', 'Discount', sql.VarChar(100), String(patch.discount));
  if (patch.finalPrice !== undefined) addSet('FinalPrice', 'FinalPrice', sql.VarChar(100), String(patch.finalPrice));
  if (patch.isAvailable !== undefined) addSet('IsAvailable', 'IsAvailable', sql.VarChar(100), patch.isAvailable);
  if (patch.isActive !== undefined) addSet('IsActive', 'IsActive', sql.VarChar(100), patch.isActive);
  if (patch.description !== undefined) addSet('Description', 'Description', sql.VarChar(1000), patch.description);
  if (patch.gender !== undefined) addSet('Gender', 'Gender', sql.VarChar(100), patch.gender);
  if (patch.fitType !== undefined) addSet('FitType', 'FitType', sql.VarChar(100), patch.fitType);
  if (patch.pantLength !== undefined) addSet('PantLength', 'PantLength', sql.VarChar(100), patch.pantLength);
  if (patch.sleeveType !== undefined) addSet('Sleevetype', 'Sleevetype', sql.VarChar(100), patch.sleeveType);
  if (patch.neckStyle !== undefined) addSet('Neckstyle', 'Neckstyle', sql.VarChar(100), patch.neckStyle);
  if (patch.closureType !== undefined) addSet('Closuretype', 'Closuretype', sql.VarChar(100), patch.closureType);
  if (patch.manufacturer !== undefined) addSet('Manufacturer', 'Manufacturer', sql.VarChar(100), patch.manufacturer);
  if (patch.packer !== undefined) addSet('Packer', 'Packer', sql.VarChar(100), patch.packer.slice(0, 30));
  if (patch.itemWeight !== undefined) addSet('ItemWeight', 'ItemWeight', sql.VarChar(100), patch.itemWeight.slice(0, 30));
  if (patch.includedComponents !== undefined) addSet('IncludedComponents', 'IncludedComponents', sql.VarChar(100), patch.includedComponents.slice(0, 30));
  if (patch.genericName !== undefined) addSet('GenericName', 'GenericName', sql.VarChar(100), patch.genericName.slice(0, 30));

  const stockColMap = [
    ['XS', 'StockQuantityForXSMALL', 'XSSize'],
    ['S', 'StockQuantityForSMALL', 'SSize'],
    ['M', 'StockQuantityForMEDIUM', 'MSize'],
    ['L', 'StockQuantityForLARGE', 'LSize'],
    ['XL', 'StockQuantityForXTRALARGE', 'XLSize'],
    ['XXL', 'StockQuantityFor2EXTRALARGE', 'XXLSize'],
    ['XXXL', 'StockQuantityFor3EXTRALARGE', 'XXXLSize'],
    ['XXXXL', 'StockQuantityFor4EXTRALARGE', 'XXXXLSize'],
  ];
  const st = patch.stock || {};
  const flags = patch.sizeFlags || {};
  for (const [k, qtyCol, flagCol] of stockColMap) {
    if (st[k] !== undefined) {
      addSet(qtyCol, `Qty_${k}`, sql.VarChar(50), String(st[k]));
    }
    if (flags[k] !== undefined) {
      addSet(flagCol, `Flag_${k}`, sql.VarChar(10), flags[k]);
    }
  }

  if (!sets.length) return 0;

  // Never UPDATE TotalStock directly because it is a computed column on apparel tables.
  const res = await req.query(
    `UPDATE dbo.[${segmentCfg.productTable}]
     SET ${sets.join(', ')}
     WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
       AND LTRIM(RTRIM(OwnerEmailId)) = LTRIM(RTRIM(@OwnerEmailId))
       AND UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
  );
  return Number(res.rowsAffected?.[0] || 0);
}

async function updateElectronicsProduct(ownerEmail, categoryId, patch) {
  const pool = await ensureConnected('electronics');
  const req = pool
    .request()
    .input('CategoryID', sql.VarChar(25), categoryId)
    .input('OwnerEmailFull', sql.VarChar(50), ownerEmail.slice(0, 50))
    .input('OwnerEmail25', sql.VarChar(25), ownerEmail.slice(0, 25));

  const sets = [];
  const addSet = (col, param, type, val) => {
    req.input(param, type, val);
    sets.push(`[${col}] = @${param}`);
  };

  if (patch.productName !== undefined) {
    addSet('ProductName', 'ProductName', sql.VarChar(200), patch.productName);
    addSet(
      'NormalizeProductName',
      'NormalizeProductName',
      sql.VarChar(300),
      patch.productName.toLowerCase().replace(/[^a-z0-9]/g, '')
    );
  }
  if (patch.boxContents !== undefined) {
    addSet('BoxContents', 'BoxContents', sql.VarChar(sql.MAX), patch.boxContents);
  }
  if (patch.itemWeight !== undefined) {
    addSet('ItemWeight', 'ItemWeight', sql.VarChar(10), String(patch.itemWeight).slice(0, 10));
  }

  const directFieldMap = [
    ['categoryType', 'CategotyType', sql.VarChar(200)],
    ['productList', 'ProductList', sql.VarChar(50)],
    ['productType', 'ProductType', sql.VarChar(50)],
    ['brandName', 'BrandName', sql.VarChar(200)],
    ['color', 'Color', sql.VarChar(100)],
    ['modelNumber', 'ModelNumber', sql.VarChar(100)],
    ['modelName', 'ModelName', sql.VarChar(200)],
    ['ageRange', 'AgeRange', sql.VarChar(50)],
    ['country', 'Country', sql.VarChar(100)],
    ['numberOfItems', 'NumberofItems', sql.VarChar(10)],
    ['globalTradeIdentificationNumber', 'GlobalTradeIdentificationNumber', sql.VarChar(100)],
    ['manufacturer', 'Manufacturer', sql.VarChar(200)],
    ['importerContactInformation', 'ImporterContactInformation', sql.VarChar(300)],
    ['manufacturerContactInformation', 'ManufacturerContactInformation', sql.VarChar(300)],
    ['packerContactInformation', 'PackerContactInformation', sql.VarChar(300)],
    ['itemTypeName', 'ItemTypeName', sql.VarChar(200)],
    ['warrantyDescription', 'WarrantyDescription', sql.VarChar(300)],
    ['headphonesEarPlacement', 'HeadphonesEarPlacement', sql.VarChar(100)],
    ['headphoneFormFactor', 'HeadphoneFormFactor', sql.VarChar(100)],
    ['earpieceShape', 'EarpieceShape', sql.VarChar(100)],
    ['controlType', 'ControlType', sql.VarChar(100)],
    ['controlMethod', 'ControlMethod', sql.VarChar(100)],
    ['batteryCharge', 'BatteryCharge', sql.VarChar(100)],
    ['batteryAverage', 'BatteryAverage', sql.VarChar(100)],
    ['impedanceUnitOfMeasure', 'ImpedanceUnitofMeasure', sql.VarChar(100)],
    ['noiseControl', 'NoiseControl', sql.VarChar(100)],
    ['frequencyRange', 'FrequencyRange', sql.VarChar(100)],
    ['audioDriverType', 'AudioDriverType', sql.VarChar(100)],
    ['audioDriverSize', 'AudioDriverSize', sql.VarChar(100)],
    ['headphoneJack', 'HeadphoneJack', sql.VarChar(100)],
    ['networkConnectivityTechnology', 'NetworkConnectivityTechnology', sql.VarChar(100)],
    ['wirelessTechnologyType', 'WirelessTechnologyType', sql.VarChar(100)],
    ['bluetoothRange', 'BluetoothRange', sql.VarChar(100)],
    ['bluetoothVersion', 'BluetoothVersion', sql.VarChar(50)],
    ['description', 'Description', sql.VarChar(1500)],
    ['mrpPrice', 'MRPPrice', sql.VarChar(25)],
    ['discount', 'Discount', sql.VarChar(25)],
    ['finalPrice', 'FinalPrice', sql.VarChar(25)],
    ['isAvailable', 'IsAvailable', sql.VarChar(25)],
    ['isActive', 'IsActive', sql.VarChar(10)],
    ['totalStock', 'TotalStock', sql.VarChar(20)],
    ['packer', 'Packer', sql.VarChar(50)],
    ['soundMode', 'SoundMode', sql.VarChar(50)],
    ['outputPower', 'OutputPower', sql.VarChar(50)],
    ['loudSpeakerFrequencyRange', 'LoudSpeakerFrequencyRange', sql.VarChar(50)],
  ];

  for (const [key, col, type] of directFieldMap) {
    if (patch[key] !== undefined) {
      addSet(col, col, type, String(patch[key]));
    }
  }

  if (!sets.length) return 0;

  const res = await req.query(
    `UPDATE dbo.ElectronicsProducts
     SET ${sets.join(', ')}
     WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
       AND (LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmailFull))
            OR LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmail25)))
       AND UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
  );
  return Number(res.rowsAffected?.[0] || 0);
}

async function setSellerProductActive(segmentCfg, ownerEmail, categoryId, isActive) {
  const pool = await ensureConnected(segmentCfg.database);
  const emailVal = ownerEmail.slice(0, 50);
  const email25 = ownerEmail.slice(0, 25);

  if (segmentCfg.segment === 'electronics') {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(25), categoryId)
      .input('OwnerEmailFull', sql.VarChar(50), emailVal)
      .input('OwnerEmail25', sql.VarChar(25), email25)
      .input('IsActive', sql.VarChar(10), isActive)
      .query(
        `UPDATE dbo.ElectronicsProducts
         SET IsActive = @IsActive
         WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND (LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmailFull))
                OR LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmail25)))
           AND UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
      );
    return Number(res.rowsAffected?.[0] || 0);
  }

  const res = await pool
    .request()
    .input('CategoryID', sql.VarChar(100), categoryId)
    .input('OwnerEmailId', sql.VarChar(50), emailVal)
    .input('IsActive', sql.VarChar(20), isActive)
    .query(
      `UPDATE dbo.[${segmentCfg.productTable}]
       SET IsActive = @IsActive
       WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
         AND LTRIM(RTRIM(OwnerEmailId)) = LTRIM(RTRIM(@OwnerEmailId))
         AND UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
    );
  return Number(res.rowsAffected?.[0] || 0);
}

async function deleteSellerProduct(segmentCfg, ownerEmail, categoryId) {
  const existing = await getSellerProductDetailRaw(segmentCfg, ownerEmail, categoryId);
  if (!existing) return null;

  const cartPool = await ensureConnected('cart');
  const orderRefRes = await cartPool
    .request()
    .input('ProductId', sql.NVarChar(50), categoryId)
    .query(
      `SELECT
         (SELECT COUNT_BIG(1) FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK) WHERE ProductId = @ProductId) +
         (SELECT COUNT_BIG(1) FROM dbo.Orders WITH (NOLOCK) WHERE ProductId = @ProductId) AS OrderRefs;`
    );
  const orderRefs = Number(orderRefRes.recordset?.[0]?.OrderRefs || 0);
  const prodPool = await ensureConnected(segmentCfg.database);
  const emailVal = ownerEmail.slice(0, 50);
  const email25 = ownerEmail.slice(0, 25);

  // If historical orders reference this CategoryID, archive via IsActive='Deleted' so order history and thumbnails never break.
  if (orderRefs > 0) {
    if (segmentCfg.segment === 'electronics') {
      await prodPool
        .request()
        .input('CategoryID', sql.VarChar(25), categoryId)
        .input('OwnerEmailFull', sql.VarChar(50), emailVal)
        .input('OwnerEmail25', sql.VarChar(25), email25)
        .query(
          `UPDATE dbo.ElectronicsProducts
           SET IsActive = 'Deleted', IsAvailable = 'No'
           WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
             AND (LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmailFull))
                  OR LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmail25)));`
        );
    } else {
      await prodPool
        .request()
        .input('CategoryID', sql.VarChar(100), categoryId)
        .input('OwnerEmailId', sql.VarChar(50), emailVal)
        .query(
          `UPDATE dbo.[${segmentCfg.productTable}]
           SET IsActive = 'Deleted', IsAvailable = 'No'
           WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
             AND LTRIM(RTRIM(OwnerEmailId)) = LTRIM(RTRIM(@OwnerEmailId));`
        );
    }
    return { deleted: true, mode: 'archived' };
  }

  await cartPool
    .request()
    .input('ProductId', sql.VarChar(50), categoryId)
    .query('DELETE FROM dbo.CartforallCustomers WHERE LTRIM(RTRIM(ProductId)) = LTRIM(RTRIM(@ProductId));');

  await prodPool
    .request()
    .input('CategoryID', sql.VarChar(100), categoryId)
    .query(`DELETE FROM dbo.[${segmentCfg.imageTable}] WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID));`);

  if (segmentCfg.segment === 'electronics') {
    await prodPool
      .request()
      .input('CategoryID', sql.VarChar(25), categoryId)
      .input('OwnerEmailFull', sql.VarChar(50), emailVal)
      .input('OwnerEmail25', sql.VarChar(25), email25)
      .query(
        `DELETE FROM dbo.ElectronicsProducts
         WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND (LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmailFull))
                OR LTRIM(RTRIM(OwnerEmailID)) = LTRIM(RTRIM(@OwnerEmail25)));`
      );
  } else {
    await prodPool
      .request()
      .input('CategoryID', sql.VarChar(100), categoryId)
      .input('OwnerEmailId', sql.VarChar(50), emailVal)
      .query(
        `DELETE FROM dbo.[${segmentCfg.productTable}]
         WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND LTRIM(RTRIM(OwnerEmailId)) = LTRIM(RTRIM(@OwnerEmailId));`
      );
  }

  return { deleted: true, mode: 'removed' };
}

async function uploadProductImageSlot(segmentCfg, categoryId, slot, imageBuffer) {
  const pool = await ensureConnected(segmentCfg.database);
  await pool
    .request()
    .input('CategoryID', sql.VarChar(10), categoryId.slice(0, 10))
    .input('ImageIndex', sql.Int, slot)
    .input('ImageData', sql.VarBinary(sql.MAX), imageBuffer)
    .execute(segmentCfg.uploadImageSp);
}

async function clearProductImageSlot(segmentCfg, categoryId, slot) {
  const pool = await ensureConnected(segmentCfg.database);
  await pool
    .request()
    .input('CategoryID', sql.VarChar(10), categoryId.slice(0, 10))
    .input('ImageIndex', sql.Int, slot)
    .input('ImageData', sql.VarBinary(sql.MAX), null)
    .execute(segmentCfg.uploadImageSp);
}

const SELLER_ORDER_SP_MAP = {
  all_paid: 'dbo.SP_GetPaidOrdersByOwner_Paged',
  confirmed: 'dbo.SP_GetOrderPaymentConfirmation_Paged',
  pending: 'dbo.SP_GetPendingOrderPaymentConfirmation_Paged',
  not_packed: 'dbo.SP_GetOrderPackedPendingConfirmation_Paged',
};

function formatSqlPackingDate(date = new Date()) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mon = months[date.getMonth()];
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  let hrs = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const ampm = hrs >= 12 ? 'PM' : 'AM';
  hrs = hrs % 12 || 12;
  return `${mon} ${day} ${year} ${hrs}:${mins}${ampm}`;
}

async function getSellerProfileDetails(ownerEmail) {
  const pool = await ensureConnected('main');
  const emailVal = ownerEmail.slice(0, 50);
  const res = await pool
    .request()
    .input('Emailid', sql.VarChar(50), emailVal)
    .query(
      `SELECT TOP 1 id, Acc_CreatedDate, UserName, Emailid, Mobile, ActiveStatus
       FROM dbo.AccountforSeller WITH (NOLOCK)
       WHERE LTRIM(RTRIM(Emailid)) = LTRIM(RTRIM(@Emailid))
       ORDER BY id DESC;`
    );
  return res.recordset?.[0] || null;
}

async function listSellerOrdersPaged(
  ownerEmail,
  filter,
  pageIndex,
  pageSize,
  dateStr,
  search = '',
  extraFilters = {}
) {
  const pool = await ensureConnected('cart');
  const trimmedSearch = String(search || '').trim();
  const searchPattern = trimmedSearch ? `%${trimmedSearch}%` : null;
  const targetDateStr = dateStr ? String(dateStr).trim().slice(0, 10) : null;
  const normalizedFilter = String(filter || 'all_paid').toLowerCase();
  const paymentMode = extraFilters.paymentMode && extraFilters.paymentMode !== 'all'
    ? String(extraFilters.paymentMode).trim()
    : null;
  const sortBy = String(extraFilters.sortBy || 'newest').toLowerCase();
  const offset = (pageIndex - 1) * pageSize;

  const whereSql = `
    WHERE ProductOwnerEmailId = @ProductOwnerEmailId
      AND (
        (@Filter = 'pending' AND PaymentStatus = 'Pending') OR
        (@Filter = 'not_packed' AND PaymentStatus = 'PAID' AND ISNULL(PackingStatus, '') <> 'Packed') OR
        (@Filter = 'packed' AND PaymentStatus = 'PAID' AND PackingStatus = 'Packed') OR
        (@Filter IN ('confirmed', 'all_paid') AND PaymentStatus = 'PAID')
      )
      AND (@TargetDateStr IS NULL OR CAST(CreatedOn AS DATE) = CONVERT(DATE, @TargetDateStr, 23))
      AND (@PaymentMode IS NULL OR PaymentMode = @PaymentMode)
      AND (@SearchPattern IS NULL OR (
        ISNULL(OrderId, '') LIKE @SearchPattern OR
        ISNULL(ProductId, '') LIKE @SearchPattern OR
        ISNULL(ProductTitle, '') LIKE @SearchPattern OR
        ISNULL(CustomerName, '') LIKE @SearchPattern OR
        ISNULL(CustomerEmail, '') LIKE @SearchPattern OR
        ISNULL(CustomerPhone, '') LIKE @SearchPattern OR
        ISNULL(DeliveryCustomerName, '') LIKE @SearchPattern OR
        ISNULL(DeliveryCustomerCity, '') LIKE @SearchPattern OR
        ISNULL(PackingStatus, '') LIKE @SearchPattern
      ))
  `;

  const res = await pool
    .request()
    .input('ProductOwnerEmailId', sql.NVarChar(50), ownerEmail.slice(0, 50))
    .input('Filter', sql.VarChar(20), normalizedFilter)
    .input('TargetDateStr', sql.VarChar(10), targetDateStr)
    .input('PaymentMode', sql.VarChar(30), paymentMode)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('SortBy', sql.VarChar(20), sortBy)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT Id, CreatedOn, OrderId, ProductTitle, ProductId, ProductSize, ProductColor,
              ProductQuantity, ProductedIDGrouping, ProductTotalQuantity, CustomerName,
              CustomerEmail, CustomerPhone, Amount, PaymentMode, PaymentStatus, Message,
              TotalDeliveryCharges, TotalAmount, ProductOwnerEmailId, DeliveryCustomerName,
              DeliveryCustomerHouseNo, DeliveryCustomerCity, DeliveryCustomerDistrictname,
              DeliveryCustomerdeliveryState, DeliveryCustomerdeliveryCountry,
              DeliveryCustomerpincode, PackingStatus, PackingDate, OrderVerification, OrderSendDate,
              COUNT_BIG(1) OVER() AS TotalCount
       FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
       ${whereSql}
       ORDER BY
         CASE WHEN @SortBy = 'amount_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalAmount), 0) END DESC,
         CASE WHEN @SortBy = 'amount_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), TotalAmount), 0) END ASC,
         CASE WHEN @SortBy = 'oldest' THEN CreatedOn END ASC,
         CreatedOn DESC, Id DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );

  const rows = res.recordset || [];
  let totalRecords = Number(rows[0]?.TotalCount || 0);
  if (rows.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(50), ownerEmail.slice(0, 50))
      .input('Filter', sql.VarChar(20), normalizedFilter)
      .input('TargetDateStr', sql.VarChar(10), targetDateStr)
      .input('PaymentMode', sql.VarChar(30), paymentMode)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .query(
        `SELECT COUNT_BIG(1) AS TotalCount
         FROM dbo.OrderPaymentsConfirmation WITH (NOLOCK)
         ${whereSql};`
      );
    totalRecords = Number(cntRes.recordset?.[0]?.TotalCount || 0);
  }
  return { rows, totalRecords };
}

async function updateSellerOrderPacking(ownerEmail, orderId, packingStatus, itemId) {
  const pool = await ensureConnected('cart');
  const nextPackingDate = packingStatus === 'Packed' ? formatSqlPackingDate(new Date()) : null;
  const req = pool
    .request()
    .input('OrderId', sql.NVarChar(50), orderId)
    .input('OwnerEmail', sql.NVarChar(50), ownerEmail.slice(0, 50))
    .input('PackingStatus', sql.VarChar(50), packingStatus)
    .input('PackingDate', sql.VarChar(50), nextPackingDate);

  let idClause = '';
  if (itemId !== undefined && itemId !== null) {
    req.input('ItemId', sql.Int, itemId);
    idClause = ' AND Id = @ItemId';
  }

  const res = await req.query(
    `UPDATE dbo.OrderPaymentsConfirmation
     SET PackingStatus = @PackingStatus,
         PackingDate = @PackingDate
     WHERE LTRIM(RTRIM(OrderId)) = LTRIM(RTRIM(@OrderId))
       AND LTRIM(RTRIM(ProductOwnerEmailId)) = LTRIM(RTRIM(@OwnerEmail))${idClause};`
  );
  return {
    rowsAffected: Number(res.rowsAffected?.[0] || 0),
    packingStatus,
    packingDate: nextPackingDate,
  };
}

module.exports = {
  getSellerDashboardData,
  listSellerProductsPaged,
  listAllMainProductsPaged,
  getSellerProductDetailRaw,
  createApparelProduct,
  createElectronicsProduct,
  updateApparelProduct,
  updateElectronicsProduct,
  setSellerProductActive,
  deleteSellerProduct,
  uploadProductImageSlot,
  clearProductImageSlot,
  listSellerOrdersPaged,
  updateSellerOrderPacking,
  getSellerProfileDetails,
};
