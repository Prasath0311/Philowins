const { z } = require('zod');
const { VALID_CATEGORY_ID_REGEX } = require('../utils/categoryPrefix');

const sellerDashboardQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
});

const sellerProductsQuerySchema = z.object({
  segment: z.enum(['all', 'womens', 'mens', 'girls', 'boys', 'electronics']).default('all'),
  status: z.enum(['active', 'inactive', 'all']).default('active'),
  approvalStatus: z
    .enum(['all', 'pending', 'approved', 'rejected', 'suspended'])
    .optional()
    .default('all'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
  search: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  categoryName: z.string().trim().max(120).optional(),
  brandName: z.string().trim().max(120).optional(),
  stockStatus: z.enum(['all', 'in_stock', 'low_stock', 'out_of_stock']).optional().default('all'),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sortBy: z
    .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc', 'name_asc'])
    .optional()
    .default('newest'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const sellerOrdersQuerySchema = z.object({
  filter: z.enum(['all_paid', 'confirmed', 'pending', 'not_packed', 'packed']).default('all_paid'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
  search: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  paymentMode: z.enum(['all', 'cash', 'UPI', 'UPI_CREDIT_CARD']).optional().default('all'),
  sortBy: z.enum(['newest', 'oldest', 'amount_desc', 'amount_asc']).optional().default('newest'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const orderPackingParamsSchema = z.object({
  orderId: z.string().trim().min(1).max(50),
});

const updateOrderPackingSchema = z.object({
  packingStatus: z.enum(['Packed', 'Not Packed']),
  itemId: z.coerce.number().int().positive().optional(),
});

const optionalIntOrBlankSchema = z
  .union([z.literal(''), z.coerce.number().int().min(0).max(99999)])
  .optional();
const optionalDecimalOrBlankSchema = z
  .union([z.literal(''), z.coerce.number().min(0).max(95)])
  .optional();
const optionalPriceOrBlankSchema = z
  .union([z.literal(''), z.coerce.number().min(0).max(10000000)])
  .optional();
const yesNoSchema = z.enum(['Yes', 'No']);
const optionalYesNoSchema = z.enum(['Yes', 'No', '']);

const apparelStockObjectSchema = z.object({
  XS: optionalIntOrBlankSchema,
  S: optionalIntOrBlankSchema,
  M: optionalIntOrBlankSchema,
  L: optionalIntOrBlankSchema,
  XL: optionalIntOrBlankSchema,
  XXL: optionalIntOrBlankSchema,
  XXXL: optionalIntOrBlankSchema,
  XXXXL: optionalIntOrBlankSchema,
});

const apparelSizeFlagsSchema = z.object({
  XS: optionalYesNoSchema.optional(),
  S: optionalYesNoSchema.optional(),
  M: optionalYesNoSchema.optional(),
  L: optionalYesNoSchema.optional(),
  XL: optionalYesNoSchema.optional(),
  XXL: optionalYesNoSchema.optional(),
  XXXL: optionalYesNoSchema.optional(),
  XXXXL: optionalYesNoSchema.optional(),
});

const createApparelProductSchema = z.object({
  segment: z.enum(['womens', 'mens', 'girls', 'boys']),
  categoryName: z.string().trim().min(1).max(50),
  productName: z.string().trim().min(1).max(50, 'Apparel ProductName max 50 chars in SP.'),
  brandName: z.string().trim().max(50).optional().default(''),
  material: z.string().trim().max(50).optional().default(''),
  color: z.string().trim().max(50).optional().default(''),
  sizeSummary: z.string().trim().max(50).optional().default(''),
  pattern: z.string().trim().max(50).optional().default(''),
  style: z.string().trim().max(50).optional().default(''),
  price: z.coerce.number().positive(),
  discount: optionalDecimalOrBlankSchema.default(''),
  finalPrice: z.coerce.number().positive(),
  isAvailable: optionalYesNoSchema.optional().default(''),
  isActive: optionalYesNoSchema.optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
  gender: z.string().trim().max(20).optional().default(''),
  fitType: z.string().trim().max(50).optional().default(''),
  pantLength: z.string().trim().max(50).optional().default(''),
  sleeveType: z.string().trim().max(50).optional().default(''),
  neckStyle: z.string().trim().max(50).optional().default(''),
  closureType: z.string().trim().max(50).optional().default(''),
  manufacturer: z.string().trim().max(50).optional().default(''),
  packer: z.string().trim().max(30).optional().default(''),
  itemWeight: z.string().trim().max(30).optional().default(''),
  includedComponents: z.string().trim().max(30).optional().default(''),
  genericName: z.string().trim().max(30).optional().default(''),
  sizeFlags: apparelSizeFlagsSchema.optional().default({}),
  stock: apparelStockObjectSchema.optional().default({}),
});

const optionalStringOrNumber10Schema = z
  .union([z.string().trim().max(10), z.number().int().min(0).max(99999)])
  .optional();

const createElectronicsProductSchema = z.object({
  segment: z.literal('electronics'),
  categoryType: z.string().trim().min(1).max(200),
  productList: z.string().trim().max(50).optional().default(''),
  productType: z.string().trim().max(50).optional().default(''),
  productName: z.string().trim().min(1).max(200),
  brandName: z.string().trim().max(200).optional().default(''),
  color: z.string().trim().max(100).optional().default(''),
  modelNumber: z.string().trim().max(100).optional().default(''),
  modelName: z.string().trim().max(200).optional().default(''),
  boxContents: z.string().trim().max(1000).optional().default(''),
  ageRange: z.string().trim().max(50).optional().default(''),
  country: z.string().trim().max(100).optional().default(''),
  numberOfItems: optionalStringOrNumber10Schema.default(''),
  globalTradeIdentificationNumber: z.string().trim().max(100).optional().default(''),
  manufacturer: z.string().trim().max(200).optional().default(''),
  importerContactInformation: z.string().trim().max(300).optional().default(''),
  manufacturerContactInformation: z.string().trim().max(300).optional().default(''),
  packerContactInformation: z.string().trim().max(300).optional().default(''),
  itemTypeName: z.string().trim().max(200).optional().default(''),
  warrantyDescription: z.string().trim().max(300).optional().default(''),
  headphonesEarPlacement: z.string().trim().max(100).optional().default(''),
  headphoneFormFactor: z.string().trim().max(100).optional().default(''),
  earpieceShape: z.string().trim().max(100).optional().default(''),
  controlType: z.string().trim().max(100).optional().default(''),
  controlMethod: z.string().trim().max(100).optional().default(''),
  batteryCharge: z.string().trim().max(100).optional().default(''),
  batteryAverage: z.string().trim().max(100).optional().default(''),
  impedanceUnitOfMeasure: z.string().trim().max(100).optional().default(''),
  noiseControl: z.string().trim().max(100).optional().default(''),
  frequencyRange: z.string().trim().max(100).optional().default(''),
  audioDriverType: z.string().trim().max(100).optional().default(''),
  audioDriverSize: z.string().trim().max(100).optional().default(''),
  headphoneJack: z.string().trim().max(100).optional().default(''),
  networkConnectivityTechnology: z.string().trim().max(100).optional().default(''),
  wirelessTechnologyType: z.string().trim().max(100).optional().default(''),
  bluetoothRange: z.string().trim().max(100).optional().default(''),
  bluetoothVersion: z.string().trim().max(50).optional().default(''),
  soundMode: z.string().trim().max(50).optional().default(''),
  outputPower: z.string().trim().max(50).optional().default(''),
  loudSpeakerFrequencyRange: z.string().trim().max(50).optional().default(''),
  description: z.string().trim().max(1500).optional().default(''),
  mrpPrice: z.coerce.number().positive(),
  discount: optionalDecimalOrBlankSchema.default(''),
  finalPrice: z.coerce.number().positive(),
  isAvailable: optionalYesNoSchema.optional().default(''),
  isActive: optionalYesNoSchema.optional().default(''),
  totalStock: optionalIntOrBlankSchema.default(''),
  itemWeight: z.string().trim().max(10).optional().default(''),
  packer: z.string().trim().max(50).optional().default(''),
});

const createSellerProductSchema = z.discriminatedUnion('segment', [
  createApparelProductSchema,
  createElectronicsProductSchema,
]);

const productIdParamsSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .max(25)
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid CategoryID format.'),
});

const updateSellerProductSchema = z
  .object({
    categoryName: z.string().trim().max(200).optional(),
    categoryType: z.string().trim().max(200).optional(),
    productList: z.string().trim().max(50).optional(),
    productType: z.string().trim().max(50).optional(),
    productName: z.string().trim().min(1).max(200).optional(),
    brandName: z.string().trim().max(200).optional(),
    material: z.string().trim().max(50).optional(),
    color: z.string().trim().max(100).optional(),
    sizeSummary: z.string().trim().max(50).optional(),
    pattern: z.string().trim().max(50).optional(),
    style: z.string().trim().max(50).optional(),
    price: optionalPriceOrBlankSchema,
    mrpPrice: optionalPriceOrBlankSchema,
    discount: optionalDecimalOrBlankSchema,
    finalPrice: optionalPriceOrBlankSchema,
    isAvailable: optionalYesNoSchema.optional(),
    isActive: optionalYesNoSchema.optional(),
    description: z.string().trim().max(1500).optional(),
    gender: z.string().trim().max(20).optional(),
    fitType: z.string().trim().max(50).optional(),
    pantLength: z.string().trim().max(50).optional(),
    sleeveType: z.string().trim().max(50).optional(),
    neckStyle: z.string().trim().max(50).optional(),
    closureType: z.string().trim().max(50).optional(),
    manufacturer: z.string().trim().max(200).optional(),
    packer: z.string().trim().max(50).optional(),
    itemWeight: z.string().trim().max(30).optional(),
    includedComponents: z.string().trim().max(100).optional(),
    genericName: z.string().trim().max(100).optional(),
    sizeFlags: apparelSizeFlagsSchema.optional(),
    stock: apparelStockObjectSchema.optional(),
    modelNumber: z.string().trim().max(100).optional(),
    modelName: z.string().trim().max(200).optional(),
    boxContents: z.string().trim().max(1000).optional(),
    ageRange: z.string().trim().max(50).optional(),
    country: z.string().trim().max(100).optional(),
    numberOfItems: optionalStringOrNumber10Schema,
    globalTradeIdentificationNumber: z.string().trim().max(100).optional(),
    importerContactInformation: z.string().trim().max(300).optional(),
    manufacturerContactInformation: z.string().trim().max(300).optional(),
    packerContactInformation: z.string().trim().max(300).optional(),
    itemTypeName: z.string().trim().max(200).optional(),
    warrantyDescription: z.string().trim().max(300).optional(),
    headphonesEarPlacement: z.string().trim().max(100).optional(),
    headphoneFormFactor: z.string().trim().max(100).optional(),
    earpieceShape: z.string().trim().max(100).optional(),
    controlType: z.string().trim().max(100).optional(),
    controlMethod: z.string().trim().max(100).optional(),
    batteryCharge: z.string().trim().max(100).optional(),
    batteryAverage: z.string().trim().max(100).optional(),
    impedanceUnitOfMeasure: z.string().trim().max(100).optional(),
    noiseControl: z.string().trim().max(100).optional(),
    frequencyRange: z.string().trim().max(100).optional(),
    audioDriverType: z.string().trim().max(100).optional(),
    audioDriverSize: z.string().trim().max(100).optional(),
    headphoneJack: z.string().trim().max(100).optional(),
    networkConnectivityTechnology: z.string().trim().max(100).optional(),
    wirelessTechnologyType: z.string().trim().max(100).optional(),
    bluetoothRange: z.string().trim().max(100).optional(),
    bluetoothVersion: z.string().trim().max(50).optional(),
    soundMode: z.string().trim().max(50).optional(),
    outputPower: z.string().trim().max(50).optional(),
    loudSpeakerFrequencyRange: z.string().trim().max(50).optional(),
    totalStock: optionalIntOrBlankSchema,
    resubmit: z.boolean().optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), {
    message: 'Send at least one field to update.',
  });

const updateSellerProductStatusSchema = z.object({
  isActive: yesNoSchema,
});

const uploadImageParamsSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .max(10, 'CategoryID exceeds image update SP varchar(10) limit.')
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid CategoryID format.'),
  slot: z.coerce.number().int().min(1).max(5),
});

const sellerPhotoParamsSchema = z.object({
  sellerId: z.coerce.number().int().positive('Invalid seller ID.'),
});

const businessRegistrationSubmitSchema = z.object({
  businessName: z.string().trim().min(2, 'Business Name is required.').max(200),
  businessRegistrationAddress: z
    .string()
    .trim()
    .min(5, 'Business Registration Address is required.')
    .max(500),
  officeAddress: z.string().trim().min(5, 'Office Address is required.').max(500),
  businessType: z.string().trim().min(2, 'Business Type is required.').max(100),
  businessRegistrationNumber: z
    .string()
    .trim()
    .min(2, 'Business Registration Number is required.')
    .max(50),
  gstin: z
    .union([z.string().trim().max(15, 'GSTIN must be 15 characters or less.'), z.null()])
    .optional()
    .transform((v) => (v && v.trim() ? v.trim().toUpperCase() : null)),
  businessPAN: z
    .string()
    .trim()
    .min(5, 'Business PAN is required.')
    .max(10, 'Business PAN must be 10 characters or less.')
    .transform((v) => v.toUpperCase()),
  yearOfEstablishment: z
    .string()
    .trim()
    .min(2, 'Year of Establishment is required.')
    .max(50),
  businessCategory: z.string().trim().min(2, 'Business Category is required.').max(150),
  accountHolderName: z
    .string()
    .trim()
    .min(2, 'Account Holder Name is required.')
    .max(200),
  bankName: z.string().trim().min(2, 'Bank Name is required.').max(150),
  accountNumber: z
    .string()
    .trim()
    .min(4, 'Account Number is required.')
    .max(34, 'Account Number must be at most 34 characters.'),
  ifscCode: z
    .string()
    .trim()
    .min(4, 'IFSC Code is required.')
    .max(11, 'IFSC Code must be at most 11 characters.')
    .transform((v) => v.toUpperCase()),
  branchName: z.string().trim().min(2, 'Branch Name is required.').max(150),
});

module.exports = {
  sellerDashboardQuerySchema,
  sellerProductsQuerySchema,
  sellerOrdersQuerySchema,
  orderPackingParamsSchema,
  updateOrderPackingSchema,
  createSellerProductSchema,
  productIdParamsSchema,
  updateSellerProductSchema,
  updateSellerProductStatusSchema,
  uploadImageParamsSchema,
  sellerPhotoParamsSchema,
  businessRegistrationSubmitSchema,
};
