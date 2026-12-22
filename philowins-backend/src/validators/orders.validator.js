const { z } = require('zod');

const checkoutSchema = z.object({
  paymentMode: z.enum(['cash', 'UPI', 'UPI_CREDIT_CARD']).default('cash'),
});

const confirmPaymentSchema = z.object({
  paymentMode: z.enum(['cash', 'UPI', 'UPI_CREDIT_CARD']).default('cash'),
  message: z.string().trim().max(500).optional().default('Order Confirmed'),
  signature: z.string().trim().max(256).optional(),
});

const ordersPageQuerySchema = z.object({
  status: z.enum(['all', 'paid', 'pending', 'packed', 'not_packed']).optional().default('all'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
    .optional(),
  search: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const orderIdParamSchema = z.object({
  orderId: z.string().trim().min(3).max(50),
});

module.exports = {
  checkoutSchema,
  confirmPaymentSchema,
  ordersPageQuerySchema,
  orderIdParamSchema,
};
