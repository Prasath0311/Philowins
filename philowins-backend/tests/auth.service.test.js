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
