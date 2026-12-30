const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { createAuthService } = require('../src/services/auth.service');
const { signAuthToken } = require('../src/utils/jwt');
const { resolveSegmentByCategoryId, resolveSegmentByName } = require('../src/utils/categoryPrefix');
const { detectImageMime } = require('../src/utils/imageMime');

test('CategoryID prefix routing maps all 5 database segments accurately', () => {
  assert.equal(resolveSegmentByCategoryId('WPID0005').segment, 'womens');
  assert.equal(resolveSegmentByCategoryId('MPID0012').database, 'main');
  assert.equal(resolveSegmentByCategoryId('FKPID0001').segment, 'girls');
  assert.equal(resolveSegmentByCategoryId('MKPID0003').segment, 'boys');
  assert.equal(resolveSegmentByCategoryId('EPID0002').database, 'electronics');
  assert.equal(resolveSegmentByCategoryId('UNKNOWN99'), null);
  assert.equal(resolveSegmentByName('femalekids').segment, 'girls');
});

test('Magic-byte MIME detection identifies JPEG, PNG and WebP buffers', () => {
  assert.equal(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(detectImageMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])), 'image/png');
  assert.equal(detectImageMime(Buffer.from('RIFF1234WEBP')), 'image/webp');
});

test('Seller login enforces ActiveStatus=ACTIVE even when SP_Sellerlogin returns SUCCESS', async () => {
  const inactiveSellerService = createAuthService({
    repo: {
      loginSellerWithSp: async () => 'SUCCESS',
      getSellerProfileWithStatus: async () => ({
        userName: 'DemoSeller',
        email: 'seller@example.com',
        mobile: '9876543210',
        activeStatus: 'INACTIVE',
      }),
    },
  });

  await assert.rejects(
    inactiveSellerService.loginSeller({ email: 'seller@example.com', password: 'secret' }),
    (err) => err.statusCode === 403 && err.code === 'SELLER_INACTIVE'
  );
});

test('Customer login verifies plaintext varchar(13) password in constant time and issues JWT', async () => {
  const svc = createAuthService({
    repo: {
      getCustomerCredentialsByMobile: async () => ({ Mobile: '9999988888', Password: 'pass1234' }),
      getCustomerEmailByMobile: async () => 'buyer@example.com',
    },
  });

  const ok = await svc.loginCustomer({ mobile: '9999988888', password: 'pass1234' });
  assert.ok(ok.token);
  assert.equal(ok.user.role, 'customer');
  assert.equal(ok.user.email, 'buyer@example.com');

  await assert.rejects(
    svc.loginCustomer({ mobile: '9999988888', password: 'wrong' }),
    (err) => err.statusCode === 401
  );
});

test('HTTP validation enforces SQL varchar(13) customer password cap and protected role guards', async () => {
  const regRes = await request(app).post('/api/v1/auth/customer/register').send({
    email: 'buyer@example.com',
    mobile: '9876543210',
    password: 'password-longer-than-13',
  });
  assert.equal(regRes.status, 400);
  assert.equal(regRes.body.error.code, 'VALIDATION_ERROR');

  const unauthCart = await request(app).get('/api/v1/cart');
  assert.equal(unauthCart.status, 401);

  const customerToken = signAuthToken({
    role: 'customer',
    mobile: '9876543210',
    email: 'buyer@example.com',
  });
  const forbiddenSeller = await request(app)
    .get('/api/v1/seller/dashboard')
    .set('Authorization', `Bearer ${customerToken}`);
  assert.equal(forbiddenSeller.status, 403);
});

test('Admin login authenticates strictly from env config without DB calls and enforces admin role guards', async () => {
  const bcrypt = require('bcrypt');
  const hash = await bcrypt.hash('StrongPass#2026', 4);

  const svcPlain = createAuthService({
    repo: {
      loginSellerWithSp: async () => {
        throw new Error('DB should not be called for env-based admin login');
      },
    },
    adminConfig: { email: 'admin@philowins.com', password: 'LocalPassword!1', passwordHash: '' },
  });

  const okPlain = await svcPlain.loginAdmin({ email: 'Admin@Philowins.com', password: 'LocalPassword!1' });
  assert.equal(okPlain.user.role, 'admin');
  assert.equal(okPlain.user.email, 'admin@philowins.com');
  assert.ok(okPlain.token);

  await assert.rejects(
    svcPlain.loginAdmin({ email: 'admin@philowins.com', password: 'wrong' }),
    (err) => err.statusCode === 401 && err.code === 'INVALID_CREDENTIALS'
  );
  await assert.rejects(
    svcPlain.loginAdmin({ email: 'other@philowins.com', password: 'LocalPassword!1' }),
    (err) => err.statusCode === 401 && err.code === 'INVALID_CREDENTIALS'
  );

  const svcHash = createAuthService({
    repo: null,
    adminConfig: { email: 'admin@philowins.com', password: '', passwordHash: hash },
  });
  const okHash = await svcHash.loginAdmin({ email: 'admin@philowins.com', password: 'StrongPass#2026' });
  assert.equal(okHash.user.role, 'admin');

  const svcUnconfigured = createAuthService({
    repo: null,
    adminConfig: { email: '', password: '', passwordHash: '' },
  });
  await assert.rejects(
    svcUnconfigured.loginAdmin({ email: 'admin@philowins.com', password: 'any' }),
    (err) => err.statusCode === 503 && err.code === 'ADMIN_NOT_CONFIGURED'
  );

  await request(app).get('/api/v1/admin/system').expect(401);
  const sellerToken = signAuthToken({ role: 'seller', email: 'seller@example.com', mobile: '9876543210' });
  await request(app)
    .get('/api/v1/admin/system')
    .set('Authorization', `Bearer ${sellerToken}`)
    .expect(403);

  const adminToken = signAuthToken({ role: 'admin', email: 'admin@philowins.com', mobile: '' });
  const refundsRes = await request(app)
    .get('/api/v1/admin/refunds')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(501);
  assert.equal(refundsRes.body.error.code, 'FEATURE_REQUIRES_DB_SP_APPROVAL');

  const httpLoginBad = await request(app)
    .post('/api/v1/auth/admin/login')
    .send({ email: 'admin@philowins.com', password: 'wrong-password' });
  assert.notEqual(httpLoginBad.status, 404);
  assert.ok([401, 503].includes(httpLoginBad.status));
});

test('Seller login connects BusinessRegistrationDetails and reports dynamic approval states', async () => {
  const makeSvc = (regResult) =>
    createAuthService({
      repo: {
        loginSellerWithSp: async () => 'SUCCESS',
        getSellerProfileWithStatus: async () => ({
          id: 7,
          userName: 'Godwin',
          email: 'vtmgodwin@gmail.com',
          mobile: '8072937582',
          activeStatus: 'ACTIVE',
        }),
      },
      businessRegRepo: {
        getBusinessRegistrationByEmail: async () => regResult,
      },
    });

  const missingBiz = await makeSvc({ tableSupported: true, hasApprovalColumns: true, record: null }).loginSeller({
    email: 'vtmgodwin@gmail.com',
    password: 'secret',
  });
  assert.equal(missingBiz.user.approvalStatus, 'NOT_SUBMITTED');
  assert.equal(missingBiz.user.hasBusinessDetails, false);
  assert.equal(missingBiz.businessRegistration, null);

  const pendingBiz = await makeSvc({
    tableSupported: true,
    hasApprovalColumns: true,
    record: {
      BusinessRegistrationID: 12,
      BusinessName: 'Philowins',
      BusinessType: 'LLP',
      BusinessRegistrationAddress: '32/113 Middle St',
      OfficeAddress: '32/113 Middle St',
      BusinessRegistrationNumber: '123456',
      GSTIN: '122345',
      BusinessPAN: 'FBHPS2666P',
      YearOfEstablishment: '11 November 2026',
      BusinessCategory: 'Ecommerce',
      AccountHolderName: 'Godwin Savarimuthu',
      BankName: 'hdfc',
      AccountNumber: '1234566464',
      IFSCCode: 'HDFC0001234',
      BranchName: 'Thiruvannamalai',
      SellerEmail: 'vtmgodwin@gmail.com',
      ApprovalStatus: 'Approved',
      RejectionReason: null,
      ReviewedDate: '2026-12-28T10:00:00Z',
    },
  }).loginSeller({
    email: 'vtmgodwin@gmail.com',
    password: 'secret',
  });
  assert.equal(pendingBiz.user.approvalStatus, 'Approved');
  assert.equal(pendingBiz.user.hasBusinessDetails, true);
  assert.equal(pendingBiz.businessRegistration.businessName, 'Philowins');
  assert.equal(pendingBiz.businessRegistration.businessPAN, 'FBHPS2666P');
});

test('Seller service gates unapproved sellers and supports Business Registration submit & profile integration', async () => {
  const { createSellerService } = require('../src/services/seller.service');
  let storedRecord = {
    BusinessRegistrationID: 5,
    BusinessName: 'Philowins',
    BusinessRegistrationAddress: 'Main St',
    OfficeAddress: 'Main St',
    BusinessType: 'LLP',
    BusinessRegistrationNumber: 'REG99',
    GSTIN: null,
    BusinessPAN: 'ABCDE1234F',
    YearOfEstablishment: '2024',
    BusinessCategory: 'Ecommerce',
    AccountHolderName: 'Godwin',
    BankName: 'HDFC',
    AccountNumber: '9876543210',
    IFSCCode: 'HDFC0000123',
    BranchName: 'Chennai',
    SellerEmail: 'vtmgodwin@gmail.com',
    ApprovalStatus: 'Rejected',
    RejectionReason: 'Clearer PAN required',
    ReviewedDate: '2026-12-28T09:00:00Z',
  };

  const svc = createSellerService({
    sellerRepo: {
      getSellerProfileDetails: async () => ({
        id: 1,
        Acc_CreatedDate: '2026-11-12',
        UserName: 'Godwin',
        Emailid: 'vtmgodwin@gmail.com',
        Mobile: '8072937582',
        ActiveStatus: 'ACTIVE',
      }),
      getBusinessRegistrationByEmail: async () => ({
        tableSupported: true,
        hasApprovalColumns: true,
        record: storedRecord,
      }),
      insertBusinessRegistrationDetails: async (email, payload) => {
        storedRecord = {
          ...storedRecord,
          BusinessRegistrationID: 6,
          BusinessName: payload.businessName,
          BusinessPAN: payload.businessPAN,
          SellerEmail: email,
          ApprovalStatus: 'Pending',
          RejectionReason: null,
          ReviewedDate: null,
        };
        return {
          insertedId: 6,
          latest: { tableSupported: true, hasApprovalColumns: true, record: storedRecord },
        };
      },
      getSellerDashboardData: async () => ({
        summary: { TotalSales: 100, TotalOrders: 1, DailySales: 0, DailyOrders: 0 },
        rawProductCounts: { FemaleKidsCount: 0, MaleCount: 0, MaleKidsCount: 0, WomensCount: 0 },
        electronicsTotalCount: 0,
      }),
    },
  });

  await assert.rejects(
    svc.getDashboard('vtmgodwin@gmail.com'),
    (err) => err.statusCode === 403 && err.code === 'SELLER_NOT_APPROVED'
  );

  const submitted = await svc.submitBusinessRegistration('vtmgodwin@gmail.com', {
    businessName: 'Philowins Pvt Ltd',
    businessRegistrationAddress: '32/113 Middle St, TN',
    officeAddress: '32/113 Middle St, TN',
    businessType: 'LLP',
    businessRegistrationNumber: 'REG99',
    gstin: null,
    businessPAN: 'FBHPS2666P',
    yearOfEstablishment: '2024',
    businessCategory: 'Ecommerce',
    accountHolderName: 'Godwin',
    bankName: 'HDFC',
    accountNumber: '9876543210',
    ifscCode: 'HDFC0000123',
    branchName: 'Chennai',
  });
  assert.equal(submitted.businessRegistrationId, 6);
  assert.equal(submitted.approvalStatus, 'Pending');
  assert.equal(submitted.user.approvalStatus, 'Pending');

  // Approve and verify profile + dashboard unlock
  storedRecord.ApprovalStatus = 'Approved';
  const dash = await svc.getDashboard('vtmgodwin@gmail.com');
  assert.equal(dash.kpis.totalSales, 100);

  const profile = await svc.getProfile('vtmgodwin@gmail.com');
  assert.equal(profile.extendedProfileSupported, true);
  assert.equal(profile.approvalStatus, 'Approved');
  assert.equal(profile.businessRegistration.businessName, 'Philowins Pvt Ltd');

  const sellerToken = signAuthToken({
    role: 'seller',
    email: 'vtmgodwin@gmail.com',
    mobile: '8072937582',
  });
  const invalidPost = await request(app)
    .post('/api/v1/seller/business-registration')
    .set('Authorization', `Bearer ${sellerToken}`)
    .send({});
  assert.equal(invalidPost.status, 400);
  assert.equal(invalidPost.body.error.code, 'VALIDATION_ERROR');
});
