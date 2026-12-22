const { ensureConnected, sql } = require('../config/database');
const { SEGMENT_CONFIG, resolveSegmentByCategoryId } = require('../utils/categoryPrefix');

async function fetchHomeSegmentRows(pool, tableName) {
  const res = await pool.request().query(
    `WITH Ranked AS (
       SELECT CategoryID, CategoryName, ProductName, BrandName, Gender, Pattern, Style,
              Price, Discount, FinalPrice,
              ROW_NUMBER() OVER (
                PARTITION BY RTRIM(LTRIM(ISNULL(CategoryName, ''))), RTRIM(LTRIM(ISNULL(ProductName, '')))
                ORDER BY CategoryID DESC
              ) AS rn
       FROM dbo.[${tableName}] WITH (NOLOCK)
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) = 'YES'
     )
     SELECT TOP 24 CategoryID, CategoryName, ProductName, BrandName, Gender, Pattern, Style,
            Price, Discount, FinalPrice
     FROM Ranked
     ORDER BY rn ASC, CategoryID DESC;`
  );
  return res.recordset || [];
}

async function getHomeRawFeeds() {
  const [mainPool, elecPool] = await Promise.all([
    ensureConnected('main'),
    ensureConnected('electronics'),
  ]);

  // Fast metadata-only queries (200-360ms parallel vs legacy XML-Base64 SPs that can stall 20s+);
  // actual image binaries load lazily via GET /api/v1/products/:id/images/1 with in-memory LRU cache.
  const [girlsRows, womensRows, boysRows, mensRows, elecRes] = await Promise.all([
    fetchHomeSegmentRows(mainPool, SEGMENT_CONFIG.girls.productTable),
    fetchHomeSegmentRows(mainPool, SEGMENT_CONFIG.womens.productTable),
    fetchHomeSegmentRows(mainPool, SEGMENT_CONFIG.boys.productTable),
    fetchHomeSegmentRows(mainPool, SEGMENT_CONFIG.mens.productTable),
    elecPool.request().query(
      `SELECT TOP 8 CategoryID, CategotyType, ProductName, BrandName, Color, ProductList, ProductType,
              FinalPrice, MRPPrice, Discount, TotalStock, IsAvailable
       FROM dbo.ElectronicsProducts
       WHERE IsActive = 'Yes'
       ORDER BY Id DESC;`
    ),
  ]);

  const electronicsRows = elecRes.recordset || [];

  return {
    bento: {
      girls: girlsRows,
      womens: womensRows,
      boys: boysRows,
      mens: mensRows,
    },
    carousels: {
      girls: girlsRows,
      womens: womensRows,
      boys: boysRows,
      mens: mensRows,
      electronics: electronicsRows,
    },
  };
}

async function getSegmentProducts({
  segmentCfg,
  categoryName,
  gender,
  productName,
  productList,
  search,
  brandName,
  color,
  minPrice,
  maxPrice,
  inStockOnly,
  sortBy = 'newest',
  page = 1,
  pageSize = 20,
}) {
  const filter = (categoryName || productName || productList || '').trim() || null;
  const searchPattern = search && String(search).trim() ? `%${String(search).trim()}%` : null;
  const brandPattern = brandName && String(brandName).trim() ? `%${String(brandName).trim()}%` : null;
  const colorPattern = color && String(color).trim() ? `%${String(color).trim()}%` : null;
  const minP = minPrice !== undefined && minPrice !== null && minPrice !== '' ? Number(minPrice) : null;
  const maxP = maxPrice !== undefined && maxPrice !== null && maxPrice !== '' ? Number(maxPrice) : null;
  const stockFlag = inStockOnly ? 1 : 0;
  const offset = (page - 1) * pageSize;

  if (segmentCfg.segment === 'electronics') {
    const pool = await ensureConnected('electronics');
    const res = await pool
      .request()
      .input('Filter', sql.NVarChar(150), filter)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('BrandPattern', sql.NVarChar(150), brandPattern)
      .input('ColorPattern', sql.NVarChar(100), colorPattern)
      .input('MinPrice', sql.Decimal(18, 2), minP)
      .input('MaxPrice', sql.Decimal(18, 2), maxP)
      .input('InStockOnly', sql.Bit, stockFlag)
      .input('SortBy', sql.VarChar(20), String(sortBy || 'newest'))
      .input('Offset', sql.Int, offset)
      .input('PageSize', sql.Int, pageSize)
      .query(
        `SELECT CategoryID, CategotyType, ProductName, BrandName, Color, ProductList, ProductType,
                FinalPrice, MRPPrice, Discount, TotalStock, IsAvailable,
                COUNT_BIG(1) OVER() AS TotalRecords
         FROM dbo.ElectronicsProducts WITH (NOLOCK)
         WHERE IsActive = 'Yes'
           AND (@Filter IS NULL OR CategotyType = @Filter OR ProductList = @Filter OR ProductType = @Filter)
           AND (@SearchPattern IS NULL OR (
             ProductName LIKE @SearchPattern OR
             ISNULL(BrandName, '') LIKE @SearchPattern OR
             ISNULL(CategotyType, '') LIKE @SearchPattern OR
             ISNULL(ProductList, '') LIKE @SearchPattern OR
             ISNULL(ProductType, '') LIKE @SearchPattern OR
             ISNULL(ModelName, '') LIKE @SearchPattern OR
             CategoryID LIKE @SearchPattern
           ))
           AND (@BrandPattern IS NULL OR ISNULL(BrandName, '') LIKE @BrandPattern)
           AND (@ColorPattern IS NULL OR ISNULL(Color, '') LIKE @ColorPattern)
           AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) >= @MinPrice)
           AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) <= @MaxPrice)
           AND (@InStockOnly = 0 OR ISNULL(TRY_CONVERT(INT, TotalStock), 0) > 0)
         ORDER BY
           CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END ASC,
           CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END DESC,
           CASE WHEN @SortBy = 'discount_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) END DESC,
           CASE WHEN @SortBy = 'name_asc' THEN ProductName END ASC,
           CASE WHEN @SortBy = 'oldest' THEN Id END ASC,
           Id DESC
         OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
      );
    const rows = res.recordset || [];
    let totalRecords = Number(rows[0]?.TotalRecords || 0);
    if (rows.length === 0 && offset > 0) {
      const cntRes = await pool
        .request()
        .input('Filter', sql.NVarChar(150), filter)
        .input('SearchPattern', sql.NVarChar(150), searchPattern)
        .input('BrandPattern', sql.NVarChar(150), brandPattern)
        .input('ColorPattern', sql.NVarChar(100), colorPattern)
        .input('MinPrice', sql.Decimal(18, 2), minP)
        .input('MaxPrice', sql.Decimal(18, 2), maxP)
        .input('InStockOnly', sql.Bit, stockFlag)
        .query(
          `SELECT COUNT_BIG(1) AS TotalRecords
           FROM dbo.ElectronicsProducts WITH (NOLOCK)
           WHERE IsActive = 'Yes'
             AND (@Filter IS NULL OR CategotyType = @Filter OR ProductList = @Filter OR ProductType = @Filter)
             AND (@SearchPattern IS NULL OR (
               ProductName LIKE @SearchPattern OR
               ISNULL(BrandName, '') LIKE @SearchPattern OR
               ISNULL(CategotyType, '') LIKE @SearchPattern OR
               ISNULL(ProductList, '') LIKE @SearchPattern OR
               ISNULL(ProductType, '') LIKE @SearchPattern OR
               ISNULL(ModelName, '') LIKE @SearchPattern OR
               CategoryID LIKE @SearchPattern
             ))
             AND (@BrandPattern IS NULL OR ISNULL(BrandName, '') LIKE @BrandPattern)
             AND (@ColorPattern IS NULL OR ISNULL(Color, '') LIKE @ColorPattern)
             AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) >= @MinPrice)
             AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) <= @MaxPrice)
             AND (@InStockOnly = 0 OR ISNULL(TRY_CONVERT(INT, TotalStock), 0) > 0);`
        );
      totalRecords = Number(cntRes.recordset?.[0]?.TotalRecords || 0);
    }
    return { rows, totalRecords };
  }

  const pool = await ensureConnected('main');
  const genderFilter = (gender || '').trim() || null;
  const tableName = SEGMENT_CONFIG[segmentCfg.segment].productTable;
  const res = await pool
    .request()
    .input('Filter', sql.NVarChar(200), filter)
    .input('Gender', sql.NVarChar(20), genderFilter)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('BrandPattern', sql.NVarChar(150), brandPattern)
    .input('ColorPattern', sql.NVarChar(100), colorPattern)
    .input('MinPrice', sql.Decimal(18, 2), minP)
    .input('MaxPrice', sql.Decimal(18, 2), maxP)
    .input('InStockOnly', sql.Bit, stockFlag)
    .input('SortBy', sql.VarChar(20), String(sortBy || 'newest'))
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Size, Pattern, Style,
              Price, Discount, FinalPrice, Gender, TotalStock, IsAvailable,
              COUNT_BIG(1) OVER() AS TotalRecords
       FROM dbo.[${tableName}] WITH (NOLOCK)
       WHERE IsActive = 'Yes'
         AND (@Filter IS NULL OR CategoryName = @Filter OR ProductName = @Filter)
         AND (@Gender IS NULL OR Gender = @Gender)
         AND (@SearchPattern IS NULL OR (
           ProductName LIKE @SearchPattern OR
           ISNULL(CategoryName, '') LIKE @SearchPattern OR
           ISNULL(BrandName, '') LIKE @SearchPattern OR
           ISNULL(Color, '') LIKE @SearchPattern OR
           ISNULL(Pattern, '') LIKE @SearchPattern OR
           ISNULL(Style, '') LIKE @SearchPattern OR
           CategoryID LIKE @SearchPattern
         ))
         AND (@BrandPattern IS NULL OR ISNULL(BrandName, '') LIKE @BrandPattern)
         AND (@ColorPattern IS NULL OR ISNULL(Color, '') LIKE @ColorPattern)
         AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) >= @MinPrice)
         AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) <= @MaxPrice)
         AND (@InStockOnly = 0 OR ISNULL(TotalStock, 0) > 0)
       ORDER BY
         CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END ASC,
         CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END DESC,
         CASE WHEN @SortBy = 'discount_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) END DESC,
         CASE WHEN @SortBy = 'name_asc' THEN ProductName END ASC,
         CASE WHEN @SortBy = 'oldest' THEN CategoryID END ASC,
         CategoryID DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );

  const rows = res.recordset || [];
  let totalRecords = Number(rows[0]?.TotalRecords || 0);
  if (rows.length === 0 && offset > 0) {
    const cntRes = await pool
      .request()
      .input('Filter', sql.NVarChar(200), filter)
      .input('Gender', sql.NVarChar(20), genderFilter)
      .input('SearchPattern', sql.NVarChar(150), searchPattern)
      .input('BrandPattern', sql.NVarChar(150), brandPattern)
      .input('ColorPattern', sql.NVarChar(100), colorPattern)
      .input('MinPrice', sql.Decimal(18, 2), minP)
      .input('MaxPrice', sql.Decimal(18, 2), maxP)
      .input('InStockOnly', sql.Bit, stockFlag)
      .query(
        `SELECT COUNT_BIG(1) AS TotalRecords
         FROM dbo.[${tableName}] WITH (NOLOCK)
         WHERE IsActive = 'Yes'
           AND (@Filter IS NULL OR CategoryName = @Filter OR ProductName = @Filter)
           AND (@Gender IS NULL OR Gender = @Gender)
           AND (@SearchPattern IS NULL OR (
             ProductName LIKE @SearchPattern OR
             ISNULL(CategoryName, '') LIKE @SearchPattern OR
             ISNULL(BrandName, '') LIKE @SearchPattern OR
             ISNULL(Color, '') LIKE @SearchPattern OR
             ISNULL(Pattern, '') LIKE @SearchPattern OR
             ISNULL(Style, '') LIKE @SearchPattern OR
             CategoryID LIKE @SearchPattern
           ))
           AND (@BrandPattern IS NULL OR ISNULL(BrandName, '') LIKE @BrandPattern)
           AND (@ColorPattern IS NULL OR ISNULL(Color, '') LIKE @ColorPattern)
           AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) >= @MinPrice)
           AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) <= @MaxPrice)
           AND (@InStockOnly = 0 OR ISNULL(TotalStock, 0) > 0);`
      );
    totalRecords = Number(cntRes.recordset?.[0]?.TotalRecords || 0);
  }

  return { rows, totalRecords };
}

async function getProductDetailRaw(segmentCfg, categoryId) {
  const pool = await ensureConnected(segmentCfg.database);

  // Use a fast parameterized metadata query + boolean image-presence flags instead of
  // legacy SQL XQuery Base64 conversion in SP_Get*ProductsByCategory (which can time out on multi-image rows),
  // while streaming actual VARBINARY bytes lazily per slot via /images/:slot.
  const prodTable = segmentCfg.productTable;
  const imgTable = segmentCfg.imageTable;

  if (segmentCfg.segment === 'electronics') {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(20), categoryId)
      .query(
        `SELECT TOP 1 p.Id, p.CreatedDate, p.CategoryID, p.CategotyType, p.ProductName, p.BrandName,
                p.Color, p.ModelNumber, p.ModelName, p.BoxContents, p.AgeRange, p.Country,
                p.NumberofItems, p.Manufacturer, p.Packer, p.ItemWeight,
                p.HeadphonesEarPlacement, p.WarrantyDescription, p.HeadphoneFormFactor,
                p.EarpieceShape, p.ControlType, p.ControlMethod, p.BatteryCharge, p.BatteryAverage,
                p.NoiseControl, p.FrequencyRange, p.AudioDriverType, p.AudioDriverSize,
                p.HeadphoneJack, p.NetworkConnectivityTechnology, p.WirelessTechnologyType,
                p.BluetoothRange, p.BluetoothVersion, p.SoundMode, p.OutputPower,
                p.LoudSpeakerFrequencyRange, p.Description, p.MRPPrice, p.FinalPrice,
                p.Discount, p.IsAvailable, p.TotalStock, p.OwnerEmailID, p.ProductList,
                p.ProductType, p.IsActive,
                ISNULL(imgs.hasImg1, 0) AS hasImg1,
                ISNULL(imgs.hasImg2, 0) AS hasImg2,
                ISNULL(imgs.hasImg3, 0) AS hasImg3,
                ISNULL(imgs.hasImg4, 0) AS hasImg4,
                ISNULL(imgs.hasImg5, 0) AS hasImg5
         FROM dbo.[${prodTable}] p
         OUTER APPLY (
           SELECT
             MAX(CASE WHEN DATALENGTH(img.Img1) > 0 THEN 1 ELSE 0 END) AS hasImg1,
             MAX(CASE WHEN DATALENGTH(img.Img2) > 0 THEN 1 ELSE 0 END) AS hasImg2,
             MAX(CASE WHEN DATALENGTH(img.Img3) > 0 THEN 1 ELSE 0 END) AS hasImg3,
             MAX(CASE WHEN DATALENGTH(img.Img4) > 0 THEN 1 ELSE 0 END) AS hasImg4,
             MAX(CASE WHEN DATALENGTH(img.Img5) > 0 THEN 1 ELSE 0 END) AS hasImg5
           FROM dbo.[${imgTable}] img WITH (NOLOCK)
           WHERE LTRIM(RTRIM(img.CategoryID)) = LTRIM(RTRIM(p.CategoryID))
         ) imgs
         WHERE LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND UPPER(LTRIM(RTRIM(ISNULL(p.IsActive, '')))) <> 'DELETED'
         ORDER BY p.Id DESC;`
      );
    return res.recordset?.[0] || null;
  }

  try {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(20), categoryId)
      .query(
        `SELECT TOP 1
                p.CategoryID, p.CategoryName, p.ProductName, p.BrandName, p.Material, p.Color,
                p.Size, p.Pattern, p.Style, p.Price, p.Discount, p.FinalPrice, p.IsAvailable,
                p.DateAdded, p.Description, p.IsActive, p.Gender, p.FitType, p.PantLength,
                p.Sleevetype, p.Neckstyle, p.Closuretype, p.ProductID, p.OwnerEmailId,
                p.Manufacturer, p.Packer, p.ItemWeight, p.IncludedComponents, p.GenericName,
                p.XSSize, p.SSize, p.MSize, p.LSize, p.XLSize, p.XXLSize, p.XXXLSize, p.XXXXLSize,
                p.StockQuantityForXSMALL, p.StockQuantityForSMALL, p.StockQuantityForMEDIUM,
                p.StockQuantityForLARGE, p.StockQuantityForXTRALARGE,
                p.StockQuantityFor2EXTRALARGE, p.StockQuantityFor3EXTRALARGE,
                p.StockQuantityFor4EXTRALARGE,
                ISNULL(imgs.hasImg1, 0) AS hasImg1,
                ISNULL(imgs.hasImg2, 0) AS hasImg2,
                ISNULL(imgs.hasImg3, 0) AS hasImg3,
                ISNULL(imgs.hasImg4, 0) AS hasImg4,
                ISNULL(imgs.hasImg5, 0) AS hasImg5
         FROM dbo.[${prodTable}] p
         OUTER APPLY (
           SELECT
             MAX(CASE WHEN DATALENGTH(img.img1) > 0 THEN 1 ELSE 0 END) AS hasImg1,
             MAX(CASE WHEN DATALENGTH(img.img2) > 0 THEN 1 ELSE 0 END) AS hasImg2,
             MAX(CASE WHEN DATALENGTH(img.img3) > 0 THEN 1 ELSE 0 END) AS hasImg3,
             MAX(CASE WHEN DATALENGTH(img.img4) > 0 THEN 1 ELSE 0 END) AS hasImg4,
             MAX(CASE WHEN DATALENGTH(img.img5) > 0 THEN 1 ELSE 0 END) AS hasImg5
           FROM dbo.[${imgTable}] img WITH (NOLOCK)
           WHERE LTRIM(RTRIM(img.CategoryID)) = LTRIM(RTRIM(p.CategoryID))
         ) imgs
         WHERE p.IsActive = 'Yes' AND LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID));`
      );
    return res.recordset?.[0] || null;
  } catch (err) {
    if (err?.number !== 208) throw err;
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(20), categoryId)
      .query(
        `SELECT TOP 1
                p.CategoryID, p.CategoryName, p.ProductName, p.BrandName, p.Material, p.Color,
                p.Size, p.Pattern, p.Style, p.Price, p.Discount, p.FinalPrice, p.IsAvailable,
                p.DateAdded, p.Description, p.IsActive, p.Gender, p.FitType, p.PantLength,
                p.Sleevetype, p.Neckstyle, p.Closuretype, p.ProductID, p.OwnerEmailId,
                p.Manufacturer, p.Packer, p.ItemWeight, p.IncludedComponents, p.GenericName,
                p.XSSize, p.SSize, p.MSize, p.LSize, p.XLSize, p.XXLSize, p.XXXLSize, p.XXXXLSize,
                p.StockQuantityForXSMALL, p.StockQuantityForSMALL, p.StockQuantityForMEDIUM,
                p.StockQuantityForLARGE, p.StockQuantityForXTRALARGE,
                p.StockQuantityFor2EXTRALARGE, p.StockQuantityFor3EXTRALARGE,
                p.StockQuantityFor4EXTRALARGE,
                0 AS hasImg1, 0 AS hasImg2, 0 AS hasImg3, 0 AS hasImg4, 0 AS hasImg5
         FROM dbo.[${prodTable}] p
         WHERE p.IsActive = 'Yes' AND LTRIM(RTRIM(p.CategoryID)) = LTRIM(RTRIM(@CategoryID));`
      );
    return res.recordset?.[0] || null;
  }
}

async function getProductImageBinaryBySlot(segmentCfg, categoryId, slot) {
  const pool = await ensureConnected(segmentCfg.database);
  const safeSlot = Number(slot);
  if (![1, 2, 3, 4, 5].includes(safeSlot)) return null;

  if (safeSlot === 1) {
    const spName =
      segmentCfg.database === 'electronics' ? 'dbo.SP_GetElecronicsImage' : 'dbo.SP_GetCartImage';
    try {
      const res = await pool.request().input('CategoryID', sql.VarChar(50), categoryId).execute(spName);
      const row = res.recordset?.[0];
      return row ? row.img1 || row.Img1 || null : null;
    } catch (err) {
      if (err?.number !== 2812 && err?.number !== 208) throw err;
    }
  }

  // Strictly validated integer slot (1..5); column prefix differs only by casing (img vs Img)
  const colName = segmentCfg.segment === 'electronics' ? `Img${safeSlot}` : `img${safeSlot}`;
  const imgTable = segmentCfg.imageTable;
  try {
    const res = await pool
      .request()
      .input('CategoryID', sql.VarChar(50), categoryId)
      .query(
        `SELECT TOP 1 [${colName}] AS imgData
         FROM dbo.[${imgTable}] WITH (NOLOCK)
         WHERE LTRIM(RTRIM(CategoryID)) = LTRIM(RTRIM(@CategoryID))
           AND [${colName}] IS NOT NULL
           AND DATALENGTH([${colName}]) > 0;`
      );
    return res.recordset?.[0]?.imgData || null;
  } catch (err) {
    if (err?.number === 208) return null;
    throw err;
  }
}

async function getSlotOneImagesBatch(categoryIds = []) {
  const uniqueIds = Array.from(
    new Set(
      (categoryIds || [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  const outMap = new Map();
  if (!uniqueIds.length) return outMap;

  const grouped = new Map();
  for (const id of uniqueIds) {
    const cfg = resolveSegmentByCategoryId(id);
    if (!cfg) continue;
    const key = `${cfg.database}|${cfg.imageTable}|${cfg.segment === 'electronics' ? 'Img1' : 'img1'}`;
    if (!grouped.has(key)) {
      grouped.set(key, { database: cfg.database, imageTable: cfg.imageTable, colName: cfg.segment === 'electronics' ? 'Img1' : 'img1', ids: [] });
    }
    grouped.get(key).ids.push(id);
  }

  const sortedEntries = Array.from(grouped.values());
  for (const { database, imageTable, colName, ids } of sortedEntries) {
    const pool = await ensureConnected(database);
    // Run small chunks of 3 sequentially (no DATALENGTH scan) so msnodesqlv8 LOB reads stay lightweight and never starve SQL Server memory
    for (let start = 0; start < ids.length; start += 3) {
      const chunk = ids.slice(start, start + 3);
      const req = pool.request();
      const placeholders = chunk.map((id, i) => {
        const p = `Id${String(i).padStart(2, '0')}`;
        req.input(p, sql.VarChar(50), id);
        return `@${p}`;
      });
      try {
        const res = await req.query(
          `SELECT CategoryID, [${colName}] AS imgData
           FROM dbo.[${imageTable}] WITH (NOLOCK)
           WHERE CategoryID IN (${placeholders.join(', ')})
             AND [${colName}] IS NOT NULL;`
        );
        for (const row of res.recordset || []) {
          const key = String(row.CategoryID || '').trim().toUpperCase();
          if (key && row.imgData && !outMap.has(key)) {
            outMap.set(key, row.imgData);
          }
        }
      } catch (err) {
        if (err?.number === 208) break;
        throw err;
      }
    }
  }

  return outMap;
}

async function searchApparel(query, filters = {}) {
  const pool = await ensureConnected('main');
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const targetSegment = filters.segment && ['womens', 'mens', 'girls', 'boys'].includes(filters.segment)
    ? filters.segment
    : null;
  const searchPattern = `%${trimmed}%`;
  const categoryName = filters.categoryName && String(filters.categoryName).trim()
    ? String(filters.categoryName).trim()
    : null;
  const minPrice = filters.minPrice !== undefined && filters.minPrice !== null ? Number(filters.minPrice) : null;
  const maxPrice = filters.maxPrice !== undefined && filters.maxPrice !== null ? Number(filters.maxPrice) : null;
  const inStockOnly = filters.inStockOnly ? 1 : 0;
  const sortBy = String(filters.sortBy || 'relevance');
  const page = Number(filters.page || 1);
  const pageSize = Number(filters.pageSize || 100);
  const offset = (page - 1) * pageSize;

  // Lightweight metadata-only parameterized query across apparel tables (avoids transferring heavy img1 BLOBs)
  const req = pool
    .request()
    .input('SegmentFilter', sql.VarChar(20), targetSegment)
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('CategoryName', sql.NVarChar(200), categoryName)
    .input('MinPrice', sql.Decimal(18, 2), minPrice)
    .input('MaxPrice', sql.Decimal(18, 2), maxPrice)
    .input('InStockOnly', sql.Bit, inStockOnly)
    .input('SortBy', sql.VarChar(20), sortBy)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize);

  const unionSql = `
    SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Gender, Pattern, Style,
           Price, Discount, FinalPrice, TotalStock, 'womens' AS SegKey
    FROM dbo.InsertProductListforWoMens WITH (NOLOCK)
    WHERE IsActive = 'Yes' AND (@SegmentFilter IS NULL OR @SegmentFilter = 'womens')
    UNION ALL
    SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Gender, Pattern, Style,
           Price, Discount, FinalPrice, TotalStock, 'mens' AS SegKey
    FROM dbo.InsertProductListforMens WITH (NOLOCK)
    WHERE IsActive = 'Yes' AND (@SegmentFilter IS NULL OR @SegmentFilter = 'mens')
    UNION ALL
    SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Gender, Pattern, Style,
           Price, Discount, FinalPrice, TotalStock, 'girls' AS SegKey
    FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK)
    WHERE IsActive = 'Yes' AND (@SegmentFilter IS NULL OR @SegmentFilter = 'girls')
    UNION ALL
    SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Gender, Pattern, Style,
           Price, Discount, FinalPrice, TotalStock, 'boys' AS SegKey
    FROM dbo.InsertProductListforMalesKids WITH (NOLOCK)
    WHERE IsActive = 'Yes' AND (@SegmentFilter IS NULL OR @SegmentFilter = 'boys')
  `;

  const res = await req.query(
    `;WITH Matches AS (
       SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Gender, Pattern, Style,
              Price, Discount, FinalPrice, TotalStock, SegKey
       FROM (${unionSql}) U
       WHERE (
         U.ProductName LIKE @SearchPattern OR
         ISNULL(U.CategoryName, '') LIKE @SearchPattern OR
         ISNULL(U.BrandName, '') LIKE @SearchPattern OR
         ISNULL(U.Color, '') LIKE @SearchPattern OR
         ISNULL(U.Pattern, '') LIKE @SearchPattern OR
         ISNULL(U.Style, '') LIKE @SearchPattern OR
         U.CategoryID LIKE @SearchPattern
       )
       AND (@CategoryName IS NULL OR U.CategoryName = @CategoryName OR U.ProductName = @CategoryName)
       AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), U.FinalPrice), 0) >= @MinPrice)
       AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), U.FinalPrice), 0) <= @MaxPrice)
       AND (@InStockOnly = 0 OR ISNULL(U.TotalStock, 0) > 0)
     )
     SELECT *, COUNT_BIG(1) OVER() AS TotalRecords
     FROM Matches
     ORDER BY
       CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END ASC,
       CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END DESC,
       CASE WHEN @SortBy = 'discount_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) END DESC,
       CASE WHEN @SortBy = 'relevance' AND ProductName LIKE @SearchPattern THEN 0 ELSE 1 END ASC,
       CategoryID DESC
     OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
  );
  const rows = res.recordset || [];
  if (rows.length > 0 || filters.returnPaged || filters.disableTypoFallback) {
    return filters.returnPaged
      ? { rows, totalRecords: Number(rows[0]?.TotalRecords || 0) }
      : rows;
  }

  // Lightweight metadata typo fallback using SearchKeywords (avoids slow image-cursor SP usp_Ecommerce_DeepSearch)
  const kwRes = await pool
    .request()
    .input('SearchText', sql.NVarChar(100), trimmed)
    .query(
      `SELECT TOP 1 Keyword
       FROM dbo.SearchKeywords WITH (NOLOCK)
       WHERE DIFFERENCE(Keyword, @SearchText) >= 3
       ORDER BY DIFFERENCE(Keyword, @SearchText) DESC, ABS(LEN(Keyword) - LEN(@SearchText)) ASC;`
    );
  const corrected = kwRes.recordset?.[0]?.Keyword;
  if (!corrected || corrected.toLowerCase() === trimmed.toLowerCase()) {
    return filters.returnPaged ? { rows: [], totalRecords: 0 } : [];
  }
  return searchApparel(corrected, {
    ...filters,
    disableTypoFallback: true,
    returnPaged: Boolean(filters.returnPaged),
  });
}

async function searchElectronics(query, filters = {}) {
  const pool = await ensureConnected('electronics');
  const trimmed = String(query || '').trim();
  if (!trimmed) return filters.returnPaged ? { rows: [], totalRecords: 0 } : [];

  const searchPattern = `%${trimmed}%`;
  const searchCleanPattern = `%${trimmed.toLowerCase().replace(/\s+/g, '')}%`;
  const categoryName = filters.categoryName && String(filters.categoryName).trim()
    ? String(filters.categoryName).trim()
    : null;
  const minPrice = filters.minPrice !== undefined && filters.minPrice !== null ? Number(filters.minPrice) : null;
  const maxPrice = filters.maxPrice !== undefined && filters.maxPrice !== null ? Number(filters.maxPrice) : null;
  const inStockOnly = filters.inStockOnly ? 1 : 0;
  const sortBy = String(filters.sortBy || 'relevance');
  const page = Number(filters.page || 1);
  const pageSize = Number(filters.pageSize || 100);
  const offset = (page - 1) * pageSize;

  const res = await pool
    .request()
    .input('SearchPattern', sql.NVarChar(150), searchPattern)
    .input('SearchCleanPattern', sql.NVarChar(150), searchCleanPattern)
    .input('CategoryName', sql.NVarChar(200), categoryName)
    .input('MinPrice', sql.Decimal(18, 2), minPrice)
    .input('MaxPrice', sql.Decimal(18, 2), maxPrice)
    .input('InStockOnly', sql.Bit, inStockOnly)
    .input('SortBy', sql.VarChar(20), sortBy)
    .input('Offset', sql.Int, offset)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT CategoryID, CategotyType, ProductName, BrandName, Color, ProductList, ProductType,
              MRPPrice, FinalPrice, Discount, TotalStock, IsAvailable,
              COUNT_BIG(1) OVER() AS TotalRecords
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE IsActive = 'Yes'
         AND (
           ProductName LIKE @SearchPattern OR
           ISNULL(NormalizeProductName, '') LIKE @SearchCleanPattern OR
           ISNULL(BrandName, '') LIKE @SearchPattern OR
           ISNULL(CategotyType, '') LIKE @SearchPattern OR
           ISNULL(ProductList, '') LIKE @SearchPattern OR
           ISNULL(ProductType, '') LIKE @SearchPattern OR
           ISNULL(ModelName, '') LIKE @SearchPattern OR
           CategoryID LIKE @SearchPattern
         )
         AND (@CategoryName IS NULL OR CategotyType = @CategoryName OR ProductList = @CategoryName OR ProductType = @CategoryName)
         AND (@MinPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) >= @MinPrice)
         AND (@MaxPrice IS NULL OR ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) <= @MaxPrice)
         AND (@InStockOnly = 0 OR ISNULL(TRY_CONVERT(INT, TotalStock), 0) > 0)
       ORDER BY
         CASE WHEN @SortBy = 'price_asc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END ASC,
         CASE WHEN @SortBy = 'price_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), FinalPrice), 0) END DESC,
         CASE WHEN @SortBy = 'discount_desc' THEN ISNULL(TRY_CONVERT(DECIMAL(18, 2), Discount), 0) END DESC,
         CASE WHEN @SortBy = 'relevance' AND ProductName LIKE @SearchPattern THEN 0 ELSE 1 END ASC,
         Id DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );
  const rows = res.recordset || [];
  return filters.returnPaged
    ? { rows, totalRecords: Number(rows[0]?.TotalRecords || 0) }
    : rows;
}

async function insertBrowseHistory(mobileNo, categoryId) {
  const pool = await ensureConnected('cart');
  await pool
    .request()
    .input('UserId', sql.VarChar(25), mobileNo.slice(0, 25))
    .input('CategoryID', sql.VarChar(25), categoryId.slice(0, 25))
    .execute('dbo.sp_InsertProductViewHistory');
}

async function getBrowseHistoryCategoryIds(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('UserId', sql.VarChar(15), mobileNo.slice(0, 15))
    .execute('dbo.usp_GetBrowseHistoryCategoryIDs');
  return (res.recordset || []).map((r) => r.CategoryID).filter(Boolean);
}

async function getApparelByCategoryIdList(categoryIds) {
  if (!categoryIds.length) return [];
  const pool = await ensureConnected('main');
  const tvp = new sql.Table('dbo.CategoryIDList');
  tvp.columns.add('CategoryID', sql.VarChar(20), { nullable: false });
  for (const id of categoryIds) {
    tvp.rows.add(id.slice(0, 20));
  }
  const res = await pool.request().input('CategoryIDs', tvp).execute('dbo.usp_GetProductByCategoryID');
  return res.recordset || [];
}

const LOOKUP_QUERIES = {
  color: {
    db: 'main',
    sql: 'SELECT id, ColorName AS label, CAST(ColorId AS VARCHAR(20)) AS code FROM dbo.Color ORDER BY ColorName ASC',
  },
  material: {
    db: 'main',
    sql: 'SELECT id, DressMaterials AS label, CAST(Materialsid AS VARCHAR(20)) AS code FROM dbo.Materials ORDER BY DressMaterials ASC',
  },
  fittype: {
    db: 'main',
    sql: 'SELECT id, FitType AS label, Fittypeid AS code FROM dbo.FitType ORDER BY FitType ASC',
  },
  length: {
    db: 'main',
    sql: 'SELECT id, DressLength AS label, Lengthid AS code FROM dbo.Length ORDER BY DressLength ASC',
  },
  neckstyle: {
    db: 'main',
    sql: 'SELECT id, Neckstyle AS label, RTRIM(Neckstyleid) AS code FROM dbo.Neckstyle ORDER BY Neckstyle ASC',
  },
  pattern: {
    db: 'main',
    sql: 'SELECT id, DressPattern AS label, Patternid AS code FROM dbo.Pattern ORDER BY DressPattern ASC',
  },
  sleevetype: {
    db: 'main',
    sql: 'SELECT id, DressSleeveType AS label, SleeveTypeid AS code FROM dbo.SleeveType ORDER BY DressSleeveType ASC',
  },
  style: {
    db: 'main',
    sql: 'SELECT id, DressStyle AS label, Styleid AS code FROM dbo.Style ORDER BY DressStyle ASC',
  },
  closuretype: {
    db: 'main',
    sql: 'SELECT id, PantClosuretype AS label, Closuretypeid AS code FROM dbo.Closuretype ORDER BY PantClosuretype ASC',
  },
  'categories-womens': {
    db: 'main',
    sql: 'SELECT MIN(id) AS id, RTRIM(LTRIM(ProductListandName)) AS label, MIN(Productid) AS code FROM dbo.ProductListforwomens WHERE ProductListandName IS NOT NULL GROUP BY RTRIM(LTRIM(ProductListandName)) ORDER BY MIN(id) ASC',
  },
  'categories-mens': {
    db: 'main',
    sql: 'SELECT MIN(id) AS id, RTRIM(LTRIM(ProductListandName)) AS label, MIN(Productid) AS code FROM dbo.ProductListforMale WHERE ProductListandName IS NOT NULL GROUP BY RTRIM(LTRIM(ProductListandName)) ORDER BY MIN(id) ASC',
  },
  'categories-girls': {
    db: 'main',
    sql: 'SELECT MIN(id) AS id, RTRIM(LTRIM(ProductListandName)) AS label, MIN(Productid) AS code FROM dbo.ProductListforFemaleKids WHERE ProductListandName IS NOT NULL GROUP BY RTRIM(LTRIM(ProductListandName)) ORDER BY MIN(id) ASC',
  },
  'categories-boys': {
    db: 'main',
    sql: 'SELECT MIN(id) AS id, RTRIM(LTRIM(ProductListandName)) AS label, MIN(Productid) AS code FROM dbo.ProductListforMaleKids WHERE ProductListandName IS NOT NULL GROUP BY RTRIM(LTRIM(ProductListandName)) ORDER BY MIN(id) ASC',
  },
  'categories-electronics': {
    db: 'electronics',
    sql: "SELECT RTRIM(LTRIM(ProductList)) AS label, RTRIM(LTRIM(ProductList)) AS code, COUNT(1) AS count FROM dbo.ElectronicsProducts WHERE IsActive = 'Yes' AND ProductList IS NOT NULL AND RTRIM(LTRIM(ProductList)) <> '' GROUP BY RTRIM(LTRIM(ProductList)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'electronics-categories': {
    db: 'electronics',
    sql: "SELECT RTRIM(LTRIM(CategotyType)) AS label, RTRIM(LTRIM(CategotyType)) AS code, COUNT(1) AS count FROM dbo.ElectronicsProducts WHERE CategotyType IS NOT NULL AND RTRIM(LTRIM(CategotyType)) NOT IN ('', 'Select') GROUP BY RTRIM(LTRIM(CategotyType)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'electronics-product-types': {
    db: 'electronics',
    sql: "SELECT RTRIM(LTRIM(ProductType)) AS label, RTRIM(LTRIM(ProductType)) AS code, COUNT(1) AS count FROM dbo.ElectronicsProducts WHERE ProductType IS NOT NULL AND RTRIM(LTRIM(ProductType)) NOT IN ('', 'Select') GROUP BY RTRIM(LTRIM(ProductType)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'active-categories-womens': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(ProductName)) AS label, RTRIM(LTRIM(ProductName)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforWoMens WHERE IsActive = 'Yes' AND ProductName IS NOT NULL AND RTRIM(LTRIM(ProductName)) <> '' GROUP BY RTRIM(LTRIM(ProductName)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'active-categories-mens': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(ProductName)) AS label, RTRIM(LTRIM(ProductName)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforMens WHERE IsActive = 'Yes' AND ProductName IS NOT NULL AND RTRIM(LTRIM(ProductName)) <> '' GROUP BY RTRIM(LTRIM(ProductName)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'active-categories-girls': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(ProductName)) AS label, RTRIM(LTRIM(ProductName)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforFemaleKids WHERE IsActive = 'Yes' AND ProductName IS NOT NULL AND RTRIM(LTRIM(ProductName)) <> '' GROUP BY RTRIM(LTRIM(ProductName)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'active-categories-boys': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(ProductName)) AS label, RTRIM(LTRIM(ProductName)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforMalesKids WHERE IsActive = 'Yes' AND ProductName IS NOT NULL AND RTRIM(LTRIM(ProductName)) <> '' GROUP BY RTRIM(LTRIM(ProductName)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'active-categories-electronics': {
    db: 'electronics',
    sql: "SELECT RTRIM(LTRIM(ProductList)) AS label, RTRIM(LTRIM(ProductList)) AS code, COUNT(1) AS count FROM dbo.ElectronicsProducts WHERE IsActive = 'Yes' AND ProductList IS NOT NULL AND RTRIM(LTRIM(ProductList)) <> '' GROUP BY RTRIM(LTRIM(ProductList)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'size-womens': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(Size)) AS label, RTRIM(LTRIM(Size)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforWoMens WITH (NOLOCK) WHERE Size IS NOT NULL AND RTRIM(LTRIM(Size)) <> '' GROUP BY RTRIM(LTRIM(Size)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'size-mens': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(Size)) AS label, RTRIM(LTRIM(Size)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforMens WITH (NOLOCK) WHERE Size IS NOT NULL AND RTRIM(LTRIM(Size)) <> '' GROUP BY RTRIM(LTRIM(Size)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'size-girls': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(Size)) AS label, RTRIM(LTRIM(Size)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforFemaleKids WITH (NOLOCK) WHERE Size IS NOT NULL AND RTRIM(LTRIM(Size)) <> '' GROUP BY RTRIM(LTRIM(Size)) ORDER BY COUNT(1) DESC, label ASC",
  },
  'size-boys': {
    db: 'main',
    sql: "SELECT RTRIM(LTRIM(Size)) AS label, RTRIM(LTRIM(Size)) AS code, COUNT(1) AS count FROM dbo.InsertProductListforMalesKids WITH (NOLOCK) WHERE Size IS NOT NULL AND RTRIM(LTRIM(Size)) <> '' GROUP BY RTRIM(LTRIM(Size)) ORDER BY COUNT(1) DESC, label ASC",
  },
};

const ELECTRONICS_LOOKUP_FIELD_COLUMNS = [
  ['categoryType', 'CategotyType'],
  ['productList', 'ProductList'],
  ['productType', 'ProductType'],
  ['ageRange', 'AgeRange'],
  ['country', 'Country'],
  ['headphonesEarPlacement', 'HeadphonesEarPlacement'],
  ['headphoneFormFactor', 'HeadphoneFormFactor'],
  ['earpieceShape', 'EarpieceShape'],
  ['controlType', 'ControlType'],
  ['controlMethod', 'ControlMethod'],
  ['batteryCharge', 'BatteryCharge'],
  ['batteryAverage', 'BatteryAverage'],
  ['impedanceUnitOfMeasure', 'ImpedanceUnitofMeasure'],
  ['noiseControl', 'NoiseControl'],
  ['frequencyRange', 'FrequencyRange'],
  ['audioDriverType', 'AudioDriverType'],
  ['audioDriverSize', 'AudioDriverSize'],
  ['headphoneJack', 'HeadphoneJack'],
  ['networkConnectivityTechnology', 'NetworkConnectivityTechnology'],
  ['wirelessTechnologyType', 'WirelessTechnologyType'],
  ['bluetoothRange', 'BluetoothRange'],
  ['bluetoothVersion', 'BluetoothVersion'],
];

async function getElectronicsFieldLookups() {
  const pool = await ensureConnected('electronics');
  const colList = ELECTRONICS_LOOKUP_FIELD_COLUMNS.map(([, col]) => col).join(', ');
  const res = await pool
    .request()
    .query(
      `SELECT ${colList}
       FROM dbo.ElectronicsProducts WITH (NOLOCK)
       WHERE UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) <> 'DELETED';`
    );

  const maps = Object.fromEntries(
    ELECTRONICS_LOOKUP_FIELD_COLUMNS.map(([key]) => [key, new Map()])
  );

  for (const row of res.recordset || []) {
    for (const [key, col] of ELECTRONICS_LOOKUP_FIELD_COLUMNS) {
      const val = String(row[col] || '').trim();
      if (!val || val.toLowerCase() === 'select') continue;
      const bucket = maps[key];
      const existing = bucket.get(val.toLowerCase());
      if (existing) existing.count += 1;
      else bucket.set(val.toLowerCase(), { label: val, code: val, count: 1 });
    }
  }

  return Object.fromEntries(
    Object.entries(maps).map(([key, bucket]) => [
      key,
      Array.from(bucket.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    ])
  );
}

async function getLookupItems(lookupType) {
  const cfg = LOOKUP_QUERIES[lookupType];
  if (!cfg) return null;
  const pool = await ensureConnected(cfg.db);
  const res = await pool.request().query(cfg.sql);
  return res.recordset || [];
}

async function getProductReviews(categoryId, page = 1, pageSize = 10) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('ProductId', sql.VarChar(50), categoryId)
    .input('Offset', sql.Int, (page - 1) * pageSize)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT COUNT(1) AS totalReviews,
              ISNULL(AVG(CAST(RatingValue AS FLOAT)), 0) AS averageRating
       FROM dbo.ProductRatings
       WHERE ProductId = @ProductId;

       SELECT Id, ProductId, RatingValue, CreatedDate, ReviewMessage,
              ReviewCustomerEmailid, ReviewerCount
       FROM dbo.ProductRatings
       WHERE ProductId = @ProductId
       ORDER BY CreatedDate DESC, Id DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;`
    );

  const summary = res.recordsets?.[0]?.[0] || { totalReviews: 0, averageRating: 0 };
  const reviews = res.recordsets?.[1] || [];
  return { summary, reviews };
}

module.exports = {
  LOOKUP_QUERIES,
  getHomeRawFeeds,
  getSegmentProducts,
  getProductDetailRaw,
  getProductImageBinaryBySlot,
  getSlotOneImagesBatch,
  searchApparel,
  searchElectronics,
  insertBrowseHistory,
  getBrowseHistoryCategoryIds,
  getApparelByCategoryIdList,
  getLookupItems,
  getElectronicsFieldLookups,
  getProductReviews,
};
