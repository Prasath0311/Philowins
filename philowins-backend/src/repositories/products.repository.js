const { ensureConnected, sql } = require('../config/database');
const { SEGMENT_CONFIG } = require('../utils/categoryPrefix');

async function fetchHomeSegmentRows(pool, tableName) {
  const res = await pool.request().query(
    `WITH Ranked AS (
       SELECT CategoryID, CategoryName, ProductName, BrandName, Gender, Pattern, Style,
              Price, Discount, FinalPrice,
              ROW_NUMBER() OVER (
                PARTITION BY RTRIM(LTRIM(ISNULL(ProductName, '')))
                ORDER BY CategoryID DESC
              ) AS rn
       FROM dbo.[${tableName}]
       WHERE IsActive = 'Yes'
     )
     SELECT TOP 12 CategoryID, CategoryName, ProductName, BrandName, Gender, Pattern, Style,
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

async function getSegmentProducts({ segmentCfg, categoryName, gender, productName, productList, page, pageSize }) {
  const filter = (categoryName || productName || productList || '').trim() || null;

  if (segmentCfg.segment === 'electronics') {
    const pool = await ensureConnected('electronics');
    const res = await pool
      .request()
      .input('Filter', sql.NVarChar(150), filter)
      .input('Offset', sql.Int, (page - 1) * pageSize)
      .input('PageSize', sql.Int, pageSize)
      .query(
        `SELECT CategoryID, CategotyType, ProductName, BrandName, Color, ProductList, ProductType,
                FinalPrice, MRPPrice, Discount, TotalStock, IsAvailable
         FROM dbo.ElectronicsProducts
         WHERE IsActive = 'Yes'
           AND (
             @Filter IS NULL
             OR RTRIM(LTRIM(CategotyType)) = @Filter
             OR RTRIM(LTRIM(ProductList)) = @Filter
             OR RTRIM(LTRIM(ProductType)) = @Filter
           )
         ORDER BY Id DESC
         OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;

         SELECT COUNT_BIG(1) AS TotalRecords
         FROM dbo.ElectronicsProducts
         WHERE IsActive = 'Yes'
           AND (
             @Filter IS NULL
             OR RTRIM(LTRIM(CategotyType)) = @Filter
             OR RTRIM(LTRIM(ProductList)) = @Filter
             OR RTRIM(LTRIM(ProductType)) = @Filter
           );`
      );
    return {
      rows: res.recordsets?.[0] || [],
      totalRecords: Number(res.recordsets?.[1]?.[0]?.TotalRecords || 0),
    };
  }

  const pool = await ensureConnected('main');
  const genderFilter = (gender || '').trim() || null;
  // Whitelisted table name sourced strictly from SEGMENT_CONFIG (never user input)
  const tableName = SEGMENT_CONFIG[segmentCfg.segment].productTable;
  const res = await pool
    .request()
    .input('Filter', sql.NVarChar(200), filter)
    .input('Gender', sql.NVarChar(20), genderFilter)
    .input('Offset', sql.Int, (page - 1) * pageSize)
    .input('PageSize', sql.Int, pageSize)
    .query(
      `SELECT CategoryID, CategoryName, ProductName, BrandName, Color, Size, Pattern, Style,
              Price, Discount, FinalPrice, Gender, TotalStock, IsAvailable
       FROM dbo.[${tableName}]
       WHERE IsActive = 'Yes'
         AND (
           @Filter IS NULL
           OR RTRIM(LTRIM(CategoryName)) = @Filter
           OR RTRIM(LTRIM(ProductName)) = @Filter
         )
         AND (@Gender IS NULL OR RTRIM(LTRIM(Gender)) = @Gender)
       ORDER BY CategoryID DESC
       OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;

       SELECT COUNT_BIG(1) AS TotalRecords
       FROM dbo.[${tableName}]
       WHERE IsActive = 'Yes'
         AND (
           @Filter IS NULL
           OR RTRIM(LTRIM(CategoryName)) = @Filter
           OR RTRIM(LTRIM(ProductName)) = @Filter
         )
         AND (@Gender IS NULL OR RTRIM(LTRIM(Gender)) = @Gender);`
    );

  return {
    rows: res.recordsets?.[0] || [],
    totalRecords: Number(res.recordsets?.[1]?.[0]?.TotalRecords || 0),
  };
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
        `SELECT p.Id, p.CreatedDate, p.CategoryID, p.CategotyType, p.ProductName, p.BrandName,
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
                CASE WHEN img.Img1 IS NOT NULL THEN 1 ELSE 0 END AS hasImg1,
                CASE WHEN img.Img2 IS NOT NULL THEN 1 ELSE 0 END AS hasImg2,
                CASE WHEN img.Img3 IS NOT NULL THEN 1 ELSE 0 END AS hasImg3,
                CASE WHEN img.Img4 IS NOT NULL THEN 1 ELSE 0 END AS hasImg4,
                CASE WHEN img.Img5 IS NOT NULL THEN 1 ELSE 0 END AS hasImg5
         FROM dbo.[${prodTable}] p
         LEFT JOIN dbo.[${imgTable}] img ON p.CategoryID = img.CategoryID
         WHERE p.IsActive = 'Yes' AND p.CategoryID = @CategoryID
         ORDER BY p.Id DESC;`
      );
    return res.recordset?.[0] || null;
  }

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
              CASE WHEN img.img1 IS NOT NULL THEN 1 ELSE 0 END AS hasImg1,
              CASE WHEN img.img2 IS NOT NULL THEN 1 ELSE 0 END AS hasImg2,
              CASE WHEN img.img3 IS NOT NULL THEN 1 ELSE 0 END AS hasImg3,
              CASE WHEN img.img4 IS NOT NULL THEN 1 ELSE 0 END AS hasImg4,
              CASE WHEN img.img5 IS NOT NULL THEN 1 ELSE 0 END AS hasImg5
       FROM dbo.[${prodTable}] p
       LEFT JOIN dbo.[${imgTable}] img ON p.CategoryID = img.CategoryID
       WHERE p.IsActive = 'Yes' AND p.CategoryID = @CategoryID;`
    );
  return res.recordset?.[0] || null;
}

async function getProductImageBinaryBySlot(segmentCfg, categoryId, slot) {
  const pool = await ensureConnected(segmentCfg.database);
  if (slot === 1) {
    const spName =
      segmentCfg.database === 'electronics' ? 'dbo.SP_GetElecronicsImage' : 'dbo.SP_GetCartImage';
    const res = await pool.request().input('CategoryID', sql.VarChar(50), categoryId).execute(spName);
    const row = res.recordset?.[0];
    return row ? row.img1 || row.Img1 || null : null;
  }

  // Strictly validated integer slot (1..5); column prefix differs only by casing (img vs Img)
  const safeSlot = Number(slot);
  if (![1, 2, 3, 4, 5].includes(safeSlot)) return null;
  const colName = segmentCfg.segment === 'electronics' ? `Img${safeSlot}` : `img${safeSlot}`;
  const imgTable = segmentCfg.imageTable;
  const res = await pool
    .request()
    .input('CategoryID', sql.VarChar(50), categoryId)
    .query(`SELECT TOP 1 [${colName}] AS imgData FROM dbo.[${imgTable}] WHERE CategoryID = @CategoryID;`);
  return res.recordset?.[0]?.imgData || null;
}

async function searchApparel(query) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('SearchText', sql.NVarChar(100), query)
    .execute('dbo.usp_Ecommerce_DeepSearch');
  return res.recordset || [];
}

async function searchElectronics(query) {
  const pool = await ensureConnected('electronics');
  const [searchRes, activeRes] = await Promise.all([
    pool.request().input('SearchText', sql.NVarChar(100), query).execute('dbo.usp_Electronics_DeepSearch'),
    pool.request().query("SELECT CategoryID FROM dbo.ElectronicsProducts WHERE IsActive = 'Yes'"),
  ]);
  const activeSet = new Set((activeRes.recordset || []).map((r) => r.CategoryID));
  return (searchRes.recordset || []).filter((r) => activeSet.has(r.CategoryID));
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
};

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
  searchApparel,
  searchElectronics,
  insertBrowseHistory,
  getBrowseHistoryCategoryIds,
  getApparelByCategoryIdList,
  getLookupItems,
  getProductReviews,
};
