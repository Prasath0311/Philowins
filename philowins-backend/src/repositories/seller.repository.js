const { ensureConnected, sql } = require('../config/database');
const { SEGMENT_CONFIG } = require('../utils/categoryPrefix');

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

  const [
    summaryRes,
    totalSalesRes,
    dailySalesRes,
    paidCountRes,
    pendingCountRes,
    todayPaidRes,
    todayQtyRes,
    notPackedRes,
    chartRes,
    activeCountsRes,
    elecSellerRes,
  ] = await Promise.all([
    cartPool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(150), email150)
      .input('SelectedDate', sql.Date, dateObj)
      .execute('dbo.usp_GetDashboardSummary_ByDate_forSeller'),
    cartPool.request().input('ProductOwnerEmailId', sql.NVarChar(255), email255).execute('dbo.usp_GetTotalSales_ByOwner'),
    cartPool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(150), email150)
      .input('CreatedOn', sql.Date, dateObj)
      .execute('dbo.usp_GetDailySales_ByOwner'),
    cartPool.request().input('ProductOwnerEmailId', sql.NVarChar(255), email255).execute('dbo.usp_GetPaidOrderCount'),
    cartPool.request().input('ProductOwnerEmailId', sql.NVarChar(255), email255).execute('dbo.usp_GetPendingOrderCount'),
    cartPool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(255), email255)
      .input('CreatedOn', sql.Date, dateObj)
      .execute('dbo.usp_GetTodayPaidOrderCount'),
    cartPool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(50), email50)
      .input('CreatedOn', sql.Date, dateObj)
      .execute('dbo.usp_GetTodayOrderProductCount'),
    cartPool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(50), email50)
      .execute('dbo.usp_GetPendingOrdersNotPackedCount_ByOwner'),
    cartPool
      .request()
      .input('ProductOwnerEmailId', sql.NVarChar(50), email50)
      .execute('PhilowinsCart.SP_GetOrderStatusSummaryforCreatingChart'),
    mainPool
      .request()
      .input('OwnerEmailId', sql.NVarChar(500), ownerEmail)
      .execute('dbo.SP_GetActiveProductCountsforSeller'),
    elecPool
      .request()
      .input('ProductOwnerEmail', sql.VarChar(50), ownerEmail.slice(0, 25))
      .input('PageIndex', sql.Int, 1)
      .input('PageSize', sql.Int, 1)
      .execute('dbo.SP_ElectronicsProducts_PagingFast_SellerPoint'),
  ]);

  return {
    summary: summaryRes.recordset?.[0] || {},
    totalSales: Number(totalSalesRes.recordset?.[0]?.TotalCost || 0),
    dailySales: Number(dailySalesRes.recordset?.[0]?.TotalCost || 0),
    paidOrders: Number(paidCountRes.recordset?.[0]?.PaidCount || 0),
    pendingOrders: Number(pendingCountRes.recordset?.[0]?.PaidCount || 0),
    todayPaidOrders: Number(todayPaidRes.recordset?.[0]?.PaidOrderCount || 0),
    todayProductsSold: Number(todayQtyRes.recordset?.[0]?.TotalProducts || 0),
    notPackedOrders: Number(notPackedRes.recordset?.[0]?.NotPackedCount || 0),
    chart: chartRes.recordset || [],
    rawProductCounts: activeCountsRes.recordset?.[0] || {},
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

async function listSellerProductsPaged(ownerEmail, segmentCfg, pageIndex, pageSize, dateAdded) {
  const pool = await ensureConnected(segmentCfg.database);
  const paramName = segmentCfg.segment === 'electronics' ? 'ProductOwnerEmail' : 'OwnerEmailId';
  const emailVal = segmentCfg.segment === 'electronics' ? ownerEmail.slice(0, 25) : ownerEmail.slice(0, 50);

  if (dateAdded) {
    const offset = (pageIndex - 1) * pageSize;
    const dateObj = new Date(`${dateAdded}T00:00:00.000Z`);

    if (segmentCfg.segment === 'electronics') {
      const res = await pool
        .request()
        .input('ProductOwnerEmail', sql.VarChar(50), emailVal)
        .input('TargetDate', sql.Date, dateObj)
        .input('Offset', sql.Int, offset)
        .input('PageSize', sql.Int, pageSize)
        .query(
          `SELECT Id, CreatedDate, CategoryID, CategotyType, ProductName, BrandName, Color,
                  ModelNumber, ModelName, BoxContents, Country, Manufacturer, ItemTypeName,
                  WarrantyDescription, BatteryAverage, BluetoothRange, BluetoothVersion,
                  Description, MRPPrice, FinalPrice, Discount, IsAvailable, TotalStock,
                  IsActive, Packer, ItemWeight, OwnerEmailID, ProductList, ProductType
           FROM dbo.ElectronicsProducts WITH (NOLOCK)
           WHERE IsActive = 'Yes'
             AND OwnerEmailID = @ProductOwnerEmail
             AND TRY_CONVERT(date, CreatedDate) = @TargetDate
           ORDER BY Id DESC
           OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;

           SELECT COUNT_BIG(1) AS TotalCount
           FROM dbo.ElectronicsProducts WITH (NOLOCK)
           WHERE IsActive = 'Yes'
             AND OwnerEmailID = @ProductOwnerEmail
             AND TRY_CONVERT(date, CreatedDate) = @TargetDate;`
        );
      const rows = res.recordsets?.[0] || [];
      const totalRecords = Number(res.recordsets?.[1]?.[0]?.TotalCount || 0);
      return { rows, totalRecords };
    }

    const res = await pool
      .request()
      .input('OwnerEmailId', sql.VarChar(50), emailVal)
      .input('TargetDate', sql.Date, dateObj)
      .input('Offset', sql.Int, offset)
      .input('PageSize', sql.Int, pageSize)
      .query(
        `SELECT ${APPAREL_SELLER_COLUMNS}
         FROM dbo.[${segmentCfg.productTable}] p WITH (NOLOCK)
         WHERE p.IsActive = 'Yes'
           AND p.OwnerEmailId = @OwnerEmailId
           AND TRY_CONVERT(date, p.DateAdded) = @TargetDate
         ORDER BY p.ProductID DESC
         OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;

         SELECT COUNT_BIG(1) AS TotalCount
         FROM dbo.[${segmentCfg.productTable}] WITH (NOLOCK)
         WHERE IsActive = 'Yes'
           AND OwnerEmailId = @OwnerEmailId
           AND TRY_CONVERT(date, DateAdded) = @TargetDate;`
      );
    const rows = res.recordsets?.[0] || [];
    const totalRecords = Number(res.recordsets?.[1]?.[0]?.TotalCount || 0);
    return { rows, totalRecords };
  }

  const res = await pool
    .request()
    .input(paramName, sql.VarChar(50), emailVal)
    .input('PageIndex', sql.Int, pageIndex)
    .input('PageSize', sql.Int, pageSize)
    .execute(segmentCfg.sellerPageSp);

  const rows = res.recordsets?.[0] || [];
  const totalCountRow = res.recordsets?.[1]?.[0] || {};
  const totalRecords = Number(Object.values(totalCountRow)[0] || 0);
  return { rows, totalRecords };
}

async function createApparelProduct(segmentCfg, ownerEmail, data) {
  const pool = await ensureConnected('main');
  const nextIdRes = await pool.request().execute(segmentCfg.nextIdSp);
  const categoryId = nextIdRes.recordset?.[0]?.NewCategoryID;
  if (!categoryId) {
    throw new Error(`Failed to generate CategoryID via ${segmentCfg.nextIdSp}`);
  }

  const s = data.stock || {};
  const stockFlag = (qty) => (Number(qty || 0) > 0 ? 'Yes' : 'No');
  const dateAdded = new Date().toISOString().slice(0, 10);

  await pool
    .request()
    .input('CategoryName', sql.VarChar(50), data.categoryName)
    .input('CategoryID', sql.VarChar(100), categoryId)
    .input('ProductID', sql.VarChar(50), categoryId)
    .input('ProductName', sql.VarChar(50), data.productName)
    .input('BrandName', sql.VarChar(50), data.brandName)
    .input('Material', sql.VarChar(50), data.material)
    .input('Color', sql.VarChar(50), data.color)
    .input('Size', sql.VarChar(50), data.sizeSummary)
    .input('Pattern', sql.VarChar(50), data.pattern)
    .input('Style', sql.VarChar(50), data.style)
    .input('Price', sql.VarChar(20), String(data.price))
    .input('Discount', sql.VarChar(20), String(data.discount))
    .input('FinalPrice', sql.VarChar(20), String(data.finalPrice))
    .input('StockQuantityForXSMALL', sql.VarChar(50), String(s.XS || 0))
    .input('StockQuantityForSMALL', sql.VarChar(50), String(s.S || 0))
    .input('StockQuantityForMEDIUM', sql.VarChar(50), String(s.M || 0))
    .input('StockQuantityForLARGE', sql.VarChar(50), String(s.L || 0))
    .input('StockQuantityForXTRALARGE', sql.VarChar(50), String(s.XL || 0))
    .input('StockQuantityFor2EXTRALARGE', sql.VarChar(50), String(s.XXL || 0))
    .input('StockQuantityFor3EXTRALARGE', sql.VarChar(50), String(s.XXXL || 0))
    .input('StockQuantityFor4EXTRALARGE', sql.VarChar(50), String(s.XXXXL || 0))
    .input('IsAvailable', sql.VarChar(20), 'Yes')
    .input('DateAdded', sql.VarChar(50), dateAdded)
    .input('Description', sql.VarChar(1000), data.description)
    .input('IsActive', sql.VarChar(20), 'Yes')
    .input('Gender', sql.VarChar(20), data.gender)
    .input('FitType', sql.VarChar(50), data.fitType)
    .input('PantLength', sql.VarChar(50), data.pantLength)
    .input('SleeveType', sql.VarChar(50), data.sleeveType)
    .input('NeckStyle', sql.VarChar(50), data.neckStyle)
    .input('ClosureType', sql.VarChar(50), data.closureType)
    .input('OwnerEmailId', sql.VarChar(50), ownerEmail.slice(0, 50))
    .input('Manufacturer', sql.VarChar(50), data.manufacturer)
    .input('Packer', sql.VarChar(30), data.packer.slice(0, 30))
    .input('ItemWeight', sql.VarChar(30), data.itemWeight.slice(0, 30))
    .input('IncludedComponents', sql.VarChar(30), data.includedComponents.slice(0, 30))
    .input('GenericName', sql.VarChar(30), data.genericName.slice(0, 30))
    .input('XSSize', sql.VarChar(10), stockFlag(s.XS))
    .input('SSize', sql.VarChar(10), stockFlag(s.S))
    .input('MSize', sql.VarChar(10), stockFlag(s.M))
    .input('LSize', sql.VarChar(10), stockFlag(s.L))
    .input('XLSize', sql.VarChar(10), stockFlag(s.XL))
    .input('XXLSize', sql.VarChar(10), stockFlag(s.XXL))
    .input('XXXLSize', sql.VarChar(10), stockFlag(s.XXXL))
    .input('XXXXLSize', sql.VarChar(10), stockFlag(s.XXXXL))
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
    .input('CategotyType', sql.VarChar(200), data.categoryType)
    .input('ProductName', sql.VarChar(200), data.productName)
    .input('BrandName', sql.VarChar(200), data.brandName)
    .input('Color', sql.VarChar(100), data.color)
    .input('ModelNumber', sql.VarChar(100), data.modelNumber)
    .input('ModelName', sql.VarChar(200), data.modelName)
    .input('BoxContents', sql.VarChar(sql.MAX), data.boxContents)
    .input('AgeRange', sql.VarChar(50), 'All Ages')
    .input('Country', sql.VarChar(100), data.country)
    .input('NumberofItems', sql.VarChar(10), '1')
    .input('GlobalTradeIdentificationNumber', sql.VarChar(100), '')
    .input('Manufacturer', sql.VarChar(200), data.manufacturer)
    .input('ImporterContactInformation', sql.VarChar(300), '')
    .input('ManufacturerContactInformation', sql.VarChar(300), '')
    .input('PackerContactInformation', sql.VarChar(300), '')
    .input('ItemTypeName', sql.VarChar(200), data.productType)
    .input('WarrantyDescription', sql.VarChar(300), data.warrantyDescription)
    .input('HeadphonesEarPlacement', sql.VarChar(100), '')
    .input('HeadphoneFormFactor', sql.VarChar(100), '')
    .input('EarpieceShape', sql.VarChar(100), '')
    .input('ControlType', sql.VarChar(100), '')
    .input('ControlMethod', sql.VarChar(100), '')
    .input('BatteryCharge', sql.VarChar(100), data.batteryCharge)
    .input('BatteryAverage', sql.VarChar(100), data.batteryAverage)
    .input('ImpedanceUnitofMeasure', sql.VarChar(100), '')
    .input('NoiseControl', sql.VarChar(100), data.noiseControl)
    .input('FrequencyRange', sql.VarChar(100), '')
    .input('AudioDriverType', sql.VarChar(100), '')
    .input('AudioDriverSize', sql.VarChar(100), '')
    .input('HeadphoneJack', sql.VarChar(100), '')
    .input('NetworkConnectivityTechnology', sql.VarChar(100), 'Wireless')
    .input('WirelessTechnologyType', sql.VarChar(100), 'Bluetooth')
    .input('BluetoothRange', sql.VarChar(100), data.bluetoothRange)
    .input('BluetoothVersion', sql.VarChar(50), data.bluetoothVersion)
    .input('Description', sql.VarChar(1500), data.description)
    .input('MRPPrice', sql.VarChar(25), String(data.mrpPrice))
    .input('FinalPrice', sql.VarChar(25), String(data.finalPrice))
    .input('Discount', sql.VarChar(25), String(data.discount))
    .input('IsAvailable', sql.VarChar(25), 'Yes')
    .input('NormalizeProductName', sql.VarChar(300), normalizedName)
    .input('SoundMode', sql.VarChar(50), 'Stereo')
    .input('OutputPower', sql.VarChar(50), '')
    .input('LoudSpeakerFrequencyRange', sql.VarChar(50), '')
    .input('TotalStock', sql.VarChar(20), String(data.totalStock))
    .input('IsActive', sql.VarChar(10), 'Yes')
    .input('Packer', sql.VarChar(50), data.packer)
    .input('ItemWeight', sql.VarChar(10), data.itemWeight)
    .input('OwnerEmailID', sql.VarChar(25), ownerEmail.slice(0, 25))
    .input('ProductList', sql.VarChar(50), data.productList)
    .input('ProductType', sql.VarChar(50), data.productType)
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

async function uploadProductImageSlot(segmentCfg, categoryId, slot, imageBuffer) {
  const pool = await ensureConnected(segmentCfg.database);
  await pool
    .request()
    .input('CategoryID', sql.VarChar(10), categoryId.slice(0, 10))
    .input('ImageIndex', sql.Int, slot)
    .input('ImageData', sql.VarBinary(sql.MAX), imageBuffer)
    .execute(segmentCfg.uploadImageSp);
}

const SELLER_ORDER_SP_MAP = {
  all_paid: 'dbo.SP_GetPaidOrdersByOwner_Paged',
  confirmed: 'dbo.SP_GetOrderPaymentConfirmation_Paged',
  pending: 'dbo.SP_GetPendingOrderPaymentConfirmation_Paged',
  not_packed: 'dbo.SP_GetOrderPackedPendingConfirmation_Paged',
};

async function listSellerOrdersPaged(ownerEmail, filter, pageIndex, pageSize) {
  const spName = SELLER_ORDER_SP_MAP[filter];
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('ProductOwnerEmailId', sql.NVarChar(50), ownerEmail.slice(0, 50))
    .input('PageIndex', sql.Int, pageIndex)
    .input('PageSize', sql.Int, pageSize)
    .execute(spName);

  const rows = res.recordsets?.[0] || [];
  const totalCountRow = res.recordsets?.[1]?.[0] || {};
  const totalRecords = Number(Object.values(totalCountRow)[0] || 0);
  return { rows, totalRecords };
}

module.exports = {
  getSellerDashboardData,
  listSellerProductsPaged,
  createApparelProduct,
  createElectronicsProduct,
  uploadProductImageSlot,
  listSellerOrdersPaged,
};
