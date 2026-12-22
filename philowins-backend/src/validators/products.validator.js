const { z } = require('zod');
const { VALID_CATEGORY_ID_REGEX } = require('../utils/categoryPrefix');

const categoryIdParamSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid product CategoryID format.'),
});

const imageParamsSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid product CategoryID format.'),
  slot: z.coerce.number().int().min(1).max(5),
});

const optionalPositiveBoolSchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', ''])])
  .optional()
  .transform((v) => (v === true || v === 'true' || v === '1' ? true : v === false || v === 'false' || v === '0' ? false : undefined));

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query is required.').max(100),
  segment: z
    .enum(['all', 'apparel', 'electronics', 'womens', 'mens', 'girls', 'boys'])
    .optional()
    .default('all'),
  categoryName: z.string().trim().max(200).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStockOnly: optionalPositiveBoolSchema,
  sortBy: z
    .enum(['relevance', 'newest', 'price_asc', 'price_desc', 'discount_desc'])
    .optional()
    .default('relevance'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const segmentPageQuerySchema = z.object({
  categoryName: z.string().trim().max(200).optional(),
  gender: z.string().trim().max(20).optional(),
  productName: z.string().trim().max(200).optional(),
  productList: z.string().trim().max(200).optional(),
  search: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  brandName: z.string().trim().max(120).optional(),
  color: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStockOnly: optionalPositiveBoolSchema,
  sortBy: z
    .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'discount_desc', 'name_asc'])
    .optional()
    .default('newest'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const browseHistoryBodySchema = z.object({
  categoryId: z
    .string()
    .trim()
    .max(25)
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid product CategoryID format.'),
});

const reviewCreateSchema = z.object({
  ratingValue: z.coerce.number().int().min(1).max(5),
  reviewMessage: z.string().trim().min(1).max(500),
});

module.exports = {
  categoryIdParamSchema,
  imageParamsSchema,
  searchQuerySchema,
  segmentPageQuerySchema,
  browseHistoryBodySchema,
  reviewCreateSchema,
};
