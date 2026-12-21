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

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query is required.').max(100),
  segment: z.enum(['all', 'apparel', 'electronics']).optional().default('all'),
});

const segmentPageQuerySchema = z.object({
  categoryName: z.string().trim().max(200).optional(),
  gender: z.string().trim().max(20).optional(),
  productName: z.string().trim().max(200).optional(),
  productList: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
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
