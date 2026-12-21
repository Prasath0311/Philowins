const SEGMENT_CONFIG = {
  womens: {
    segment: 'womens',
    prefix: 'WPID',
    database: 'main',
    productTable: 'InsertProductListforWoMens',
    imageTable: 'IMGforWomensProduct',
    nextIdSp: 'dbo.SP_GetNextCategoryIDforWomens',
    insertProductSp: 'dbo.SP_InsertProductforWomens',
    initImageSp: 'dbo.InsertCategoryIDForWomensImage',
    uploadImageSp: 'dbo.SP_InsertImagesforWomens',
    detailSp: 'dbo.SP_GetWomensProductsByCategory',
    categoryPageSp: 'dbo.SP_WOMENSCategoryPage_GetData_and_Pagination',
    typePageSp: 'dbo.SP_ProductPage_ProductGetWomensProductsWithImagesforRepeater',
    sellerGridSp: 'dbo.SP_BindGridViewWomensProductsWithImagesforSeller',
    sellerPageSp: 'dbo.SP_WomensProducts_PagingFast_SellerPoint',
  },
  mens: {
    segment: 'mens',
    prefix: 'MPID',
    database: 'main',
    productTable: 'InsertProductListforMens',
    imageTable: 'IMGforMensProduct',
    nextIdSp: 'dbo.SP_GetNextCategoryIDforMens',
    insertProductSp: 'dbo.SP_InsertProductforMens',
    initImageSp: 'dbo.InsertCategoryIDForMensImage',
    uploadImageSp: 'dbo.SP_InsertImagesforMens',
    detailSp: 'dbo.SP_GetMaleKProductsByCategory',
    categoryPageSp: 'dbo.SP_MENSCategoryPage_GetData_and_Pagination',
    typePageSp: 'dbo.SP_ProductPage_ProductGetMensProductsWithImagesforRepeater',
    sellerGridSp: 'dbo.SP_BindGridViewGetMensProductsWithImagesforSeller',
    sellerPageSp: 'dbo.SP_MensProducts_PagingFast_SellerPoint',
  },
  girls: {
    segment: 'girls',
    prefix: 'FKPID',
    database: 'main',
    productTable: 'InsertProductListforFemaleKids',
    imageTable: 'IMGforFemaleKidsProduct',
    nextIdSp: 'dbo.SP_GetNextCategoryIDforFemaleKids',
    insertProductSp: 'dbo.SP_InsertProductforFemaleKids',
    initImageSp: 'dbo.InsertCategoryIDForFemaleKidsImage',
    uploadImageSp: 'dbo.SP_InsertImagesforFemaleKids',
    detailSp: 'dbo.SP_GetFemaleKidsProductsByCategory',
    categoryPageSp: 'dbo.SP_FEMALEBABYCategoryPage_GetData_and_Pagination',
    typePageSp: 'dbo.SP_ProductPage_ProductGetFemaleKidsProductsWithImagesforRepeater',
    sellerGridSp: 'dbo.SP_BindGridViewGetFemaleKidsProductsWithImagesforSeller',
    sellerPageSp: 'dbo.SP_FemaleKidsProducts_PagingFast_SellerPoint',
  },
  boys: {
    segment: 'boys',
    prefix: 'MKPID',
    database: 'main',
    productTable: 'InsertProductListforMalesKids',
    imageTable: 'IMGforMaleKidsProduct',
    nextIdSp: 'dbo.SP_GetNextCategoryIDforMaleKids',
    insertProductSp: 'dbo.SP_InsertProductforMaleKids',
    initImageSp: 'dbo.InsertCategoryIDForMaleKidsImage',
    uploadImageSp: 'dbo.SP_InsertImagesforMaleKids',
    detailSp: 'dbo.SP_GetMaleKidsProductsByCategory',
    categoryPageSp: 'dbo.SP_MALEBABYCategoryPage_GetData_and_Pagination',
    typePageSp: 'dbo.SP_ProductPage_ProductGetMaleKidsProductsWithImagesforRepeater',
    sellerGridSp: 'dbo.SP_BindGridViewGetMaleKidsProductsWithImagesforSeller',
    sellerPageSp: 'dbo.SP_MaleKidsProducts_PagingFast_SellerPoint',
  },
  electronics: {
    segment: 'electronics',
    prefix: 'EPID',
    database: 'electronics',
    productTable: 'ElectronicsProducts',
    imageTable: 'ElecronicsProductImages',
    nextIdSp: 'dbo.SP_GetNextCategoryIDforElectronics',
    insertProductSp: 'dbo.usp_InsertElectronicsProduct',
    initImageSp: 'dbo.usp_InsertElecronicsProductImagesdata',
    uploadImageSp: 'dbo.SP_InsertImagesforElectronics',
    detailSp: 'dbo.SP_GetElectronicsProductsByCategory',
    categoryPageSp: 'dbo.SP_ElectronicsCategoryPage_GetData_and_Pagination',
    typePageSp: 'dbo.SP_ProductPage_ProductGetElectronicsProductsWithImagesforRepeater',
    sellerGridSp: 'dbo.SP_ElectronicsProducts_PagingFast_SellerPoint',
    sellerPageSp: 'dbo.SP_ElectronicsProducts_PagingFast_SellerPoint',
  },
};

const VALID_CATEGORY_ID_REGEX = /^(WPID|MPID|FKPID|MKPID|EPID)[0-9A-Za-z_-]{1,20}$/i;

function resolveSegmentByCategoryId(categoryId) {
  if (!categoryId || typeof categoryId !== 'string') return null;
  const upper = categoryId.trim().toUpperCase();
  if (upper.startsWith('FKPID')) return SEGMENT_CONFIG.girls;
  if (upper.startsWith('MKPID')) return SEGMENT_CONFIG.boys;
  if (upper.startsWith('WPID')) return SEGMENT_CONFIG.womens;
  if (upper.startsWith('MPID')) return SEGMENT_CONFIG.mens;
  if (upper.startsWith('EPID')) return SEGMENT_CONFIG.electronics;
  return null;
}

function resolveSegmentByName(segmentName) {
  if (!segmentName || typeof segmentName !== 'string') return null;
  const key = segmentName.trim().toLowerCase();
  if (key === 'femalekids' || key === 'babygirls') return SEGMENT_CONFIG.girls;
  if (key === 'malekids' || key === 'babyboys') return SEGMENT_CONFIG.boys;
  return SEGMENT_CONFIG[key] || null;
}

module.exports = {
  SEGMENT_CONFIG,
  VALID_CATEGORY_ID_REGEX,
  resolveSegmentByCategoryId,
  resolveSegmentByName,
};
