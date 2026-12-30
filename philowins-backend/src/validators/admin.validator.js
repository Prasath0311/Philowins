const { z } = require('zod');
const { VALID_CATEGORY_ID_REGEX } = require('../utils/categoryPrefix');

const dateOpt = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.')
  .optional();

const adminSellerParamsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(50),
});

const adminSellerStatusBodySchema = z.object({
  activeStatus: z.enum(['ACTIVE', 'INACTIVE']),
});

const adminSellerApprovalBodySchema = z
  .object({
    approvalStatus: z.enum(['Approved', 'Rejected', 'Pending', 'Suspended']),
    rejectionReason: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (b) =>
      b.approvalStatus !== 'Rejected' ||
      Boolean(b.rejectionReason && b.rejectionReason.trim().length >= 3),
    {
      message: 'Please provide a clear rejection reason (at least 3 characters).',
      path: ['rejectionReason'],
    }
  );

const adminSellerRejectBodySchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(3, 'Please provide a clear rejection reason (at least 3 characters).')
    .max(500),
});

const adminDashboardQuerySchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']).optional().default('daily'),
  fromDate: dateOpt,
  toDate: dateOpt,
});

const adminSellersQuerySchema = z.object({
  status: z
    .enum([
      'all',
      'active',
      'inactive',
      'pending_approval',
      'approved',
      'rejected',
      'not_submitted',
      'suspended',
    ])
    .optional()
    .default('all'),
  search: z.string().trim().max(120).optional(),
  sortBy: z
    .enum(['newest', 'oldest', 'sales_desc', 'orders_desc', 'products_desc', 'name_asc'])
    .optional()
    .default('newest'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminProductsQuerySchema = z.object({
  segment: z
    .enum(['all', 'womens', 'mens', 'girls', 'boys', 'electronics'])
    .optional()
    .default('all'),
  status: z.enum(['all', 'active', 'inactive', 'deleted']).optional().default('all'),
  approvalStatus: z
    .enum(['all', 'pending', 'approved', 'rejected', 'suspended'])
    .optional()
    .default('all'),
  stockStatus: z
    .enum(['all', 'in_stock', 'low_stock', 'out_of_stock'])
    .optional()
    .default('all'),
  ownerEmail: z.string().trim().max(50).optional(),
  categoryName: z.string().trim().max(120).optional(),
  brandName: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z
    .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc', 'name_asc'])
    .optional()
    .default('newest'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminProductParamsSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .max(25)
    .regex(VALID_CATEGORY_ID_REGEX, 'Invalid CategoryID prefix.'),
});

const adminProductStatusBodySchema = z.object({
  isActive: z.enum(['Yes', 'No']),
});

const adminProductApprovalBodySchema = z
  .object({
    approvalStatus: z.enum(['Approved', 'Rejected', 'Pending', 'Suspended']),
    rejectionReason: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (b) =>
      b.approvalStatus !== 'Rejected' ||
      Boolean(b.rejectionReason && b.rejectionReason.trim().length >= 3),
    {
      message: 'Please provide a clear rejection reason (at least 3 characters).',
      path: ['rejectionReason'],
    }
  );

const adminProductRejectBodySchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(3, 'Please provide a clear rejection reason (at least 3 characters).')
    .max(500),
});

const adminRatingsQuerySchema = z.object({
  productId: z.string().trim().max(50).optional(),
  minRating: z.coerce.number().int().min(1).max(5).optional(),
  search: z.string().trim().max(120).optional(),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminOrdersQuerySchema = z.object({
  status: z
    .enum(['all', 'paid', 'pending', 'active', 'packed', 'not_packed', 'multi_seller'])
    .optional()
    .default('all'),
  paymentMode: z.string().trim().max(50).optional(),
  sellerEmail: z.string().trim().max(50).optional(),
  fromDate: dateOpt,
  toDate: dateOpt,
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['newest', 'oldest', 'amount_desc', 'amount_asc']).optional().default('newest'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminOrderParamsSchema = z.object({
  orderId: z.string().trim().min(1).max(50),
});

const adminCustomersQuerySchema = z.object({
  status: z.enum(['all', 'active', 'inactive']).optional().default('all'),
  search: z.string().trim().max(120).optional(),
  sortBy: z
    .enum(['newest', 'oldest', 'spend_desc', 'orders_desc', 'email_asc'])
    .optional()
    .default('newest'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminCustomerParamsSchema = z.object({
  mobile: z.string().trim().min(5).max(20),
});

const adminPaymentsQuerySchema = z.object({
  paymentStatus: z.enum(['all', 'PAID', 'Pending', 'ACTIVE']).optional().default('all'),
  paymentMode: z.string().trim().max(50).optional(),
  sellerEmail: z.string().trim().max(50).optional(),
  fromDate: dateOpt,
  toDate: dateOpt,
  search: z.string().trim().max(120).optional(),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminEarningsQuerySchema = z.object({
  fromDate: dateOpt,
  toDate: dateOpt,
  sellerEmail: z.string().trim().max(50).optional(),
});

const adminReportsQuerySchema = z.object({
  type: z
    .enum(['sales', 'sellers', 'products', 'categories', 'orders', 'customers'])
    .optional()
    .default('sales'),
  groupBy: z.enum(['day', 'week', 'month']).optional().default('day'),
  fromDate: dateOpt,
  toDate: dateOpt,
  format: z.enum(['json', 'csv']).optional().default('json'),
});

const adminLogsQuerySchema = z.object({
  type: z.enum(['all', 'order', 'seller', 'customer', 'rating', 'policy']).optional().default('all'),
  pageIndex: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const adminSettingsUpdateSchema = z
  .object({
    storeName: z.string().trim().min(2).max(80).optional(),
    supportEmail: z.string().trim().email().max(100).optional(),
    supportPhone: z.string().trim().max(25).optional(),
    deliveryFeeFlat: z.coerce.number().min(0).max(5000).optional(),
    freeDeliveryThreshold: z.coerce.number().min(0).max(100000).optional(),
    commissionPercent: z.coerce.number().min(0).max(60).optional(),
    minPayoutThreshold: z.coerce.number().min(0).max(100000).optional(),
    settlementCycleDays: z.coerce.number().int().min(1).max(90).optional(),
    returnWindowDays: z.coerce.number().int().min(0).max(60).optional(),
    sellerOnboardingMode: z.enum(['otp_auto_activate', 'review_required']).optional(),
    productPublishingMode: z.enum(['auto_publish', 'review_required']).optional(),
    maintenanceNotice: z.string().trim().max(300).optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), {
    message: 'Provide at least one rule field to update.',
  });

const adminProfileUpdateSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60).optional(),
    title: z.string().trim().min(2).max(60).optional(),
    department: z.string().trim().max(60).optional(),
    phone: z.string().trim().max(25).optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), {
    message: 'Provide at least one profile field to update.',
  });

module.exports = {
  adminSellerParamsSchema,
  adminSellerStatusBodySchema,
  adminSellerApprovalBodySchema,
  adminSellerRejectBodySchema,
  adminDashboardQuerySchema,
  adminSellersQuerySchema,
  adminProductsQuerySchema,
  adminProductParamsSchema,
  adminProductStatusBodySchema,
  adminProductApprovalBodySchema,
  adminProductRejectBodySchema,
  adminRatingsQuerySchema,
  adminOrdersQuerySchema,
  adminOrderParamsSchema,
  adminCustomersQuerySchema,
  adminCustomerParamsSchema,
  adminPaymentsQuerySchema,
  adminEarningsQuerySchema,
  adminReportsQuerySchema,
  adminLogsQuerySchema,
  adminSettingsUpdateSchema,
  adminProfileUpdateSchema,
};
