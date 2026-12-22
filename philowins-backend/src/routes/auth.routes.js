const express = require('express');
const { authController } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { authLimiter, otpLimiter } = require('../middleware/rateLimit.middleware');
const {
  customerRegisterSchema,
  verifyOtpSchema,
  customerLoginSchema,
  otpRequestSchema,
  customerPasswordResetSchema,
  sellerRegisterSchema,
  sellerLoginSchema,
  adminLoginSchema,
  sellerPasswordResetSchema,
} = require('../validators/auth.validator');

const router = express.Router();

router.post('/customer/register', otpLimiter, validate(customerRegisterSchema), authController.registerCustomer);
router.post('/customer/verify-otp', authLimiter, validate(verifyOtpSchema), authController.verifyCustomerOtp);
router.post('/customer/login', authLimiter, validate(customerLoginSchema), authController.loginCustomer);
router.post('/customer/otp/request', otpLimiter, validate(otpRequestSchema), authController.requestCustomerOtp);
router.post('/customer/password/reset', authLimiter, validate(customerPasswordResetSchema), authController.resetCustomerPassword);

router.post('/seller/register', otpLimiter, validate(sellerRegisterSchema), authController.registerSeller);
router.post('/seller/verify-otp', authLimiter, validate(verifyOtpSchema), authController.verifySellerOtp);
router.post('/seller/login', authLimiter, validate(sellerLoginSchema), authController.loginSeller);
router.post('/admin/login', authLimiter, validate(adminLoginSchema), authController.loginAdmin);
router.post('/seller/otp/request', otpLimiter, validate(otpRequestSchema), authController.requestSellerOtp);
router.post('/seller/password/reset', authLimiter, validate(sellerPasswordResetSchema), authController.resetSellerPassword);

router.get('/me', authenticate, authController.me);

module.exports = router;
