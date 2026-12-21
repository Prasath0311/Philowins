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
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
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
