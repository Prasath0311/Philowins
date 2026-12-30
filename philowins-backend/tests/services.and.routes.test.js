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
const { createCustomerService } = require('../src/services/customer.service');
const {
  createSellerProductSchema,
  updateSellerProductSchema,
} = require('../src/validators/seller.validator');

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
  assert.equal(dashboard.kpis.refunds, 0);
  assert.equal(dashboard.kpis.returns, 0);
});

test('Seller service lists products across all 5 categories with date filter and stock sum fallback', async () => {
  const calls = [];
  const sellerSvc = createSellerService({
    sellerRepo: {
      listSellerProductsPaged: async (_email, cfg, _pageIndex, _pageSize, date) => {
        calls.push({ segment: cfg.segment, date });
        if (cfg.segment === 'mens') {
          return {
            totalRecords: 1,
            rows: [
              {
                CategoryID: 'MPID0001',
                CategoryName: 'Shirts',
                ProductName: 'Mens Linen Shirt',
                BrandName: 'Philowins',
                Price: '999',
                Discount: '50',
                FinalPrice: '499',
                DateAdded: '2025-08-21 19:13:38',
                StockQuantityForXSMALL: '1',
                StockQuantityForSMALL: '2',
                StockQuantityForMEDIUM: '1',
                TotalStock: null,
              },
            ],
          };
        }
        if (cfg.segment === 'girls') {
          return {
            totalRecords: 1,
            rows: [
              {
                CategoryID: 'FKPID0001',
                CategoryName: 'Kids',
                ProductName: 'Cotton Frocks',
                BrandName: 'KSSK',
                Price: '550',
                Discount: '30',
                FinalPrice: '385',
                DateAdded: '2025-08-28 14:40:54',
                TotalStock: 2,
              },
            ],
          };
        }
        if (cfg.segment === 'electronics') {
          return {
            totalRecords: 1,
            rows: [
              {
                CategoryID: 'EPID0005',
                CreatedDate: 'Mar 24 2026 11:54PM',
                CategotyType: 'Electronics',
                ProductName: 'Speaker Sound Bar',
                BrandName: 'RMT',
                Color: 'Green',
                ModelNumber: 'RMT837',
                ModelName: 'GT112',
                BoxContents: 'Sound bar with C type charger',
                AgeRange: 'Adult',
                Country: 'China',
                NumberofItems: '2',
                GlobalTradeIdentificationNumber: 'Nill',
                Manufacturer: 'RMT',
                ImporterContactInformation: 'RMT',
                ManufacturerContactInformation: 'RMT',
                PackerContactInformation: 'philowins fashion studio',
                ItemTypeName: 'Speaker',
                WarrantyDescription: '1 year',
                BatteryCharge: '1 Hours',
                BatteryAverage: '12 Hours',
                AudioDriverType: 'Dynamic Driver',
                NetworkConnectivityTechnology: 'Bluetooth',
                WirelessTechnologyType: 'Bluetooth',
                BluetoothRange: '10 meter',
                BluetoothVersion: '5.3',
                MRPPrice: '1999',
                FinalPrice: '899',
                Discount: '55',
                TotalStock: '7',
                ProductList: 'Sound Bar',
                ProductType: 'Wireless and Bluetooth',
                SoundMode: 'Movie / Music Mode',
                OutputPower: '10W',
                LoudSpeakerFrequencyRange: '20 Hz - 40 Hz',
              },
            ],
          };
        }
        return { totalRecords: 0, rows: [] };
      },
    },
  });

  const allRes = await sellerSvc.listProducts('seller@example.com', {
    segment: 'all',
    date: '2025-08-28',
    pageIndex: 1,
    pageSize: 20,
  });

  assert.equal(calls.length, 5);
  assert.equal(calls[0].date, '2025-08-28');
  assert.equal(allRes.segment, 'all');
  assert.equal(allRes.totalRecords, 3);
  const elecItem = allRes.items.find((i) => i.categoryId === 'EPID0005');
  assert.equal(elecItem.modelNumber, 'RMT837');
  assert.equal(elecItem.outputPower, '10W');
  assert.equal(elecItem.totalStock, 7);
  const mensItem = allRes.items.find((i) => i.categoryId === 'MPID0001');
  assert.equal(mensItem.totalStock, 4);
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
      incrementCartItemByProduct: async () => { },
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
      updateOrderPaymentTvp: async () => { },
      getConfirmedOrderItemsForStock: async () => [
        { OrderId: 'ORD1', ProductId: 'WPID0001', ProductSize: 'M', ProductQuantity: 2, CustomerEmail: 'asha@test.com' },
        { OrderId: 'ORD1', ProductId: 'EPID0001', ProductSize: 'STD', ProductQuantity: 1, CustomerEmail: 'asha@test.com' },
      ],
      markCartPaidAfterCheckout: async () => { },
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

  const addrPut = await request(app)
    .put('/api/v1/customer/addresses/1')
    .set('Authorization', `Bearer ${customerToken}`);
  assert.equal(addrPut.status, 501);

  const sellerPack = await request(app)
    .patch('/api/v1/seller/orders/ORD123/fulfillment')
    .set('Authorization', `Bearer ${sellerToken}`);
  assert.equal(sellerPack.status, 501);

  const caps = await request(app).get('/api/v1/meta/capabilities');
  assert.equal(caps.status, 200);
  assert.equal(caps.body.data.databaseSchemaPreserved, true);
  assert.equal(caps.body.data.superAdminSupported, false);
  assert.equal(caps.body.data.limitations.addressDeleteSupported, true);
  assert.equal(caps.body.data.limitations.addressSingleDefaultSupported, true);
  assert.equal(caps.body.data.limitations.sellerProductEditOrDeactivate, true);
  assert.equal(caps.body.data.limitations.sellerProductDeleteSupported, true);
  assert.equal(caps.body.data.limitations.sellerImageRemoveSupported, true);
});

test('Seller service supports product edit, active/deactive toggle, delete, and image removal without schema changes', async () => {
  const updatedApparel = [];
  const toggled = [];
  const clearedSlots = [];

  const svc = createSellerService({
    sellerRepo: {
      updateApparelProduct: async (cfg, owner, categoryId, patch) => {
        updatedApparel.push({ segment: cfg.segment, owner, categoryId, patch });
        return 1;
      },
      getSellerProductDetailRaw: async () => ({
        CategoryID: 'WPID0010',
        OwnerEmailId: 'seller@example.com',
        ProductName: 'Silk Kurti',
        BrandName: 'Philowins',
        CategoryName: 'Kurtis',
        Price: '1000',
        Discount: '20',
        FinalPrice: '800',
        IsActive: 'Yes',
        hasImg1: 1,
        hasImg2: 0,
      }),
      setSellerProductActive: async (_cfg, owner, categoryId, isActive) => {
        toggled.push({ owner, categoryId, isActive });
        return 1;
      },
      deleteSellerProduct: async (_cfg, _owner, categoryId) =>
        categoryId === 'WPID0010' ? { deleted: true, mode: 'removed' } : { deleted: true, mode: 'archived' },
      clearProductImageSlot: async (_cfg, categoryId, slot) => {
        clearedSlots.push({ categoryId, slot });
      },
    },
  });

  const edited = await svc.updateProduct('seller@example.com', 'WPID0010', {
    productName: 'Silk Kurti',
    price: 1000,
    discount: 20,
    stock: { M: 12 },
  });
  assert.equal(updatedApparel.length, 1);
  assert.equal(updatedApparel[0].patch.finalPrice, 800);
  assert.equal(edited.categoryId, 'WPID0010');

  const deactivated = await svc.toggleProductStatus('seller@example.com', 'WPID0010', 'No');
  assert.equal(deactivated.isActive, 'No');
  assert.deepEqual(toggled[0], { owner: 'seller@example.com', categoryId: 'WPID0010', isActive: 'No' });

  const removedImg = await svc.removeImage('seller@example.com', 'WPID0010', 1);
  assert.equal(removedImg.removed, true);
  assert.deepEqual(clearedSlots[0], { categoryId: 'WPID0010', slot: 1 });

  const delRes = await svc.deleteProduct('seller@example.com', 'WPID0010');
  assert.equal(delRes.deleted, true);
  assert.equal(delRes.mode, 'removed');

  await assert.rejects(
    svc.removeImage('other@example.com', 'WPID0010', 1),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Customer service supports single default address selection, deletion, and ownership checks', async () => {
  let rows = [
    { id: 1013, MobileNo: '9789886779', Name: 'Prasath S', HouseNo: '21', City: 'Madurai', Pincode: '625017', DefaultAddress: 'YES' },
    { id: 1012, MobileNo: '9789886779', Name: 'Prasath S', HouseNo: '21', City: 'Madurai', Pincode: '625017', DefaultAddress: 'YES' },
  ];

  const svc = createCustomerService({
    authRepo: { getCustomerEmailByMobile: async () => 'buyer@example.com' },
    customerRepo: {
      getAddressesByMobile: async (mobile) => rows.filter((r) => r.MobileNo === mobile),
      setDefaultAddress: async (mobile, id) => {
        const hit = rows.find((r) => r.MobileNo === mobile && r.id === id);
        if (!hit) return false;
        rows = rows.map((r) =>
          r.MobileNo === mobile ? { ...r, DefaultAddress: r.id === id ? 'YES' : 'NO' } : r
        );
        return true;
      },
      deleteAddressById: async (mobile, id) => {
        const idx = rows.findIndex((r) => r.MobileNo === mobile && r.id === id);
        if (idx === -1) return false;
        rows.splice(idx, 1);
        if (rows.length && !rows.some((r) => r.DefaultAddress === 'YES')) {
          rows[0].DefaultAddress = 'YES';
        }
        return true;
      },
    },
  });

  const switched = await svc.setDefaultAddress('9789886779', '1012');
  assert.equal(switched.filter((a) => a.isDefault).length, 1);
  assert.equal(switched.find((a) => a.id === 1012).isDefault, true);
  assert.equal(switched.find((a) => a.id === 1013).isDefault, false);

  const afterDelete = await svc.deleteAddress('9789886779', '1012');
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, 1013);
  assert.equal(afterDelete[0].isDefault, true);

  await assert.rejects(
    svc.deleteAddress('9789886779', '9999'),
    (err) => err.statusCode === 404 && err.code === 'ADDRESS_NOT_FOUND'
  );
  await assert.rejects(
    svc.deleteAddress('9789886779', 'bad-id'),
    (err) => err.statusCode === 400 && err.code === 'VALIDATION_ERROR'
  );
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

test('Seller create validator preserves blank fields without fabricated defaults and seller detail populates multi-slot images', async () => {
  const parsed = createSellerProductSchema.parse({
    segment: 'womens',
    categoryName: 'Kurtis',
    productName: 'Cotton Printed Kurti',
    price: 999,
    finalPrice: 999,
  });
  assert.equal(parsed.material, '');
  assert.equal(parsed.manufacturer, '');
  assert.equal(parsed.itemWeight, '');
  assert.deepEqual(parsed.stock, {});
  assert.deepEqual(parsed.sizeFlags, {});

  const svc = createSellerService({
    sellerRepo: {
      listSellerProductsPaged: async (_email, cfg) => {
        if (cfg.segment === 'girls') {
          return {
            totalRecords: 1,
            rows: [
              { CategoryID: 'FKPID0017', ProductName: 'Frock', BrandName: 'B', IsActive: 'No', DateAdded: '2026-01-01' },
              { CategoryID: 'FKPID0017', ProductName: 'Frock', BrandName: 'B', IsActive: 'No', DateAdded: '2026-01-01' },
            ],
          };
        }
        return { totalRecords: 0, rows: [] };
      },
      getSellerProductDetailRaw: async () => ({
        CategoryID: 'WPID0010',
        OwnerEmailId: 'seller@example.com',
        ProductName: 'Silk Kurti',
        Price: '999',
        Discount: '10',
        FinalPrice: '899.1',
        IsActive: 'Yes',
        StockQuantityForMEDIUM: '',
        hasImg1: 1,
        hasImg2: 1,
        hasImg3: 0,
        hasImg4: 1,
        hasImg5: 0,
      }),
    },
  });

  const inactiveList = await svc.listProducts('seller@example.com', { segment: 'all', status: 'inactive' });
  assert.equal(inactiveList.items.length, 1);
  assert.equal(inactiveList.items[0].categoryId, 'FKPID0017');

  const detail = await svc.getProductDetail('seller@example.com', 'WPID0010');
  assert.deepEqual(
    detail.imageSlots.map((s) => s.slot),
    [1, 2, 4]
  );
  assert.equal(detail.rawStockBySize.M, '');
});

test('Seller orders listOrders forwards date and full columns and updateOrderPacking toggles Packed / Not Packed', async () => {
  const listCalls = [];
  const packCalls = [];

  const svc = createSellerService({
    sellerRepo: {
      listSellerOrdersPaged: async (ownerEmail, filter, pageIndex, pageSize, date) => {
        listCalls.push({ ownerEmail, filter, pageIndex, pageSize, date });
        return {
          totalRecords: 1,
          rows: [
            {
              Id: 2148,
              CreatedOn: '2026-12-06T18:05:00.000Z',
              OrderId: 'ORD06122026123500919',
              ProductTitle: 'Kids Baby Gowns Solid Casual Wear',
              ProductId: 'FKPID0002',
              ProductSize: 'XS',
              ProductColor: 'Blue',
              ProductQuantity: '1',
              ProductedIDGrouping: 'FKPID0002',
              ProductTotalQuantity: '1',
              CustomerName: 'optional',
              CustomerEmail: 'peganphilosia2203@gmail.com',
              CustomerPhone: '9345838413',
              Amount: 159,
              PaymentMode: 'UPI',
              PaymentStatus: 'PAID',
              Message: 'Payment successful',
              TotalDeliveryCharges: 40,
              TotalAmount: 199,
              ProductOwnerEmailId: 'vtmgodwin@gmail.com',
              DeliveryCustomerName: 'Pegan Philosia P',
              DeliveryCustomerHouseNo: '102 A',
              DeliveryCustomerCity: 'Thiruvannamalai',
              DeliveryCustomerDistrictname: 'Thiruvannamalai Dt',
              DeliveryCustomerdeliveryState: 'Tamilnadu',
              DeliveryCustomerdeliveryCountry: 'India',
              DeliveryCustomerpincode: '606754',
              PackingStatus: '',
              PackingDate: null,
              OrderVerification: null,
              OrderSendDate: null,
            },
          ],
        };
      },
      updateSellerOrderPacking: async (ownerEmail, orderId, packingStatus, itemId) => {
        packCalls.push({ ownerEmail, orderId, packingStatus, itemId });
        if (orderId === 'MISSING') return { rowsAffected: 0 };
        return {
          rowsAffected: 1,
          packingStatus,
          packingDate: packingStatus === 'Packed' ? 'Dec 22 2026 2:35PM' : null,
        };
      },
    },
  });

  const listed = await svc.listOrders('vtmgodwin@gmail.com', {
    filter: 'confirmed',
    date: '2026-12-06',
    pageIndex: 1,
    pageSize: 20,
  });
  assert.deepEqual(listCalls[0], {
    ownerEmail: 'vtmgodwin@gmail.com',
    filter: 'confirmed',
    pageIndex: 1,
    pageSize: 20,
    date: '2026-12-06',
  });
  assert.equal(listed.items[0].customerEmail, 'peganphilosia2203@gmail.com');
  assert.equal(listed.items[0].totalDeliveryCharges, 40);
  assert.equal(listed.items[0].packingStatus, '');

  const packed = await svc.updateOrderPacking('vtmgodwin@gmail.com', 'ORD06122026123500919', {
    packingStatus: 'Packed',
    itemId: 2148,
  });
  assert.equal(packed.packingStatus, 'Packed');
  assert.equal(packed.packingDate, 'Dec 22 2026 2:35PM');
  assert.deepEqual(packCalls[0], {
    ownerEmail: 'vtmgodwin@gmail.com',
    orderId: 'ORD06122026123500919',
    packingStatus: 'Packed',
    itemId: 2148,
  });

  await assert.rejects(
    svc.updateOrderPacking('vtmgodwin@gmail.com', 'MISSING', { packingStatus: 'Not Packed' }),
    (err) => err.statusCode === 404 && err.code === 'ORDER_NOT_FOUND'
  );

  const sellerToken = signAuthToken({
    role: 'seller',
    email: 'vtmgodwin@gmail.com',
    mobile: '8072937582',
    userName: 'Godwin',
  });
  const packValidationRes = await request(app)
    .patch('/api/v1/seller/orders/ORD3839892/packing')
    .set('Authorization', `Bearer ${sellerToken}`)
    .send({});
  assert.equal(packValidationRes.status, 400);
  assert.equal(packValidationRes.body.error.code, 'VALIDATION_ERROR');
});

test('Home feed promotes distinct active categories and invalidates cache immediately on deactivation', async () => {
  let yellowFrockActive = true;
  let pinkFrockActive = true;
  const prodSvc = createProductsService({
    repo: {
      getHomeRawFeeds: async () => {
        const girls = [
          ...(yellowFrockActive
            ? [{ CategoryID: 'FKPID0043', CategoryName: 'Kids', ProductName: 'Frocks', Price: '500', FinalPrice: '400' }]
            : []),
          ...(pinkFrockActive
            ? [{ CategoryID: 'FKPID0042', CategoryName: 'Kids', ProductName: 'Frocks', Price: '550', FinalPrice: '450' }]
            : []),
          { CategoryID: 'FKPID0036', CategoryName: 'Kids', ProductName: 'Innerwear', Price: '800', FinalPrice: '650' },
          { CategoryID: 'FKPID0035', CategoryName: 'Kids', ProductName: 'Crop Top and Jeans', Price: '450', FinalPrice: '350' },
          { CategoryID: 'FKPID0033', CategoryName: 'Kids', ProductName: 'Frocks and Knee Dress', Price: '900', FinalPrice: '750' },
          { CategoryID: 'FKPID0027', CategoryName: 'Kids', ProductName: 'Lehenga Choli', Price: '300', FinalPrice: '250' },
        ];
        return {
          bento: { girls, womens: [], boys: [], mens: [] },
          carousels: { girls, womens: [], boys: [], mens: [], electronics: [] },
        };
      },
    },
  });

  const before = await prodSvc.getHome();
  const girlsBentoBefore = before.bentoSections.find((s) => s.segment === 'girls').items;
  const girlsCarouselBefore = before.carousels.find((s) => s.segment === 'girls').items;
  assert.equal(girlsBentoBefore[0].categoryId, 'FKPID0043');
  assert.ok(!girlsCarouselBefore.some((i) => i.categoryId === 'FKPID0043'));
  assert.ok(girlsCarouselBefore.some((i) => i.categoryId === 'FKPID0027'));

  // 1) Deactivate Yellow Frock -> Pink Frock (same active category) takes over
  yellowFrockActive = false;
  prodSvc.invalidateHomeCache();
  const afterSingle = await prodSvc.getHome();
  const girlsBentoAfterSingle = afterSingle.bentoSections.find((s) => s.segment === 'girls').items;
  assert.ok(!girlsBentoAfterSingle.some((i) => i.categoryId === 'FKPID0043'));
  assert.ok(girlsBentoAfterSingle.some((i) => i.categoryId === 'FKPID0042'));

  // 2) Deactivate all Frocks -> another category not in Bento (Lehenga Choli) promotes into Bento
  pinkFrockActive = false;
  prodSvc.invalidateHomeCache();
  const afterAllFrocks = await prodSvc.getHome();
  const girlsBentoAfterAll = afterAllFrocks.bentoSections.find((s) => s.segment === 'girls').items;
  assert.ok(!girlsBentoAfterAll.some((i) => i.productName === 'Frocks'));
  assert.ok(girlsBentoAfterAll.some((i) => i.categoryId === 'FKPID0027'));
});

test('Electronics create and update schemas & seller service preserve all screenshot specification fields', async () => {
  const fullPayload = {
    segment: 'electronics',
    categoryType: 'Electronics',
    productList: 'Neckband',
    productType: 'Wireless and Bluetooth',
    productName: 'Neck band Bluetooth Pro',
    brandName: 'RMT',
    color: 'Black',
    modelNumber: 'S-K-40',
    modelName: 'RMT-901',
    boxContents: '1 Neckband, 1 Charging Cable',
    ageRange: 'Adult',
    country: 'India',
    numberOfItems: '2',
    globalTradeIdentificationNumber: 'GTIN123456',
    manufacturer: 'RMT Electronics',
    importerContactInformation: 'Importer Chennai',
    manufacturerContactInformation: 'Maker Chennai',
    packerContactInformation: 'Packer Chennai',
    itemTypeName: 'Neck band',
    warrantyDescription: '1 Year Warranty',
    headphonesEarPlacement: 'In Ear',
    headphoneFormFactor: 'In Ear',
    earpieceShape: 'In Ear',
    controlType: 'Voice Control',
    controlMethod: 'Touch',
    batteryCharge: '1 Hours',
    batteryAverage: '48 Hours',
    impedanceUnitOfMeasure: '16 Ohms',
    noiseControl: 'Yes',
    frequencyRange: '12 meter',
    audioDriverType: 'Dynamic Driver',
    audioDriverSize: '10 Millimetres',
    headphoneJack: 'C Type',
    networkConnectivityTechnology: 'Bluetooth',
    wirelessTechnologyType: 'Bluetooth',
    bluetoothRange: '12 meter',
    bluetoothVersion: '5.3',
    mrpPrice: 1499,
    discount: 20,
    finalPrice: 1199.2,
    isAvailable: 'Yes',
    isActive: 'Yes',
    packer: 'RMT Pack',
    itemWeight: '150g',
    totalStock: 25,
    description: 'Clear neckband audio.',
  };

  const parsedCreate = createSellerProductSchema.parse(fullPayload);
  assert.equal(parsedCreate.globalTradeIdentificationNumber, 'GTIN123456');
  assert.equal(parsedCreate.headphonesEarPlacement, 'In Ear');
  assert.equal(parsedCreate.impedanceUnitOfMeasure, '16 Ohms');
  assert.equal(parsedCreate.audioDriverSize, '10 Millimetres');
  assert.equal(parsedCreate.headphoneJack, 'C Type');
  assert.equal(parsedCreate.numberOfItems, '2');

  const parsedUpdate = updateSellerProductSchema.parse({
    headphoneFormFactor: 'Neckband',
    importerContactInformation: 'Updated Importer',
    frequencyRange: '20 Hz - 20 KHz',
  });
  assert.equal(parsedUpdate.headphoneFormFactor, 'Neckband');
  assert.equal(parsedUpdate.importerContactInformation, 'Updated Importer');

  let capturedCreate = null;
  let capturedPatch = null;
  const svc = createSellerService({
    sellerRepo: {
      createElectronicsProduct: async (_owner, data) => {
        capturedCreate = data;
        return 'EPID0099';
      },
      updateElectronicsProduct: async (_owner, _id, patch) => {
        capturedPatch = patch;
        return 1;
      },
      getSellerProductDetailRaw: async () => ({
        CategoryID: 'EPID0099',
        CategotyType: 'Electronics',
        ProductName: 'Neck band Bluetooth Pro',
        HeadphoneFormFactor: 'Neckband',
        MRPPrice: '1499',
        FinalPrice: '1199.2',
        OwnerEmailID: 'vtmgodwin@gmail.com',
        hasImg1: 1,
        hasImg2: 1,
      }),
    },
  });

  const created = await svc.createProduct('vtmgodwin@gmail.com', parsedCreate);
  assert.equal(created.categoryId, 'EPID0099');
  assert.equal(capturedCreate.headphonesEarPlacement, 'In Ear');
  assert.equal(capturedCreate.packerContactInformation, 'Packer Chennai');

  const updated = await svc.updateProduct('vtmgodwin@gmail.com', 'EPID0099', parsedUpdate);
  assert.equal(capturedPatch.headphoneFormFactor, 'Neckband');
  assert.equal(updated.imageSlots.length, 2);
});

test('Seller product listing forwards server search filter and sorts Electronics timestamps across pages accurately', async () => {
  const repoCalls = [];
  const svc = createSellerService({
    sellerRepo: {
      listSellerProductsPaged: async (_email, cfg, pageIndex, pageSize, date, status, search) => {
        repoCalls.push({ seg: cfg.segment, pageIndex, pageSize, date, status, search });
        if (cfg.segment === 'electronics') {
          return {
            totalRecords: 1,
            rows: [
              {
                CategoryID: 'EPID0005',
                CreatedDate: 'Mar 24 2026 11:54PM',
                CategotyType: 'Electronics',
                ProductName: 'Speaker Sound Bar',
                BrandName: 'RMT',
                MRPPrice: '1999',
                FinalPrice: '899',
              },
            ],
          };
        }
        if (cfg.segment === 'mens') {
          return {
            totalRecords: 2,
            rows: [
              {
                CategoryID: 'MPID0010',
                DateAdded: '2026-04-01 09:00:00',
                CategoryName: 'Mens',
                ProductName: 'Sound Shirt',
                Price: '999',
                FinalPrice: '599',
              },
              {
                CategoryID: 'MPID0001',
                DateAdded: '2026-01-10 09:00:00',
                CategoryName: 'Mens',
                ProductName: 'Old Sound Tee',
                Price: '499',
                FinalPrice: '299',
              },
            ],
          };
        }
        return { totalRecords: 0, rows: [] };
      },
    },
  });

  const page1 = await svc.listProducts('vtmgodwin@gmail.com', {
    segment: 'all',
    status: 'active',
    search: 'Sound',
    date: '2026-03-24',
    pageIndex: 1,
    pageSize: 2,
  });

  assert.equal(repoCalls.length, 5);
  assert.ok(repoCalls.every((c) => c.search === 'Sound' && c.date === '2026-03-24'));
  assert.equal(page1.totalRecords, 3);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.search, 'Sound');
  // Chronological order across ISO & 'Mar 24 2026 11:54PM': 2026-04-01 -> Mar 24 2026 11:54PM
  assert.deepEqual(
    page1.items.map((i) => i.categoryId),
    ['MPID0010', 'EPID0005']
  );

  const page2 = await svc.listProducts('vtmgodwin@gmail.com', {
    segment: 'all',
    status: 'active',
    search: 'Sound',
    pageIndex: 2,
    pageSize: 2,
  });
  assert.deepEqual(
    page2.items.map((i) => i.categoryId),
    ['MPID0001']
  );
});

test('Products service exposes real Electronics field lookups and Seller orders forwards search & totalPages', async () => {
  const prodSvc = createProductsService({
    repo: {
      getElectronicsFieldLookups: async () => ({
        country: [{ label: 'India', code: 'India', count: 4 }],
        bluetoothVersion: [{ label: '5.3', code: '5.3', count: 3 }],
      }),
    },
  });
  const elecLookups = await prodSvc.getElectronicsFieldLookups();
  assert.equal(elecLookups.fields.country[0].label, 'India');
  assert.equal(elecLookups.fields.bluetoothVersion[0].label, '5.3');

  let capturedSearch = '';
  const sellerSvc = createSellerService({
    sellerRepo: {
      listSellerOrdersPaged: async (_email, _filter, _page, _size, _date, search) => {
        capturedSearch = search;
        return { totalRecords: 25, rows: [] };
      },
    },
  });
  const ordersRes = await sellerSvc.listOrders('vtmgodwin@gmail.com', {
    filter: 'confirmed',
    search: 'ORD179',
    pageIndex: 1,
    pageSize: 20,
  });
  assert.equal(capturedSearch, 'ORD179');
  assert.equal(ordersRes.search, 'ORD179');
  assert.equal(ordersRes.totalPages, 2);
});

test('Parameterized validators accept pageSize 100 and all filter/sort parameters', () => {
  const {
    sellerProductsQuerySchema,
    sellerOrdersQuerySchema,
  } = require('../src/validators/seller.validator');
  const {
    segmentPageQuerySchema,
    searchQuerySchema,
  } = require('../src/validators/products.validator');
  const { ordersPageQuerySchema } = require('../src/validators/orders.validator');

  const sp = sellerProductsQuerySchema.parse({
    segment: 'all',
    status: 'active',
    stockStatus: 'low_stock',
    sortBy: 'price_asc',
    pageIndex: '2',
    pageSize: '100',
  });
  assert.equal(sp.pageSize, 100);
  assert.equal(sp.stockStatus, 'low_stock');
  assert.equal(sp.sortBy, 'price_asc');

  const so = sellerOrdersQuerySchema.parse({
    filter: 'packed',
    paymentMode: 'UPI',
    sortBy: 'amount_desc',
    pageIndex: '1',
    pageSize: '100',
  });
  assert.equal(so.pageSize, 100);
  assert.equal(so.filter, 'packed');
  assert.equal(so.paymentMode, 'UPI');
  assert.equal(so.sortBy, 'amount_desc');

  const cat = segmentPageQuerySchema.parse({
    search: 'Kurti',
    inStockOnly: 'true',
    sortBy: 'discount_desc',
    page: '1',
    pageSize: '50',
  });
  assert.equal(cat.inStockOnly, true);
  assert.equal(cat.sortBy, 'discount_desc');
  assert.equal(cat.pageSize, 50);

  const sq = searchQuerySchema.parse({
    q: 'Shirt',
    sortBy: 'price_desc',
    inStockOnly: '1',
    page: '2',
    pageSize: '20',
  });
  assert.equal(sq.inStockOnly, true);
  assert.equal(sq.page, 2);

  const co = ordersPageQuerySchema.parse({
    status: 'not_packed',
    search: 'ORD1',
    pageIndex: '1',
    pageSize: '50',
  });
  assert.equal(co.status, 'not_packed');
  assert.equal(co.pageSize, 50);
});

test('Products service prewarms slot-1 images in a single batch and coalesces concurrent fetches', async () => {
  const TINY_PNG = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  let batchCalls = 0;
  let singleCalls = 0;
  const prodSvc = createProductsService({
    repo: {
      getSlotOneImagesBatch: async (ids) => {
        batchCalls += 1;
        const map = new Map();
        for (const id of ids) map.set(id.toUpperCase(), TINY_PNG);
        return map;
      },
      getProductImageBinaryBySlot: async () => {
        singleCalls += 1;
        return TINY_PNG;
      },
    },
  });

  prodSvc.prewarmSlotOneImages(['WPID0001', 'MPID0002', 'WPID0001']);
  const [img1, img2] = await Promise.all([
    prodSvc.getProductImageBinary('WPID0001', 1),
    prodSvc.getProductImageBinary('MPID0002', 1),
  ]);
  assert.equal(batchCalls, 1);
  assert.equal(singleCalls, 0);
  assert.equal(img1.mimeType, 'image/png');
  assert.equal(img2.mimeType, 'image/png');
});

test('Seller profile photo service supports upload, binary retrieval, removal, and URL resolution even before KYC approval', async () => {
  const TINY_PNG = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  let storedPhoto = null;
  const sellerSvc = createSellerService({
    sellerRepo: {
      getSellerProfileDetails: async (email) => ({
        id: 4,
        UserName: 'Godwin',
        Emailid: email,
        Mobile: '8072937582',
        Acc_CreatedDate: '2026-11-12',
        ActiveStatus: 'ACTIVE',
      }),
      getBusinessRegistrationByEmail: async () => ({
        tableSupported: true,
        hasApprovalColumns: true,
        record: { BusinessRegistrationID: 1, ApprovalStatus: 'Pending', SellerEmail: 'vtmgodwin@gmail.com' },
      }),
      getSellerProfilePhotoMetaByEmail: async () => ({
        tableSupported: true,
        record: storedPhoto
          ? {
              SellerEmail: storedPhoto.SellerEmail,
              ContentType: storedPhoto.ContentType,
              FileName: storedPhoto.FileName,
              UpdatedOn: storedPhoto.UpdatedOn,
              ByteSize: storedPhoto.PhotoData.length,
            }
          : null,
      }),
      upsertSellerProfilePhoto: async (email, { photoBuffer, contentType, fileName }) => {
        storedPhoto = {
          SellerEmail: email,
          PhotoData: photoBuffer,
          ContentType: contentType,
          FileName: fileName,
          UpdatedOn: new Date('2026-12-28T15:00:00.000Z'),
        };
        return {
          tableSupported: true,
          record: {
            SellerEmail: email,
            ContentType: contentType,
            FileName: fileName,
            UpdatedOn: storedPhoto.UpdatedOn,
            ByteSize: photoBuffer.length,
          },
        };
      },
      getSellerProfilePhotoBinaryBySellerId: async (id) =>
        Number(id) === 4 && storedPhoto ? { SellerId: 4, ...storedPhoto } : null,
      deleteSellerProfilePhoto: async () => {
        const had = Boolean(storedPhoto);
        storedPhoto = null;
        return { tableSupported: true, removed: had };
      },
    },
  });

  await assert.rejects(
    () =>
      sellerSvc.uploadProfilePhoto('vtmgodwin@gmail.com', {
        buffer: Buffer.from('not-an-image'),
        mimetype: 'image/png',
        originalname: 'bad.png',
      }),
    (err) => err.code === 'INVALID_IMAGE_TYPE'
  );

  const uploaded = await sellerSvc.uploadProfilePhoto('vtmgodwin@gmail.com', {
    buffer: TINY_PNG,
    mimetype: 'image/png',
    originalname: 'C:\\fakepath\\avatar.png',
  });
  assert.equal(uploaded.hasProfilePhoto, true);
  assert.equal(uploaded.profilePhotoFileName, 'avatar.png');
  assert.equal(uploaded.profilePhotoContentType, 'image/png');
  assert.match(uploaded.profilePhotoUrl, /^\/api\/v1\/seller\/profile-photo\/4\?v=/);

  const resolvedDeep = resolveMediaUrlsDeep(
    { seller: { profilePhotoUrl: uploaded.profilePhotoUrl } },
    'https://philowins.onrender.com'
  );
  assert.equal(
    resolvedDeep.seller.profilePhotoUrl,
    `https://philowins.onrender.com${uploaded.profilePhotoUrl}`
  );

  const profileRes = await sellerSvc.getProfile('vtmgodwin@gmail.com');
  assert.equal(profileRes.hasProfilePhoto, true);
  assert.equal(profileRes.profilePhotoUrl, uploaded.profilePhotoUrl);

  const binRes = await sellerSvc.getProfilePhotoBinary(4);
  assert.equal(binRes.mimeType, 'image/png');
  assert.equal(Buffer.compare(binRes.buffer, TINY_PNG), 0);

  const delRes = await sellerSvc.removeProfilePhoto('vtmgodwin@gmail.com');
  assert.equal(delRes.removed, true);
  assert.equal(delRes.hasProfilePhoto, false);
  assert.equal(delRes.profilePhotoUrl, null);

  // Verify HTTP routing precedence: public /profile-photo/:sellerId validates params before auth,
  // while /profile/photo enforces seller JWT auth.
  const badPhotoParam = await request(app).get('/api/v1/seller/profile-photo/abc');
  assert.equal(badPhotoParam.status, 400);
  const unauthPhotoMeta = await request(app).get('/api/v1/seller/profile/photo');
  assert.equal(unauthPhotoMeta.status, 401);
  const unauthPhotoPut = await request(app).put('/api/v1/seller/profile/photo');
  assert.equal(unauthPhotoPut.status, 401);

  const { normalizeOrderRow } = require('../src/services/orders.service');
  const codOrder = normalizeOrderRow({
    Id: 1,
    OrderId: 'ORD_COD',
    PaymentMode: 'cash',
    PaymentStatus: 'PAID',
    Amount: 299,
    TotalAmount: 299,
  });
  const upiOrder = normalizeOrderRow({
    Id: 2,
    OrderId: 'ORD_UPI',
    PaymentMode: 'UPI',
    PaymentStatus: 'PAID',
    Amount: 499,
    TotalAmount: 499,
  });
  assert.equal(codOrder.paymentDisplayStatus, 'COD');
  assert.equal(upiOrder.paymentDisplayStatus, 'PAID');
});

test('Seller product approval lifecycle holds new listings Pending, blocks self-activation, and supports edit resubmission', async () => {
  let storedProduct = null;
  let storedApproval = null;

  const sellerSvc = createSellerService({
    prodService: {
      prewarmSlotOneImages: () => {},
      invalidateHomeCache: () => {},
      invalidateProductImageCache: () => {},
    },
    sellerRepo: {
      isProductApprovalTableSupported: async () => true,
      getProductApprovalByCategoryId: async (cid) => ({
        tableSupported: true,
        record: storedApproval && storedApproval.CategoryID === cid ? storedApproval : null,
      }),
      getProductApprovalsByOwner: async () => ({
        tableSupported: true,
        byCategoryId: storedApproval ? new Map([[storedApproval.CategoryID, storedApproval]]) : new Map(),
      }),
      createElectronicsProduct: async (_email, payload) => {
        storedProduct = {
          CategoryID: 'EPID0050',
          CategotyType: payload.categoryType || 'Electronics',
          ProductName: payload.productName,
          BrandName: payload.brandName || '',
          MRPPrice: String(payload.mrpPrice),
          FinalPrice: String(payload.finalPrice),
          Discount: String(payload.discount || 0),
          TotalStock: String(payload.totalStock || 10),
          IsActive: payload.isActive,
          OwnerEmailID: 'seller@example.com',
        };
        return 'EPID0050';
      },
      upsertProductApprovalSubmission: async ({ categoryId, segment, sellerEmail, submissionType }) => {
        storedApproval = {
          ProductApprovalID: 1,
          CategoryID: categoryId,
          ProductSegment: segment,
          SellerEmail: sellerEmail,
          ApprovalStatus: 'Pending',
          SubmissionType: submissionType,
          RejectionReason: null,
          SubmittedDate: '2026-12-28T11:00:00Z',
          ReviewedBy: null,
          ReviewedDate: null,
        };
        return { tableSupported: true, record: storedApproval };
      },
      listSellerProductsPaged: async (_email, cfg) => {
        if (cfg.segment === 'electronics' && storedProduct) {
          return { totalRecords: 1, rows: [storedProduct] };
        }
        return { totalRecords: 0, rows: [] };
      },
      getSellerProductDetailRaw: async (_cfg, _email, cid) =>
        storedProduct && storedProduct.CategoryID === cid ? storedProduct : null,
      updateElectronicsProduct: async (_email, _cid, patch) => {
        if (!storedProduct) return 0;
        if (patch.productName) storedProduct.ProductName = patch.productName;
        if (patch.isActive) storedProduct.IsActive = patch.isActive;
        return 1;
      },
      setSellerProductActive: async (_cfg, _email, cid, nextActive) => {
        if (!storedProduct || storedProduct.CategoryID !== cid) return 0;
        storedProduct.IsActive = nextActive;
        return 1;
      },
      deleteSellerProduct: async (_cfg, _email, cid) =>
        storedProduct && storedProduct.CategoryID === cid ? ((storedProduct = null), { deleted: true, mode: 'removed' }) : null,
      deleteProductApprovalByCategoryId: async (cid) => {
        if (storedApproval?.CategoryID === cid) storedApproval = null;
        return { tableSupported: true, rowsAffected: 1 };
      },
    },
  });

  // Seller creates product even if payload asks isActive='Yes' -> backend forces 'No' + Pending
  const created = await sellerSvc.createProduct('seller@example.com', {
    segment: 'electronics',
    categoryType: 'Audio',
    productName: 'Studio Wireless Speaker',
    mrpPrice: 2499,
    finalPrice: 1799,
    isAvailable: 'Yes',
    isActive: 'Yes',
  });
  assert.equal(created.categoryId, 'EPID0050');
  assert.equal(created.approvalStatus, 'Pending');
  assert.equal(created.isActive, 'No');
  assert.equal(storedProduct.IsActive, 'No');

  // Seller listing with approvalStatus='pending' surfaces Pending items even when IsActive='No'
  const pendingRes = await sellerSvc.listProducts('seller@example.com', {
    segment: 'all',
    status: 'active',
    approvalStatus: 'pending',
    pageIndex: 1,
    pageSize: 20,
  });
  assert.equal(pendingRes.totalRecords, 1);
  assert.equal(pendingRes.approvalSummary.pending, 1);
  assert.equal(pendingRes.items[0].approvalStatus, 'Pending');

  // Seller cannot self-activate while Pending
  await assert.rejects(
    sellerSvc.toggleProductStatus('seller@example.com', 'EPID0050', 'Yes'),
    (err) => err.statusCode === 403 && err.code === 'PRODUCT_NOT_APPROVED'
  );

  // Admin rejects -> Seller updates & resubmits -> back to Pending ('Resubmitted')
  storedApproval = {
    ...storedApproval,
    ApprovalStatus: 'Rejected',
    RejectionReason: 'Please specify battery capacity',
    ReviewedBy: 'admin@philowins.local',
  };
  const updated = await sellerSvc.updateProduct('seller@example.com', 'EPID0050', {
    productName: 'Studio Wireless Speaker 20W',
  });
  assert.equal(updated.approvalStatus, 'Pending');
  assert.equal(updated.submissionType, 'Resubmitted');
  assert.equal(updated.rejectionReason, null);
  assert.equal(updated.isActive, 'No');

  // Deleting removes orphaned approval record cleanly
  const del = await sellerSvc.deleteProduct('seller@example.com', 'EPID0050');
  assert.equal(del.deleted, true);
  assert.equal(storedApproval, null);
});

test('Seller dashboard repository falls back cleanly to direct SQL on missing schema/stored procedure errors (2760/2812)', async () => {
  const {
    fetchSellerCartDashboardMetrics,
    fetchElectronicsTotalCount,
    fetchActiveApparelCounts,
  } = require('../src/repositories/seller.repository');

  const createMockPool = (errorCode, directRecordsets) => ({
    request() {
      const req = {
        input() {
          return req;
        },
        async execute() {
          const err = new Error('Missing schema or SP');
          err.number = errorCode;
          throw err;
        },
        async query(sqlText) {
          if (/EXEC\s+/i.test(sqlText)) {
            const err = new Error('Schema PhilowinsCart does not exist');
            err.number = errorCode;
            throw err;
          }
          return { recordset: directRecordsets[0], recordsets: directRecordsets };
        },
      };
      return req;
    },
  });

  const cartMetrics = await fetchSellerCartDashboardMetrics(
    createMockPool(2760, [
      [{
        TotalSales: 4500,
        TotalOrders: 3,
        DailySales: 1200,
        DailyOrders: 1,
        PaidCount: 4,
        PendingCount: 2,
        TodayProductsSold: 2,
        NotPackedCount: 1,
      }],
      [
        { PaymentStatus: 'PAID', Total: 4 },
        { PaymentStatus: 'Pending', Total: 2 },
      ],
    ]),
    'vtmgodwin@gmail.com',
    '2026-12-30'
  );
  assert.equal(cartMetrics.totalSales, 4500);
  assert.equal(cartMetrics.dailyOrders, undefined);
  assert.equal(cartMetrics.summary.TotalOrders, 3);
  assert.equal(cartMetrics.summary.DailyOrders, 1);
  assert.equal(cartMetrics.notPackedOrders, 1);
  assert.equal(cartMetrics.chart.length, 2);

  const elecCount = await fetchElectronicsTotalCount(
    createMockPool(2812, [[{ TotalCount: 7 }]]),
    'vtmgodwin@gmail.com'
  );
  assert.equal(elecCount, 7);

  const apparelCounts = await fetchActiveApparelCounts(
    createMockPool(2760, [[{ WomensCount: 5, MaleKidsCount: 3, FemaleKidsCount: 2, MaleCount: 1 }]]),
    'vtmgodwin@gmail.com'
  );
  assert.equal(apparelCounts.WomensCount, 5);
});
