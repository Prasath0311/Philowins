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
    ['post', '/api/v1/admin/sellers/vtmgodwin@gmail.com/approve-kyc'],
    ['post', '/api/v1/admin/sellers/vtmgodwin@gmail.com/reject-kyc'],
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
