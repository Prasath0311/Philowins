const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { signAuthToken } = require('../src/utils/jwt');
const { createAdminService } = require('../src/services/admin.service');
const { createPlatformRulesStore } = require('../src/config/platformRules');
const {
  adminProductsQuerySchema,
  adminOrdersQuerySchema,
  adminCustomersQuerySchema,
  adminReportsQuerySchema,
} = require('../src/validators/admin.validator');

test('Admin routes enforce JWT authentication and reject customer/seller tokens with 403', async () => {
  const unauthRes = await request(app).get('/api/v1/admin/dashboard');
  assert.equal(unauthRes.status, 401);

  const customerToken = signAuthToken({
    role: 'customer',
    mobile: '9876543210',
    email: 'buyer@test.com',
  });
  const custRes = await request(app)
    .get('/api/v1/admin/sellers')
    .set('Authorization', `Bearer ${customerToken}`);
  assert.equal(custRes.status, 403);
  assert.equal(custRes.body.error.code, 'FORBIDDEN');

  const sellerToken = signAuthToken({
    role: 'seller',
    mobile: '8072937582',
    email: 'vtmgodwin@gmail.com',
    userName: 'godwin',
  });
  const sellRes = await request(app)
    .get('/api/v1/admin/orders')
    .set('Authorization', `Bearer ${sellerToken}`);
  assert.equal(sellRes.status, 403);
});

test('Admin blocked schema-dependent write routes return 501 FEATURE_REQUIRES_DB_SP_APPROVAL', async () => {
  const adminToken = signAuthToken({
    role: 'admin',
    email: 'admin@philowins.local',
    userName: 'Philowins Admin',
  });

  const checks = [
    ['post', '/api/v1/admin/categories'],
    ['get', '/api/v1/admin/settlements'],
    ['post', '/api/v1/admin/settlements/initiate'],
    ['get', '/api/v1/admin/refunds'],
    ['post', '/api/v1/admin/refunds/ORD1/mark-refunded'],
    ['post', '/api/v1/admin/promotions'],
    ['post', '/api/v1/admin/users'],
  ];

  for (const [method, path] of checks) {
    const res = await request(app)[method](path).set('Authorization', `Bearer ${adminToken}`).send({});
    assert.equal(res.status, 501, `Expected 501 on ${method.toUpperCase()} ${path}`);
    assert.equal(res.body.error.code, 'FEATURE_REQUIRES_DB_SP_APPROVAL');
  }
});

test('Admin capabilities & users endpoints return real non-blocked metadata without SQL access', async () => {
  const adminToken = signAuthToken({
    role: 'admin',
    email: 'admin@philowins.local',
    userName: 'Philowins Admin',
  });

  const capRes = await request(app)
    .get('/api/v1/admin/capabilities')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(capRes.status, 200);
  assert.equal(capRes.body.data.databaseSchemaPreserved, true);
  assert.equal(capRes.body.data.modules.length, 16);

  const usersRes = await request(app)
    .get('/api/v1/admin/users')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(usersRes.status, 200);
  assert.equal(usersRes.body.data.rbacSupportedInDb, false);
  assert.equal(usersRes.body.data.roles.length, 5);
});

test('Admin service attributes 25-char truncated seller emails and prevents double counting multi-seller totals', async () => {
  const svc = createAdminService({
    prodService: { prewarmSlotOneImages: () => {}, invalidateHomeCache: () => {}, invalidateProductImageCache: () => {} },
    repo: {
      getAllSellersRaw: async () => [
        { id: 1, UserName: 'godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', Acc_CreatedDate: 'May 6 2025', ActiveStatus: 'ACTIVE' },
        { id: 3, UserName: 'GodwinS', Emailid: 'godwinkingofdotnet@gmail.com', Mobile: '7708026234', Acc_CreatedDate: 'May 17 2026', ActiveStatus: 'ACTIVE' },
      ],
      getProductAggregatesByOwner: async () => [
        { OwnerKey: 'vtmgodwin@gmail.com', Seg: 'womens', TotalCount: 117, ActiveCount: 116, InactiveCount: 1, OutOfStockCount: 3, LowStockCount: 2 },
        { OwnerKey: 'godwinkingofdotnet@gmail.', Seg: 'electronics', TotalCount: 2, ActiveCount: 2, InactiveCount: 0, OutOfStockCount: 0, LowStockCount: 1 },
      ],
      getOrderAggregatesByOwner: async () => [
        {
          OwnerKey: 'vtmgodwin@gmail.com',
          TotalOrders: 1,
          PaidOrders: 1,
          LegacyActiveOrders: 0,
          PendingOrders: 0,
          PaidUnits: 2,
          PaidGrossSales: 1000,
          LegacyActiveGrossSales: 0,
          PendingGrossSales: 0,
          PackedLines: 1,
          NotPackedLines: 0,
          LastOrderDate: '2026-12-20T10:00:00.000Z',
        },
        {
          OwnerKey: 'godwinkingofdotnet@gmail.',
          TotalOrders: 1,
          PaidOrders: 1,
          LegacyActiveOrders: 0,
          PendingOrders: 0,
          PaidUnits: 1,
          PaidGrossSales: 800,
          LegacyActiveGrossSales: 0,
          PendingGrossSales: 0,
          PackedLines: 0,
          NotPackedLines: 1,
          LastOrderDate: '2026-12-20T10:00:00.000Z',
        },
      ],
      getGlobalDashboardData: async () => ({
        mainCounts: { TotalCustomers: 13, ActiveCustomers: 10, TotalSellers: 2, ActiveSellers: 2, InactiveSellers: 0, TotalReviews: 1828 },
        orderSummary: {
          TotalOrders: 1,
          PaidOrders: 1,
          LegacyActiveOrders: 0,
          PendingOrders: 0,
          FullyPackedPaidOrders: 0,
          AwaitingPackPaidOrders: 1,
          MultiSellerOrders: 1,
          PaidOrderTotalSales: 1840, // 1000 + 800 + 40 delivery (single order total)
          PaidItemSales: 1800,
          LegacyActiveTotalSales: 0,
          PendingOrderTotalValue: 0,
        },
        cartSummary: { ActiveCartLines: 6, ActiveCartUnits: 8 },
        salesTrend: [{ Bucket: '2026-12-20', TotalOrders: 1, PaidOrders: 1, PaidSales: 1840, LegacyActiveOrders: 0, LegacyActiveSales: 0, PendingOrders: 0, PendingSales: 0 }],
        topProducts: [{ ProductId: 'EPID0001', ProductTitle: 'Buds', OwnerEmail: 'godwinkingofdotnet@gmail.', OrderCount: 1, UnitsSold: 1, GrossSales: 800, PaidSales: 800 }],
        recentOrders: [],
        recentSellers: [],
        recentCustomers: [],
        recentRatings: [],
      }),
      listGlobalOrdersPaged: async () => ({
        totalRecords: 1,
        headers: [
          {
            OrderId: 'ORD-MULTI-1',
            CreatedOn: '2026-12-20T10:00:00.000Z',
            PaymentStatus: 'PAID',
            PaymentMode: 'UPI',
            CustomerPhone: '9876543210',
            DeliveryCustomerName: 'Asha',
            ItemsSubtotal: 1800,
            DeliveryCharges: 40,
            OrderTotal: 1840,
            LineCount: 2,
            TotalQty: 3,
            SellerCount: 2,
            PackedLines: 1,
            NotPackedLines: 1,
          },
        ],
        lines: [
          { Id: 1, OrderId: 'ORD-MULTI-1', ProductId: 'WPID0001', ProductTitle: 'Kurti', Amount: 1000, ProductOwnerEmailId: 'vtmgodwin@gmail.com', PackingStatus: 'Packed' },
          { Id: 2, OrderId: 'ORD-MULTI-1', ProductId: 'EPID0001', ProductTitle: 'Buds', Amount: 800, ProductOwnerEmailId: 'godwinkingofdotnet@gmail.', PackingStatus: '' },
        ],
      }),
      getAdminOrderDetailById: async () => [
        {
          Id: 1,
          CreatedOn: '2026-12-20T10:00:00.000Z',
          OrderId: 'ORD-MULTI-1',
          ProductId: 'WPID0001',
          ProductTitle: 'Kurti',
          ProductSize: 'M',
          ProductColor: 'Blue',
          ProductQuantity: '2',
          Amount: 1000,
          TotalDeliveryCharges: 40,
          TotalAmount: 1840,
          PaymentMode: 'UPI',
          PaymentStatus: 'PAID',
          ProductOwnerEmailId: 'vtmgodwin@gmail.com',
          DeliveryCustomerName: 'Asha',
          PackingStatus: 'Packed',
        },
        {
          Id: 2,
          CreatedOn: '2026-12-20T10:00:00.000Z',
          OrderId: 'ORD-MULTI-1',
          ProductId: 'EPID0001',
          ProductTitle: 'Buds',
          ProductSize: 'STD',
          ProductColor: 'Black',
          ProductQuantity: '1',
          Amount: 800,
          TotalDeliveryCharges: 40,
          TotalAmount: 1840,
          PaymentMode: 'UPI',
          PaymentStatus: 'PAID',
          ProductOwnerEmailId: 'godwinkingofdotnet@gmail.',
          DeliveryCustomerName: 'Asha',
          PackingStatus: '',
        },
      ],
    },
  });

  const sellersList = await svc.listSellers();
  const secondSeller = sellersList.items.find((s) => s.email === 'godwinkingofdotnet@gmail.com');
  assert.equal(secondSeller.products.total, 2);
  assert.equal(secondSeller.orders.paidGrossSales, 800);

  const dash = await svc.getDashboard({ period: 'daily' });
  assert.equal(dash.kpis.confirmedPaidSales, 1840);
  assert.equal(dash.kpis.multiSellerOrders, 1);
  assert.equal(dash.topProducts[0].ownerEmail, 'godwinkingofdotnet@gmail.com');

  const orders = await svc.listOrders({ pageIndex: 1, pageSize: 20 });
  assert.equal(orders.items[0].isMultiSeller, true);
  assert.equal(orders.items[0].packingSummary, 'Partially Packed');
  assert.equal(orders.items[0].sellers.length, 2);

  const detail = await svc.getOrderDetail('ORD-MULTI-1');
  assert.equal(detail.isMultiSeller, true);
  assert.equal(detail.sellerGroups.length, 2);
  assert.equal(detail.sellerGroups[1].sellerEmail, 'godwinkingofdotnet@gmail.com');
  assert.equal(detail.sellerGroups[1].subtotal, 800);
});

test('Admin service updates seller status, product status & formats CSV reports safely', async () => {
  let cacheClearedFor = null;
  let homeCleared = false;
  const svc = createAdminService({
    prodService: {
      prewarmSlotOneImages: () => {},
      invalidateProductImageCache: (id) => {
        cacheClearedFor = id;
      },
      invalidateHomeCache: () => {
        homeCleared = true;
      },
    },
    repo: {
      updateSellerAccountActiveStatus: async (email, status) => (email === 'godwin@test.com' && status ? 1 : 0),
      setAdminProductActive: async (_cfg, id, isActive) => (id === 'WPID0001' && isActive ? 1 : 0),
      getAllSellersRaw: async () => [
        { id: 1, UserName: 'Godwin, Co.', Emailid: 'godwin@test.com', Mobile: '999', Acc_CreatedDate: '2026-01-01', ActiveStatus: 'ACTIVE' },
      ],
      getProductAggregatesByOwner: async () => [],
      getOrderAggregatesByOwner: async () => [],
    },
  });

  const sRes = await svc.updateSellerStatus('godwin@test.com', 'INACTIVE');
  assert.equal(sRes.updated, true);
  assert.equal(sRes.activeStatus, 'INACTIVE');

  const pRes = await svc.updateProductStatus('WPID0001', 'No');
  assert.equal(pRes.isActive, 'No');
  assert.equal(cacheClearedFor, 'WPID0001');
  assert.equal(homeCleared, true);

  const csvReport = await svc.getReport({ type: 'sellers' });
  assert.ok(csvReport.csv.includes('"Godwin, Co."'));
});

test('Admin settings rules apply live commission calculations & admin profile customization without touching DB', async () => {
  const store = createPlatformRulesStore({ persist: false, syncEnv: false });
  const svc = createAdminService({
    rulesStore: store,
    checkHealth: async () => ({
      main: { status: 'up' },
      cart: { status: 'up' },
      electronics: { status: 'up' },
      logger: { status: 'up' },
    }),
    repo: {
      getAllSellersRaw: async () => [
        { id: 1, UserName: 'godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', ActiveStatus: 'ACTIVE' },
      ],
      getOrderAggregatesByOwner: async () => [
        {
          OwnerKey: 'vtmgodwin@gmail.com',
          TotalOrders: 2,
          PaidOrders: 2,
          LegacyActiveOrders: 0,
          PendingOrders: 0,
          PaidUnits: 3,
          PaidGrossSales: 2000,
          LegacyActiveGrossSales: 0,
          PendingGrossSales: 0,
        },
      ],
      getEarningsBreakdownRaw: async () => ({ monthly: [], byMode: [] }),
      getGlobalDashboardData: async () => ({
        mainCounts: { TotalCustomers: 10, ActiveCustomers: 8, TotalSellers: 1, ActiveSellers: 1, InactiveSellers: 0, TotalReviews: 10 },
        orderSummary: { TotalOrders: 2, PaidOrders: 2, PaidOrderTotalSales: 2000, PaidItemSales: 2000 },
        cartSummary: { ActiveCartLines: 0, ActiveCartUnits: 0 },
        salesTrend: [],
        topProducts: [],
        recentOrders: [{ OrderId: 'ORD99', CreatedOn: '2026-12-22T10:00:00.000Z', PaymentStatus: 'PAID', PaymentMode: 'UPI', OrderTotal: 2000 }],
        recentSellers: [],
        recentCustomers: [],
        recentRatings: [],
      }),
    },
  });

  const before = await svc.getEarnings();
  assert.equal(before.commissionPercent, 0);
  assert.equal(before.totals.estimatedCommission, null);

  svc.updateSettings({ commissionPercent: 10, deliveryFeeFlat: 50, freeDeliveryThreshold: 799 }, 'admin@philowins.com');
  svc.updateAdminProfile({ displayName: 'Godwin Admin', title: 'Founder & Admin' }, 'admin@philowins.com');

  const afterEarn = await svc.getEarnings();
  assert.equal(afterEarn.commissionPercent, 10);
  assert.equal(afterEarn.totals.estimatedCommission, 200);
  assert.equal(afterEarn.totals.estimatedNetPayable, 1800);

  const usersInfo = svc.getAdminUsers();
  assert.equal(usersInfo.currentOperator.displayName, 'Godwin Admin');
  assert.equal(usersInfo.currentOperator.title, 'Founder & Admin');

  const logs = await svc.getActivityLogs({ type: 'policy', pageIndex: 1, pageSize: 10 });
  assert.ok(logs.totalRecords >= 1);
  assert.equal(logs.items[0].type, 'POLICY');
});

test('Admin query validators enforce pageSize 1..100 and valid enums', () => {
  const pq = adminProductsQuerySchema.parse({ segment: 'electronics', status: 'inactive', stockStatus: 'out_of_stock', pageSize: '100' });
  assert.equal(pq.pageSize, 100);
  const oq = adminOrdersQuerySchema.parse({ status: 'multi_seller', fromDate: '2026-01-01', toDate: '2026-12-31', pageSize: '50' });
  assert.equal(oq.status, 'multi_seller');
  const cq = adminCustomersQuerySchema.parse({ sortBy: 'spend_desc', pageSize: '10' });
  assert.equal(cq.pageSize, 10);
  const rq = adminReportsQuerySchema.parse({ type: 'categories', format: 'csv' });
  assert.equal(rq.format, 'csv');
});

test('Admin seller approval endpoints validate input and integrate BusinessRegistrationDetails cleanly', async () => {
  const adminToken = signAuthToken({
    role: 'admin',
    email: 'admin@philowins.local',
    userName: 'Philowins Admin',
  });

  const missingRejectReason = await request(app)
    .post('/api/v1/admin/sellers/vtmgodwin@gmail.com/reject-kyc')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({});
  assert.equal(missingRejectReason.status, 400);
  assert.equal(missingRejectReason.body.error.code, 'VALIDATION_ERROR');

  const invalidApprovalPatch = await request(app)
    .patch('/api/v1/admin/sellers/vtmgodwin@gmail.com/approval')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ approvalStatus: 'Rejected', rejectionReason: '' });
  assert.equal(invalidApprovalPatch.status, 400);
  assert.equal(invalidApprovalPatch.body.error.code, 'VALIDATION_ERROR');

  let storedReg = {
    BusinessRegistrationID: 9,
    BusinessName: 'Philowins',
    BusinessRegistrationAddress: '32/113 Middle St',
    OfficeAddress: '32/113 Middle St',
    BusinessType: 'LLP',
    BusinessRegistrationNumber: '123456',
    GSTIN: '122345',
    BusinessPAN: 'FBHPS2666P',
    YearOfEstablishment: '11 November 2026',
    BusinessCategory: 'Ecommerce',
    AccountHolderName: 'Godwin',
    BankName: 'hdfc',
    AccountNumber: '1234566464',
    IFSCCode: 'HDFC0001234',
    BranchName: 'Thiruvannamalai',
    CreatedDate: '2026-12-28T10:00:00Z',
    SellerEmail: 'vtmgodwin@gmail.com',
    ApprovalStatus: 'Pending',
    RejectionReason: null,
    ReviewedDate: null,
  };

  const svc = createAdminService({
    prodService: { prewarmSlotOneImages: () => {}, invalidateHomeCache: () => {}, invalidateProductImageCache: () => {} },
    repo: {
      getAllSellersRaw: async () => [
        { id: 1, UserName: 'Godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', Acc_CreatedDate: '2026-11-12', ActiveStatus: 'ACTIVE' },
        { id: 2, UserName: 'NewShop', Emailid: 'new@test.com', Mobile: '9999988888', Acc_CreatedDate: '2026-12-28', ActiveStatus: 'ACTIVE' },
      ],
      getSellerByEmailRaw: async (email) =>
        email.toLowerCase() === 'vtmgodwin@gmail.com'
          ? { id: 1, UserName: 'Godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', Acc_CreatedDate: '2026-11-12', ActiveStatus: 'ACTIVE' }
          : null,
      getAllBusinessRegistrationsRaw: async () => ({
        tableSupported: true,
        hasApprovalColumns: true,
        rows: [storedReg],
      }),
      getBusinessRegistrationByEmail: async (email) => ({
        tableSupported: true,
        hasApprovalColumns: true,
        record: email.toLowerCase() === 'vtmgodwin@gmail.com' ? storedReg : null,
      }),
      updateSellerBusinessApproval: async (_email, { approvalStatus, rejectionReason }) => {
        storedReg = {
          ...storedReg,
          ApprovalStatus: approvalStatus,
          RejectionReason: rejectionReason,
          ReviewedDate: '2026-12-28T12:30:00Z',
        };
        return {
          rowsAffected: 1,
          latest: { tableSupported: true, hasApprovalColumns: true, record: storedReg },
        };
      },
      getProductAggregatesByOwner: async () => [],
      getOrderAggregatesByOwner: async () => [],
      getEarningsBreakdownRaw: async () => ({ monthly: [], byMode: [] }),
      getGlobalDashboardData: async () => ({
        mainCounts: { TotalCustomers: 10, ActiveCustomers: 8, TotalSellers: 2, ActiveSellers: 2, InactiveSellers: 0, TotalReviews: 0 },
        orderSummary: { TotalOrders: 0, PaidOrders: 0, PaidOrderTotalSales: 0, PaidItemSales: 0 },
        cartSummary: { ActiveCartLines: 0, ActiveCartUnits: 0 },
        salesTrend: [],
        topProducts: [],
        recentOrders: [],
        recentSellers: [],
        recentCustomers: [],
        recentRatings: [],
      }),
    },
  });

  const dash = await svc.getDashboard({ period: 'daily' });
  assert.equal(dash.kpis.pendingSellerApprovals, 1);

  const sellersList = await svc.listSellers({ status: 'pending_approval' });
  assert.equal(sellersList.summary.pendingApprovals, 1);
  assert.equal(sellersList.totalRecords, 1);
  assert.equal(sellersList.items[0].businessName, 'Philowins');
  assert.equal(sellersList.items[0].approvalStatus, 'Pending');

  const detailBefore = await svc.getSellerDetail('vtmgodwin@gmail.com');
  assert.equal(detailBefore.extendedProfileSupported, true);
  assert.equal(detailBefore.approvalStatus, 'Pending');
  assert.equal(detailBefore.businessRegistration.businessPAN, 'FBHPS2666P');

  const approvedRes = await svc.updateSellerBusinessApproval('vtmgodwin@gmail.com', {
    approvalStatus: 'Approved',
    rejectionReason: null,
  });
  assert.equal(approvedRes.approvalStatus, 'Approved');

  const dashAfter = await svc.getDashboard({ period: 'daily' });
  assert.equal(dashAfter.kpis.pendingSellerApprovals, 0);
});

test('Admin service exposes seller profilePhotoUrl across dashboard, listSellers, and getSellerDetail', async () => {
  const updatedAt = '2026-12-28T14:25:00.000Z';
  const svc = createAdminService({
    prodService: { prewarmSlotOneImages: () => {}, invalidateHomeCache: () => {}, invalidateProductImageCache: () => {} },
    repo: {
      getAllSellersRaw: async () => [
        { id: 1, UserName: 'Godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', Acc_CreatedDate: '2026-11-12', ActiveStatus: 'ACTIVE' },
        { id: 2, UserName: 'NoPhotoShop', Emailid: 'nophoto@test.com', Mobile: '9999988888', Acc_CreatedDate: '2026-12-28', ActiveStatus: 'ACTIVE' },
      ],
      getSellerByEmailRaw: async (email) =>
        email.toLowerCase() === 'vtmgodwin@gmail.com'
          ? { id: 1, UserName: 'Godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', Acc_CreatedDate: '2026-11-12', ActiveStatus: 'ACTIVE' }
          : null,
      getAllSellerProfilePhotosMetaRaw: async () => ({
        tableSupported: true,
        rows: [
          {
            SellerEmail: 'vtmgodwin@gmail.com',
            ContentType: 'image/png',
            FileName: 'godwin-avatar.png',
            UpdatedOn: updatedAt,
            ByteSize: 128,
          },
        ],
      }),
      getSellerProfilePhotoMetaByEmail: async (email) => ({
        tableSupported: true,
        record:
          email.toLowerCase() === 'vtmgodwin@gmail.com'
            ? {
                SellerEmail: 'vtmgodwin@gmail.com',
                ContentType: 'image/png',
                FileName: 'godwin-avatar.png',
                UpdatedOn: updatedAt,
                ByteSize: 128,
              }
            : null,
      }),
      getAllBusinessRegistrationsRaw: async () => ({ tableSupported: true, hasApprovalColumns: true, rows: [] }),
      getBusinessRegistrationByEmail: async () => ({ tableSupported: true, hasApprovalColumns: true, record: null }),
      getProductAggregatesByOwner: async () => [],
      getOrderAggregatesByOwner: async () => [],
      getEarningsBreakdownRaw: async () => ({ monthly: [], byMode: [] }),
      getGlobalDashboardData: async () => ({
        mainCounts: { TotalCustomers: 10, ActiveCustomers: 8, TotalSellers: 2, ActiveSellers: 2, InactiveSellers: 0, TotalReviews: 0 },
        orderSummary: { TotalOrders: 0, PaidOrders: 0, PaidOrderTotalSales: 0, PaidItemSales: 0 },
        cartSummary: { ActiveCartLines: 0, ActiveCartUnits: 0 },
        salesTrend: [],
        topProducts: [],
        recentOrders: [],
        recentSellers: [],
        recentCustomers: [],
        recentRatings: [],
      }),
    },
  });

  const expectedPath = `/api/v1/seller/profile-photo/1?v=${Date.parse(updatedAt)}`;

  const listRes = await svc.listSellers({ status: 'all' });
  const seller1 = listRes.items.find((x) => x.id === 1);
  const seller2 = listRes.items.find((x) => x.id === 2);
  assert.equal(seller1.hasProfilePhoto, true);
  assert.equal(seller1.profilePhotoUrl, expectedPath);
  assert.equal(seller2.hasProfilePhoto, false);
  assert.equal(seller2.profilePhotoUrl, null);

  const detailRes = await svc.getSellerDetail('vtmgodwin@gmail.com');
  assert.equal(detailRes.seller.hasProfilePhoto, true);
  assert.equal(detailRes.seller.profilePhotoUrl, expectedPath);
  assert.equal(detailRes.profilePhoto.profilePhotoUrl, expectedPath);
  assert.equal(detailRes.profilePhoto.fileName, 'godwin-avatar.png');

  const dashRes = await svc.getDashboard({ period: 'daily' });
  const dashSeller1 = dashRes.sellerPerformance.find((x) => x.id === 1);
  assert.equal(dashSeller1.profilePhotoUrl, expectedPath);
});

test('Admin service formats COD paymentDisplayStatus as COD instead of PAID across activity and notifications', async () => {
  const svc = createAdminService({
    prodService: { prewarmSlotOneImages: () => {}, invalidateHomeCache: () => {}, invalidateProductImageCache: () => {} },
    repo: {
      getAllSellersRaw: async () => [],
      getAllBusinessRegistrationsRaw: async () => ({ tableSupported: true, hasApprovalColumns: true, rows: [] }),
      getAllSellerProfilePhotosMetaRaw: async () => ({ tableSupported: true, rows: [] }),
      getProductAggregatesByOwner: async () => [],
      getOrderAggregatesByOwner: async () => [],
      getNotificationsSignalsRaw: async () => ({
        accountSignals: { InactiveSellers: 0, UnverifiedCustomers: 0 },
        lowStockItems: [],
        recentOrders: [
          {
            OrderId: 'ORD_COD_1',
            PaymentMode: 'cash',
            PaymentStatus: 'PAID',
            PackingStatus: null,
            DeliveryCustomerName: 'Prasath',
            CustomerPhone: '9876543210',
            ProductOwnerEmailId: 'vtmgodwin@gmail.com',
            Amount: 500,
            TotalAmount: 500,
          },
        ],
        errorCount: 0,
      }),
      getGlobalDashboardData: async () => ({
        mainCounts: { TotalCustomers: 1, ActiveCustomers: 1, TotalSellers: 1, ActiveSellers: 1, InactiveSellers: 0, TotalReviews: 0 },
        orderSummary: { TotalOrders: 1, PaidOrders: 1, PaidOrderTotalSales: 500, PaidItemSales: 500 },
        cartSummary: { ActiveCartLines: 0, ActiveCartUnits: 0 },
        salesTrend: [],
        topProducts: [],
        recentOrders: [
          {
            OrderId: 'ORD_COD_1',
            CreatedOn: '2026-12-28T10:00:00Z',
            PaymentMode: 'cash',
            PaymentStatus: 'PAID',
            DeliveryCustomerName: 'Prasath',
            CustomerPhone: '9876543210',
            ItemCount: 1,
            OrderTotal: 500,
          },
          {
            OrderId: 'ORD_UPI_2',
            CreatedOn: '2026-12-28T11:00:00Z',
            PaymentMode: 'UPI',
            PaymentStatus: 'PAID',
            DeliveryCustomerName: 'Ananya',
            CustomerPhone: '9999999999',
            ItemCount: 1,
            OrderTotal: 800,
          },
        ],
        recentSellers: [],
        recentCustomers: [],
        recentRatings: [],
      }),
    },
  });

  const dash = await svc.getDashboard({ period: 'daily' });
  const codActivity = dash.recentActivities.find((a) => a.id === 'order-ORD_COD_1');
  const upiActivity = dash.recentActivities.find((a) => a.id === 'order-ORD_UPI_2');
  assert.equal(codActivity.title, 'Order ORD_COD_1 (COD)');
  assert.equal(upiActivity.title, 'Order ORD_UPI_2 (PAID)');

  const notif = await svc.getNotifications();
  assert.equal(notif.alerts[0].title, 'Order ORD_COD_1 · COD (Not Packed)');

  const logs = await svc.getActivityLogs({ type: 'order' });
  const codLog = logs.items.find((i) => i.id === 'order-ORD_COD_1');
  assert.match(codLog.action, /COD/);
  assert.doesNotMatch(codLog.action, /PAID/);
});

test('Admin product approval workflow approves, rejects with reason, guards premature activation, and handles dashboard/notifications', async () => {
  const adminToken = signAuthToken({
    role: 'admin',
    email: 'admin@philowins.local',
    userName: 'Philowins Admin',
  });

  // HTTP validation guard on /products/:categoryId/reject
  const badRejectRes = await request(app)
    .post('/api/v1/admin/products/WPID0001/reject')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ rejectionReason: 'no' });
  assert.equal(badRejectRes.status, 400);

  const badCatRes = await request(app)
    .post('/api/v1/admin/products/INVALID99/approve')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({});
  assert.equal(badCatRes.status, 400);

  const activeFlags = new Map([
    ['WPID0001', 'Yes'],
    ['EPID0099', 'No'],
  ]);
  const approvals = new Map([
    [
      'EPID0099',
      {
        ProductApprovalID: 1,
        CategoryID: 'EPID0099',
        ProductSegment: 'electronics',
        SellerEmail: 'vtmgodwin@gmail.com',
        ApprovalStatus: 'Pending',
        SubmissionType: 'New',
        RejectionReason: null,
        SubmittedDate: '2026-12-28T10:00:00Z',
        ReviewedBy: null,
        ReviewedDate: null,
      },
    ],
  ]);

  const svc = createAdminService({
    prodService: { prewarmSlotOneImages: () => {}, invalidateHomeCache: () => {}, invalidateProductImageCache: () => {} },
    repo: {
      getAllSellersRaw: async () => [
        { id: 1, UserName: 'godwin', Emailid: 'vtmgodwin@gmail.com', Mobile: '8072937582', Acc_CreatedDate: 'May 6 2025', ActiveStatus: 'ACTIVE' },
      ],
      getAllBusinessRegistrationsRaw: async () => ({ tableSupported: true, hasApprovalColumns: true, rows: [] }),
      getAllSellerProfilePhotosMetaRaw: async () => ({ tableSupported: true, rows: [] }),
      getProductAggregatesByOwner: async () => [],
      getOrderAggregatesByOwner: async () => [],
      getAllProductApprovalsRaw: async () => ({ tableSupported: true, rows: Array.from(approvals.values()) }),
      getProductApprovalByCategoryId: async (cid) => ({
        tableSupported: true,
        record: approvals.get(cid) || null,
      }),
      getAdminProductDetailRaw: async (cfg, cid) => {
        if (cid === 'WPID0001') {
          return {
            SegKey: 'womens',
            CategoryID: 'WPID0001',
            ProductName: 'Legacy Silk Saree',
            BrandName: 'Philowins',
            CategoryName: 'Sarees',
            OwnerEmailId: 'vtmgodwin@gmail.com',
            IsActive: activeFlags.get('WPID0001'),
            Price: 1200,
            FinalPrice: 999,
            ComputedTotalStock: 10,
          };
        }
        if (cid === 'EPID0099') {
          return {
            SegKey: 'electronics',
            CategoryID: 'EPID0099',
            ProductName: 'Wireless Buds Pro',
            BrandName: 'RMT',
            CategotyType: 'Electronics',
            OwnerEmailID: 'vtmgodwin@gmail.com',
            IsActive: activeFlags.get('EPID0099'),
            MRPPrice: 1999,
            FinalPrice: 1299,
            TotalStock: 25,
          };
        }
        return null;
      },
      listGlobalProductsPaged: async ({ status }) => {
        const all = [
          {
            SegKey: 'womens',
            CategoryID: 'WPID0001',
            ProductName: 'Legacy Silk Saree',
            BrandName: 'Philowins',
            CategoryName: 'Sarees',
            OwnerEmailId: 'vtmgodwin@gmail.com',
            IsActive: activeFlags.get('WPID0001'),
            Price: 1200,
            FinalPrice: 999,
            ComputedTotalStock: 10,
          },
          {
            SegKey: 'electronics',
            CategoryID: 'EPID0099',
            ProductName: 'Wireless Buds Pro',
            BrandName: 'RMT',
            CategotyType: 'Electronics',
            OwnerEmailID: 'vtmgodwin@gmail.com',
            IsActive: activeFlags.get('EPID0099'),
            MRPPrice: 1999,
            FinalPrice: 1299,
            TotalStock: 25,
          },
        ].filter((r) => status === 'all' || (status === 'active' ? r.IsActive === 'Yes' : r.IsActive !== 'Yes'));
        return {
          rows: all,
          totalRecords: all.length,
          segmentCounts: { womens: 1, mens: 0, girls: 0, boys: 0, electronics: 1 },
        };
      },
      getRatingSummariesForIds: async () => new Map(),
      updateProductApprovalDecision: async (cid, { segment, sellerEmail, approvalStatus, rejectionReason, reviewedBy }) => {
        const rec = {
          ProductApprovalID: 1,
          CategoryID: cid,
          ProductSegment: segment,
          SellerEmail: sellerEmail,
          ApprovalStatus: approvalStatus,
          SubmissionType: 'New',
          RejectionReason: rejectionReason,
          SubmittedDate: '2026-12-28T10:00:00Z',
          ReviewedBy: reviewedBy,
          ReviewedDate: '2026-12-28T12:00:00Z',
        };
        approvals.set(cid, rec);
        return { updated: true, record: rec };
      },
      setAdminProductActive: async (_cfg, cid, isActive) => {
        activeFlags.set(cid, isActive);
        return 1;
      },
      getGlobalDashboardData: async () => ({
        mainCounts: { TotalCustomers: 1, ActiveCustomers: 1, TotalSellers: 1, ActiveSellers: 1, InactiveSellers: 0, TotalReviews: 0 },
        orderSummary: { TotalOrders: 0, PaidOrders: 0, PaidOrderTotalSales: 0, PaidItemSales: 0 },
        cartSummary: { ActiveCartLines: 0, ActiveCartUnits: 0 },
        salesTrend: [],
        topProducts: [],
        recentOrders: [],
        recentSellers: [],
        recentCustomers: [],
        recentRatings: [],
      }),
      getNotificationsSignalsRaw: async () => ({
        accountSignals: { InactiveSellers: 0, UnverifiedCustomers: 0 },
        lowStockItems: [],
        recentOrders: [],
        errorCount: 0,
      }),
    },
  });

  // Dashboard & Notifications show 1 pending product approval initially
  const dash1 = await svc.getDashboard({ period: 'daily' });
  assert.equal(dash1.kpis.pendingProductApprovals, 1);
  const notif1 = await svc.getNotifications();
  assert.ok(notif1.alerts.some((a) => a.id === 'pending-product-approvals'));

  // Pending filter returns only EPID0099; legacy WPID0001 remains Approved
  const pendingList = await svc.listProducts({ approvalStatus: 'pending' });
  assert.equal(pendingList.totalRecords, 1);
  assert.equal(pendingList.items[0].categoryId, 'EPID0099');
  assert.equal(pendingList.items[0].approvalStatus, 'Pending');

  // Cannot directly toggle IsActive='Yes' before Admin approves
  await assert.rejects(
    svc.updateProductStatus('EPID0099', 'Yes'),
    (err) => err.statusCode === 409 && err.code === 'PRODUCT_APPROVAL_REQUIRED'
  );

  // Reject with clear reason
  const rejRes = await svc.updateProductApproval(
    'EPID0099',
    { approvalStatus: 'Rejected', rejectionReason: 'Upload clearer box image' },
    'admin@philowins.local'
  );
  assert.equal(rejRes.approvalStatus, 'Rejected');
  assert.equal(rejRes.isActive, 'No');
  assert.equal(activeFlags.get('EPID0099'), 'No');

  // Approve -> flips IsActive to 'Yes' and clears RejectionReason
  const appRes = await svc.updateProductApproval(
    'EPID0099',
    { approvalStatus: 'Approved' },
    'admin@philowins.local'
  );
  assert.equal(appRes.approvalStatus, 'Approved');
  assert.equal(appRes.isActive, 'Yes');
  assert.equal(appRes.rejectionReason, null);
  assert.equal(activeFlags.get('EPID0099'), 'Yes');

  const dash2 = await svc.getDashboard({ period: 'daily' });
  assert.equal(dash2.kpis.pendingProductApprovals, 0);
});

test('Admin service coalesces/caches heavy lookups, serves lightweight sellerOptions, and invalidates on updates', async () => {
  let sellersCalls = 0;
  let customersCalls = 0;
  let ordersCalls = 0;
  let paymentsCalls = 0;
  let bizCalls = 0;
  let storedStatus = 'INACTIVE';

  const svc = createAdminService({
    prodService: { prewarmSlotOneImages: () => {} },
    repo: {
      getAllSellersRaw: async () => {
        sellersCalls += 1;
        return [
          {
            id: 10,
            UserName: 'FastShop',
            Emailid: 'fast@shop.com',
            Mobile: '9999900000',
            Acc_CreatedDate: '2026-12-01',
            ActiveStatus: storedStatus,
          },
        ];
      },
      getSellerByEmailRaw: async () => ({
        id: 10,
        UserName: 'FastShop',
        Emailid: 'fast@shop.com',
        Mobile: '9999900000',
        ActiveStatus: storedStatus,
      }),
      updateSellerAccountActiveStatus: async (_email, nextStatus) => {
        storedStatus = nextStatus;
        return 1;
      },
      getAllBusinessRegistrationsRaw: async () => {
        bizCalls += 1;
        return {
          tableSupported: true,
          hasApprovalColumns: true,
          rows: [
            {
              BusinessRegistrationID: 5,
              BusinessName: 'Fast Shop Pvt Ltd',
              SellerEmail: 'fast@shop.com',
              ApprovalStatus: 'Approved',
              CreatedDate: '2026-12-01',
            },
          ],
        };
      },
      getCustomersOverviewData: async () => {
        customersCalls += 1;
        return {
          customers: [
            { id: 1, Emailid: 'cust@test.com', Mobile: '8888800000', IsActive: 'ACTIVE', OTPverified: 'YES', Acc_CreateDate: '2026-12-10' },
          ],
          addresses: [{ MobileNo: '8888800000', Name: 'Asha', City: 'Madurai', State: 'TN', Pincode: '625001', DefaultAddress: 'YES' }],
          orderAggs: [],
        };
      },
      listGlobalOrdersPaged: async () => {
        ordersCalls += 1;
        return { headers: [], lines: [], totalRecords: 0 };
      },
      listPaymentsPaged: async () => {
        paymentsCalls += 1;
        return { rows: [], linesByOrder: [], totalRecords: 0, summary: {} };
      },
    },
  });

  // Seller options fetches only lightweight sellers + business registrations without products/orders scans
  const [opt1, opt2] = await Promise.all([svc.getSellerOptions(), svc.getSellerOptions()]);
  assert.equal(opt1.items.length, 1);
  assert.equal(opt1.items[0].businessName, 'Fast Shop Pvt Ltd');
  assert.equal(opt2.items[0].email, 'fast@shop.com');
  assert.equal(sellersCalls, 1);
  assert.equal(bizCalls, 1);

  // Customers cache serves multiple filter/sort/page queries from one snapshot
  await svc.listCustomers({ status: 'all', pageIndex: 1 });
  await svc.listCustomers({ status: 'active', search: 'asha', pageIndex: 1 });
  assert.equal(customersCalls, 1);

  // Orders & payments coalesce and hit cache, reusing cached sellers
  await svc.listOrders({ status: 'all', pageIndex: 1 });
  await svc.listOrders({ status: 'all', pageIndex: 1 });
  await svc.listPayments({ paymentStatus: 'all', pageIndex: 1 });
  await svc.listPayments({ paymentStatus: 'all', pageIndex: 1 });
  assert.equal(ordersCalls, 1);
  assert.equal(paymentsCalls, 1);
  assert.equal(sellersCalls, 1);

  // Mutation clears cache so subsequent reads reflect updated status
  await svc.updateSellerStatus('fast@shop.com', 'ACTIVE');
  const optAfter = await svc.getSellerOptions();
  assert.equal(optAfter.items[0].activeStatus, 'ACTIVE');
  assert.equal(sellersCalls, 2);
});

test('Compression middleware gzips JSON responses >= 1KB cleanly when client accepts gzip', async () => {
  const adminToken = signAuthToken({
    role: 'admin',
    email: 'admin@philowins.local',
    userName: 'Philowins Admin',
  });

  const res = await request(app)
    .get('/api/v1/admin/capabilities')
    .set('Authorization', `Bearer ${adminToken}`)
    .set('Accept-Encoding', 'gzip');

  assert.equal(res.status, 200);
  assert.equal(res.headers['content-encoding'], 'gzip');
  assert.equal(res.body.data.databaseSchemaPreserved, true);
  assert.equal(res.body.data.modules.length, 16);
});

test('Database pool factory shares pools for identical DB targets and separates distinct DB names', () => {
  const { createOrReusePool, getPoolTargetKey } = require('../src/config/database/poolFactory');
  assert.notEqual(getPoolTargetKey('db_alpha'), getPoolTargetKey('db_beta'));
  const p1 = createOrReusePool('shared_perf_test_db');
  const p2 = createOrReusePool('shared_perf_test_db');
  const p3 = createOrReusePool('distinct_perf_test_db');
  assert.equal(p1, p2);
  assert.notEqual(p1, p3);
});
