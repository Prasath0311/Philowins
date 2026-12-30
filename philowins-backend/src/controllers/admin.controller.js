const { adminService } = require('../services/admin.service');
const { sellerService } = require('../services/seller.service');

function wrap(fn) {
  return async (req, res, next) => {
    try {
      const data = await fn(req);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };
}

const adminController = {
  system: wrap(() => adminService.getSystemStatus()),
  capabilities: wrap(() => adminService.getCapabilities()),
  settingsGet: wrap(() => adminService.getSettings()),
  settingsUpdate: wrap((req) => adminService.updateSettings(req.body, req.user?.email)),
  profileUpdate: wrap((req) => adminService.updateAdminProfile(req.body, req.user?.email)),
  dashboard: wrap((req) => adminService.getDashboard(req.query)),

  sellerOptions: wrap(() => adminService.getSellerOptions()),
  sellersList: wrap((req) => adminService.listSellers(req.query)),
  sellerDetail: wrap((req) => adminService.getSellerDetail(req.params.email)),
  sellerUpdateStatus: wrap((req) =>
    adminService.updateSellerStatus(req.params.email, req.body.activeStatus)
  ),
  sellerApproveKyc: wrap((req) =>
    adminService.updateSellerBusinessApproval(req.params.email, {
      approvalStatus: 'Approved',
      rejectionReason: null,
    })
  ),
  sellerRejectKyc: wrap((req) =>
    adminService.updateSellerBusinessApproval(req.params.email, {
      approvalStatus: 'Rejected',
      rejectionReason: req.body.rejectionReason,
    })
  ),
  sellerUpdateApproval: wrap((req) =>
    adminService.updateSellerBusinessApproval(req.params.email, req.body)
  ),
  sellerDashboard: wrap((req) =>
    sellerService.getDashboard(req.params.email, req.query.date, { skipApprovalCheck: true })
  ),
  sellerProducts: wrap((req) =>
    sellerService.listProducts(req.params.email, req.query, { skipApprovalCheck: true })
  ),
  sellerOrders: wrap((req) =>
    sellerService.listOrders(req.params.email, req.query, { skipApprovalCheck: true })
  ),

  productsList: wrap((req) => adminService.listProducts(req.query)),
  productDetail: wrap((req) => adminService.getProductDetail(req.params.categoryId)),
  productUpdateStatus: wrap((req) =>
    adminService.updateProductStatus(req.params.categoryId, req.body.isActive)
  ),
  productApprove: wrap((req) =>
    adminService.updateProductApproval(
      req.params.categoryId,
      { approvalStatus: 'Approved', rejectionReason: null },
      req.user?.email || 'admin'
    )
  ),
  productReject: wrap((req) =>
    adminService.updateProductApproval(
      req.params.categoryId,
      { approvalStatus: 'Rejected', rejectionReason: req.body.rejectionReason },
      req.user?.email || 'admin'
    )
  ),
  productUpdateApproval: wrap((req) =>
    adminService.updateProductApproval(
      req.params.categoryId,
      req.body,
      req.user?.email || 'admin'
    )
  ),
  ratingsList: wrap((req) => adminService.listRatings(req.query)),

  categoriesList: wrap(() => adminService.getCategories()),
  ordersList: wrap((req) => adminService.listOrders(req.query)),
  orderDetail: wrap((req) => adminService.getOrderDetail(req.params.orderId)),

  customersList: wrap((req) => adminService.listCustomers(req.query)),
  customerDetail: wrap((req) => adminService.getCustomerDetail(req.params.mobile)),

  paymentsList: wrap((req) => adminService.listPayments(req.query)),
  earnings: wrap((req) => adminService.getEarnings(req.query)),
  promotions: wrap(() => adminService.getPromotions()),

  reports: async (req, res, next) => {
    try {
      const report = await adminService.getReport(req.query);
      if (req.query.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="philowins-${report.type}-report.csv"`
        );
        return res.status(200).send(report.csv);
      }
      return res.status(200).json({ success: true, data: report });
    } catch (err) {
      return next(err);
    }
  },

  notifications: wrap(() => adminService.getNotifications()),
  adminUsers: wrap(() => adminService.getAdminUsers()),
  activityLogs: wrap((req) => adminService.getActivityLogs(req.query)),

  unsupportedSellerKyc: (_req, _res, next) =>
    next(
      new (require('../utils/errors').NotImplementedFeatureError)(
        'Seller KYC Approval / Rejection',
        'Business verification documents and onboarding review workflows are not yet enabled.'
      )
    ),
  unsupportedCategoryWrite: (_req, _res, next) =>
    next(
      new (require('../utils/errors').NotImplementedFeatureError)(
        'Category Management Updates',
        'Category editing is locked in read-only mode to keep existing product listings consistent.'
      )
    ),
  unsupportedSettlements: (_req, _res, next) =>
    next(
      new (require('../utils/errors').NotImplementedFeatureError)(
        'Seller Settlements & Payouts',
        'Seller bank payouts require bank onboarding and payment gateway payout configuration.'
      )
    ),
  unsupportedRefunds: (_req, _res, next) =>
    next(
      new (require('../utils/errors').NotImplementedFeatureError)(
        'Returns & Refunds Processing',
        'Online refund processing requires payment gateway refund integration and return request tracking.'
      )
    ),
  unsupportedPromotionsWrite: (_req, _res, next) =>
    next(
      new (require('../utils/errors').NotImplementedFeatureError)(
        'Promotions & Coupons Updates',
        'Self-serve banner and coupon campaign editing is not enabled yet.'
      )
    ),
  unsupportedAdminUsersWrite: (_req, _res, next) =>
    next(
      new (require('../utils/errors').NotImplementedFeatureError)(
        'Team Account Provisioning',
        'Multi-operator account creation awaits dedicated team account onboarding.'
      )
    ),
};

module.exports = { adminController };
