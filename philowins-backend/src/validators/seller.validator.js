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
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const sellerOrdersQuerySchema = z.object({
  filter: z.enum(['all_paid', 'confirmed', 'pending', 'not_packed']).default('all_paid'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});

const stockCountSchema = z.coerce.number().int().min(0).max(99999).default(0);

const createApparelProductSchema = z.object({
  segment: z.enum(['womens', 'mens', 'girls', 'boys']),
  categoryName: z.string().trim().min(2).max(50),
  productName: z.string().trim().min(2).max(50, 'Apparel ProductName max 50 chars in SP.'),
  brandName: z.string().trim().min(1).max(50),
  material: z.string().trim().max(50).default('Cotton'),
  color: z.string().trim().max(50).default('Multi'),
  sizeSummary: z.string().trim().max(50).default('Free Size'),
  pattern: z.string().trim().max(50).default('Solid'),
  style: z.string().trim().max(50).default('Casual'),
  price: z.coerce.number().positive(),
  discount: z.coerce.number().min(0).max(95).default(0),
  finalPrice: z.coerce.number().positive(),
  description: z.string().trim().min(5).max(1000),
  gender: z.string().trim().min(2).max(20),
  fitType: z.string().trim().max(50).default('Regular'),
  pantLength: z.string().trim().max(50).default('Standard'),
  sleeveType: z.string().trim().max(50).default('Half Sleeve'),
  neckStyle: z.string().trim().max(50).default('Round Neck'),
  closureType: z.string().trim().max(50).default('Pull On'),
  manufacturer: z.string().trim().max(50).default('Philowins Seller'),
  packer: z.string().trim().max(30).default('Philowins Seller'),
  itemWeight: z.string().trim().max(30).default('300g'),
  includedComponents: z.string().trim().max(30).default('1 Apparel Item'),
  genericName: z.string().trim().max(30).default('Apparel'),
  stock: z
    .object({
      XS: stockCountSchema.optional(),
      S: stockCountSchema.optional(),
      M: stockCountSchema.optional(),
      L: stockCountSchema.optional(),
      XL: stockCountSchema.optional(),
      XXL: stockCountSchema.optional(),
      XXXL: stockCountSchema.optional(),
      XXXXL: stockCountSchema.optional(),
    })
    .default({ M: 10 }),
});

const createElectronicsProductSchema = z.object({
  segment: z.literal('electronics'),
  categoryType: z.string().trim().min(2).max(200),
  productList: z.string().trim().min(2).max(50),
  productType: z.string().trim().max(50).default('Audio'),
  productName: z.string().trim().min(2).max(200),
  brandName: z.string().trim().min(1).max(200),
  color: z.string().trim().max(100).default('Black'),
  modelNumber: z.string().trim().max(100).default('STD-01'),
  modelName: z.string().trim().max(200).default('Standard Edition'),
  boxContents: z.string().trim().max(1000).default('1 Device, User Manual'),
  country: z.string().trim().max(100).default('India'),
  manufacturer: z.string().trim().max(200).default('Manufacturer'),
  warrantyDescription: z.string().trim().max(300).default('1 Year Warranty'),
  description: z.string().trim().min(5).max(1500),
  mrpPrice: z.coerce.number().positive(),
  discount: z.coerce.number().min(0).max(95).default(0),
  finalPrice: z.coerce.number().positive(),
  totalStock: z.coerce.number().int().min(1).max(99999).default(10),
  itemWeight: z.string().trim().max(10).default('200g'),
  packer: z.string().trim().max(50).default('Philowins Seller'),
  bluetoothVersion: z.string().trim().max(50).default('5.3'),
  bluetoothRange: z.string().trim().max(100).default('10m'),
  batteryAverage: z.string().trim().max(100).default('20 Hours'),
  batteryCharge: z.string().trim().max(100).default('1.5 Hours'),
  noiseControl: z.string().trim().max(100).default('Passive'),
});

const createSellerProductSchema = z.discriminatedUnion('segment', [
  createApparelProductSchema,
  createElectronicsProductSchema,
]);

const uploadImageParamsSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .max(10, 'CategoryID exceeds image update SP varchar(10) limit.')
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid CategoryID format.'),
  slot: z.coerce.number().int().min(1).max(5),
});

module.exports = {
  sellerDashboardQuerySchema,
  sellerProductsQuerySchema,
  sellerOrdersQuerySchema,
  createSellerProductSchema,
  uploadImageParamsSchema,
};
