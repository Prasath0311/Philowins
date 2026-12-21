const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { signAuthToken } = require('../src/utils/jwt');
const { resolveMediaUrlsDeep } = require('../src/utils/requestUrl');
const { createSellerService } = require('../src/services/seller.service');
const { createCartService } = require('../src/services/cart.service');
const { createOrdersService } = require('../src/services/orders.service');
const { createProductsService } = require('../src/services/products.service');

test('Seller dashboard service fixes swapped MaleCount/MaleKidsCount bug and adds Electronics count', async () => {
  const sellerSvc = createSellerService({
    sellerRepo: {
      getSellerDashboardData: async () => ({
        summary: { TotalSales: 12500, TotalOrders: 15, DailySales: 999, DailyOrders: 1 },
        totalSales: 12500,
        dailySales: 999,
        paidOrders: 15,
        pendingOrders: 2,
        todayPaidOrders: 1,
        todayProductsSold: 2,
        notPackedOrders: 3,
        chart: [{ PaymentStatus: 'PAID', Total: 15 }],
        rawProductCounts: {
          FemaleKidsCount: 43,
          MaleCount: 11, // Actually MaleKids in DB SP
          MaleKidsCount: 62, // Actually Mens in DB SP
          WomensCount: 117,
        },
        electronicsTotalCount: 5,
      }),
    },
  });

  const dashboard = await sellerSvc.getDashboard('seller@example.com', '2026-12-19');
  assert.equal(dashboard.activeProducts.womens, 117);
  assert.equal(dashboard.activeProducts.mens, 62);
  assert.equal(dashboard.activeProducts.maleKids, 11);
  assert.equal(dashboard.activeProducts.femaleKids, 43);
  assert.equal(dashboard.activeProducts.electronics, 5);
  assert.equal(dashboard.activeProducts.total, 238);
});

test('Cart service prevents IDOR deletion and blocks multi-size increment ambiguity', async () => {
  const cartSvc = createCartService({
    cartRepo: {
      getCartItemsByMobile: async () => ({
        items: [
          { CartId: 10, ProductId: 'WPID0001', ProductTitle: 'Kurti', Quantity: '1', Price: '499', Size: 'M' },
          { CartId: 11, ProductId: 'WPID0001', ProductTitle: 'Kurti', Quantity: '2', Price: '499', Size: 'L' },
        ],
        grandTotal: 1497,
      }),
      deleteCartItemById: async () => 1,
      incrementCartItemByProduct: async () => {},
    },
  });

  await assert.rejects(
    cartSvc.removeItem('9999999999', 999),
    (err) => err.statusCode === 404 && err.code === 'CART_ITEM_NOT_FOUND'
  );

  await assert.rejects(
    cartSvc.incrementItem('9999999999', 10),
    (err) => err.statusCode === 501 && err.code === 'FEATURE_REQUIRES_DB_SP_APPROVAL'
  );
});

test('Orders checkout computes server-authoritative totals and flags Electronics stock warning on confirm', async () => {
  let capturedTvp = null;
  let decrementedApparel = [];

  const ordersSvc = createOrdersService({
    cartRepo: {
      getCartItemsByMobile: async () => ({
        items: [
          { CartId: 1, ProductId: 'WPID0001', ProductTitle: 'Kurti', Quantity: '2', Price: '1', Size: 'M', ProductOwnerEmaiid: 's@test.com' },
          { CartId: 2, ProductId: 'EPID0001', ProductTitle: 'Neckband', Quantity: '1', Price: '1', Size: 'STD', ProductOwnerEmaiid: 's@test.com' },
        ],
        grandTotal: 3,
      }),
    },
    custRepo: {
      getDefaultAddressByMobile: async () => ({
        Name: 'Asha',
        UserEmailid: 'asha@test.com',
        HouseNo: '12A',
        City: 'Chennai',
        District: 'Chennai',
        State: 'TN',
        Country: 'India',
        Pincode: '600001',
      }),
    },
    prodService: {
      getProductDetail: async (id) =>
        id === 'WPID0001'
          ? {
              categoryId: 'WPID0001',
              segment: 'womens',
              productName: 'Cotton Kurti',
              finalPrice: 500,
              ownerEmail: 's@test.com',
              sizes: [{ size: 'M', available: true, stock: 5 }],
            }
          : {
              categoryId: 'EPID0001',
              segment: 'electronics',
              productName: 'Smart Neckband',
              finalPrice: 999,
              ownerEmail: 's@test.com',
              totalStock: 10,
              sizes: [{ size: 'STANDARD', available: true, stock: 10 }],
            },
    },
    ordersRepo: {
      insertOrderConfirmationTvp: async (rows) => {
        capturedTvp = rows;
      },
      getCustomerOrderDetailByOrderId: async () => [
        { OrderId: 'ORD1', PaymentStatus: 'Pending', CustomerPhone: '9876543210' },
      ],
      updateOrderPaymentTvp: async () => {},
      getConfirmedOrderItemsForStock: async () => [
        { OrderId: 'ORD1', ProductId: 'WPID0001', ProductSize: 'M', ProductQuantity: 2, CustomerEmail: 'asha@test.com' },
        { OrderId: 'ORD1', ProductId: 'EPID0001', ProductSize: 'STD', ProductQuantity: 1, CustomerEmail: 'asha@test.com' },
      ],
      markCartPaidAfterCheckout: async () => {},
      decrementApparelStockAfterPayment: async (id, sz, qty) => {
        decrementedApparel.push({ id, sz, qty });
      },
    },
  });

  const checkout = await ordersSvc.checkout(
    { mobile: '9876543210', email: 'asha@test.com' },
    { paymentMode: 'cash' }
  );
  assert.equal(checkout.totalAmount, 1999);
  assert.equal(capturedTvp.length, 2);
  assert.equal(capturedTvp[0].Amount, 1000);

  const confirm = await ordersSvc.confirmPayment(
    { mobile: '9876543210', email: 'asha@test.com' },
    'ORD1',
    { paymentMode: 'cash' }
  );
  assert.equal(confirm.paymentStatus, 'PAID');
  assert.deepEqual(decrementedApparel, [{ id: 'WPID0001', sz: 'M', qty: 2 }]);
  assert.equal(confirm.stockWarnings.length, 1);
  assert.equal(confirm.stockWarnings[0].categoryId, 'EPID0001');
});

test('Unsupported DB features cleanly return 501 FEATURE_REQUIRES_DB_SP_APPROVAL', async () => {
  const customerToken = signAuthToken({
    role: 'customer',
    mobile: '9876543210',
    email: 'buyer@example.com',
  });
  const sellerToken = signAuthToken({
    role: 'seller',
    mobile: '9876543211',
    email: 'seller@example.com',
  });

  const wishRes = await request(app).get('/api/v1/wishlist');
  assert.equal(wishRes.status, 501);

  const addrDel = await request(app)
    .delete('/api/v1/customer/addresses/1')
    .set('Authorization', `Bearer ${customerToken}`);
  assert.equal(addrDel.status, 501);

  const sellerPack = await request(app)
    .patch('/api/v1/seller/orders/ORD123/fulfillment')
    .set('Authorization', `Bearer ${sellerToken}`);
  assert.equal(sellerPack.status, 501);

  const caps = await request(app).get('/api/v1/meta/capabilities');
  assert.equal(caps.status, 200);
  assert.equal(caps.body.data.databaseSchemaPreserved, true);
  assert.equal(caps.body.data.superAdminSupported, false);
});

test('resolveMediaUrlsDeep resolves relative image paths per host without mutating cache', () => {
  const cachedPayload = {
    bentoSections: [
      { items: [{ categoryId: 'WPID0001', imageUrl: '/api/v1/products/WPID0001/images/1' }] },
    ],
    images: ['/api/v1/products/WPID0001/images/1', '/api/v1/products/WPID0001/images/2'],
  };

  const lanView = resolveMediaUrlsDeep(cachedPayload, 'http://192.168.1.24:5000');
  const webView = resolveMediaUrlsDeep(cachedPayload, 'http://localhost:5000');

  assert.equal(
    lanView.bentoSections[0].items[0].imageUrl,
    'http://192.168.1.24:5000/api/v1/products/WPID0001/images/1'
  );
  assert.equal(
    webView.bentoSections[0].items[0].imageUrl,
    'http://localhost:5000/api/v1/products/WPID0001/images/1'
  );
  assert.equal(
    lanView.images[1],
    'http://192.168.1.24:5000/api/v1/products/WPID0001/images/2'
  );
  // Original cached template stays host-agnostic
  assert.equal(
    cachedPayload.bentoSections[0].items[0].imageUrl,
    '/api/v1/products/WPID0001/images/1'
  );
});

test('Products service caches home feed and product image binary in memory', async () => {
  let homeCalls = 0;
  let imageCalls = 0;
  const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

  const prodSvc = createProductsService({
    repo: {
      getHomeRawFeeds: async () => {
        homeCalls += 1;
        return {
          bento: { girls: [], womens: [], boys: [], mens: [] },
          carousels: { girls: [], womens: [], boys: [], mens: [], electronics: [] },
        };
      },
      getProductImageBinaryBySlot: async () => {
        imageCalls += 1;
        return fakeJpeg;
      },
    },
  });

  await prodSvc.getHome({});
  await prodSvc.getHome({});
  assert.equal(homeCalls, 1);

  const img1 = await prodSvc.getProductImageBinary('WPID0001', 1);
  const img2 = await prodSvc.getProductImageBinary('WPID0001', 1);
  assert.equal(img1.mimeType, 'image/jpeg');
  assert.equal(img2.buffer.length, fakeJpeg.length);
  assert.equal(imageCalls, 1);

  prodSvc.invalidateProductImageCache('WPID0001', 1);
  await prodSvc.getProductImageBinary('WPID0001', 1);
  assert.equal(imageCalls, 2);
});
