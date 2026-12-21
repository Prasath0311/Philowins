const { z } = require('zod');
const { VALID_CATEGORY_ID_REGEX } = require('../utils/categoryPrefix');

const addToCartSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid product CategoryID format.'),
  size: z.string().trim().min(1).max(10).default('M'),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  color: z.string().trim().max(20).optional().default(''),
});

const cartIdParamSchema = z.object({
  cartId: z.coerce.number().int().positive(),
});

const updateCartQtySchema = z.object({
  quantity: z.coerce.number().int().min(1).max(20),
});

module.exports = {
  addToCartSchema,
  cartIdParamSchema,
  updateCartQtySchema,
};
