const bcrypt = require('bcrypt');
const env = require('../config/env');
const { AppError } = require('../utils/errors');
const { signAuthToken, timingSafeTextEqual } = require('../utils/jwt');
const otpService = require('./otp.service');
const authRepository = require('../repositories/auth.repository');
const sellerRepository = require('../repositories/seller.repository');
const { resolveSellerApprovalState } = require('../utils/sellerBusiness');
const { buildSellerProfilePhotoPath } = require('../utils/imageMime');

function createAuthService({
  repo = authRepository,
  businessRegRepo,
  otp = otpService,
  adminConfig,
} = {}) {
  const resolvedBusinessRepo =
    businessRegRepo !== undefined
      ? businessRegRepo
      : repo === authRepository
        ? sellerRepository
        : null;
  return {
    async registerCustomer({ email, mobile, password }) {
      const { emailExists, mobileExists } = await repo.checkCustomerExists(email, mobile);
      if (mobileExists) {
        throw new AppError('Mobile number is already registered.', 409, 'MOBILE_ALREADY_EXISTS');
      }
      if (emailExists) {
        throw new AppError('Email address is already registered.', 409, 'EMAIL_ALREADY_EXISTS');
      }

      const code = otp.generateOtpCode();
      const createDate = new Date().toISOString().slice(0, 10);

      await repo.createCustomerAccount({
        createDate,
        email,
        mobile,
        otp: code,
        password,
      });

      const delivery = await otp.deliverOtp({
        target: mobile,
        recipientEmail: email,
        purpose: 'customer_register',
        code,
      });

      return {
        message: 'Customer account created. Verify OTP to activate your account.',
        requiresOtp: true,
        ...delivery,
      };
    },

    async verifyCustomerOtp({ email, mobile, otp: code }) {
      if (!otp.isOtpNotExpired(mobile, 'customer_register')) {
        throw new AppError('OTP has expired. Please request a new OTP.', 400, 'OTP_EXPIRED');
      }
      const verified = await repo.verifyCustomerOtp({ email, mobile, otp: code });
      if (!verified) {
        throw new AppError('Invalid OTP, email, or mobile number.', 400, 'INVALID_OTP');
      }
      return {
        verified: true,
        user: {
          role: 'customer',
          email: verified.Emailid,
          mobile: verified.Mobile,
          isActive: verified.IsActive,
        },
      };
    },

    async loginCustomer({ mobile, password }) {
      const creds = await repo.getCustomerCredentialsByMobile(mobile);
      if (!creds || !creds.Mobile || !creds.Password) {
        throw new AppError('Invalid mobile number or inactive account.', 401, 'INVALID_CREDENTIALS');
      }
      if (!timingSafeTextEqual(password, creds.Password)) {
        throw new AppError('Invalid mobile number or password.', 401, 'INVALID_CREDENTIALS');
      }

      const email = await repo.getCustomerEmailByMobile(creds.Mobile);
      const user = {
        role: 'customer',
        mobile: creds.Mobile,
        email: email || '',
      };
      const token = signAuthToken(user);
      return { token, user };
    },

    async requestCustomerOtp({ mobile }) {
      const code = otp.generateOtpCode();
      const message = await repo.updateCustomerOtp({ mobile, otp: code });
      if (!message || message.toLowerCase().includes('invalid')) {
        throw new AppError(message || 'Mobile number not found.', 404, 'ACCOUNT_NOT_FOUND');
      }
      const delivery = await otp.deliverOtp({
        target: mobile,
        purpose: 'customer_reset',
        code,
      });
      return { message, ...delivery };
    },

    async resetCustomerPassword({ mobile, otp: code, newPassword }) {
      if (!otp.isOtpNotExpired(mobile, 'customer_reset')) {
        throw new AppError('OTP has expired. Please request a new OTP.', 400, 'OTP_EXPIRED');
      }
      const message = await repo.resetCustomerPassword({ mobile, otp: code, newPassword });
      if (!message || message.toLowerCase().includes('invalid')) {
        throw new AppError(message || 'Invalid mobile number or OTP.', 400, 'INVALID_OTP');
      }
      return { message: 'Customer password updated and account activated.' };
    },

    async registerSeller({ userName, email, mobile, password, confirmPassword }) {
      const { emailExists, mobileExists } = await repo.checkSellerExists(email, mobile);
      if (mobileExists) {
        throw new AppError('Seller mobile number is already registered.', 409, 'MOBILE_ALREADY_EXISTS');
      }
      if (emailExists) {
        throw new AppError('Seller email is already registered.', 409, 'EMAIL_ALREADY_EXISTS');
      }

      const code = otp.generateOtpCode();
      const createDate = new Date().toISOString().slice(0, 10);
      await repo.createSellerAccount({
        createDate,
        userName,
        email,
        mobile,
        password,
        confirmPassword,
        otp: code,
      });

      const delivery = await otp.deliverOtp({
        target: mobile,
        recipientEmail: email,
        purpose: 'seller_register',
        code,
      });

      return {
        message: 'Seller account created. Verify OTP to activate your seller account.',
        requiresOtp: true,
        ...delivery,
      };
    },

    async verifySellerOtp({ email, mobile, otp: code }) {
      if (!otp.isOtpNotExpired(mobile, 'seller_register')) {
        throw new AppError('OTP has expired. Please request a new OTP.', 400, 'OTP_EXPIRED');
      }
      const verified = await repo.verifySellerOtp({ email, mobile, otp: code });
      if (!verified) {
        throw new AppError('Invalid seller OTP, email, or mobile number.', 400, 'INVALID_OTP');
      }
      return {
        verified: true,
        user: {
          role: 'seller',
          userName: verified.UserName,
          email: verified.Emailid,
          mobile: verified.Mobile,
          activeStatus: verified.ActiveStatus,
        },
      };
    },

    async loginSeller({ email, password }) {
      const status = await repo.loginSellerWithSp(email, password);
      if (status !== 'SUCCESS') {
        throw new AppError('Invalid seller email or password.', 401, 'INVALID_CREDENTIALS');
      }

      const profile = await repo.getSellerProfileWithStatus(email);
      if (!profile) {
        throw new AppError('Seller profile not found.', 404, 'SELLER_NOT_FOUND');
      }
      if (String(profile.activeStatus).toUpperCase() !== 'ACTIVE') {
        throw new AppError(
          'Seller account is inactive. Please verify your OTP before signing in.',
          403,
          'SELLER_INACTIVE'
        );
      }

      let approvalStatus = 'Approved';
      let businessRegistration = null;
      let businessTableSupported = false;

      const [regResult, photoResult] = await Promise.all([
        resolvedBusinessRepo?.getBusinessRegistrationByEmail
          ? resolvedBusinessRepo.getBusinessRegistrationByEmail(profile.email)
          : Promise.resolve(null),
        resolvedBusinessRepo?.getSellerProfilePhotoMetaByEmail
          ? resolvedBusinessRepo.getSellerProfilePhotoMetaByEmail(profile.email)
          : Promise.resolve(null),
      ]);

      if (regResult) {
        const state = resolveSellerApprovalState(regResult);
        approvalStatus = state.approvalStatus;
        businessRegistration = state.businessRegistration;
        businessTableSupported = state.tableSupported;
      }

      const photoRecord =
        photoResult && typeof photoResult === 'object' && 'record' in photoResult
          ? photoResult.record
          : photoResult || null;
      const hasProfilePhoto = Boolean(photoRecord && Number(photoRecord.ByteSize ?? 1) > 0);
      const profilePhotoUpdatedAt = photoRecord?.UpdatedOn
        ? new Date(photoRecord.UpdatedOn).toISOString()
        : null;
      const profilePhotoUrl =
        hasProfilePhoto && profile.id
          ? buildSellerProfilePhotoPath(profile.id, profilePhotoUpdatedAt)
          : null;

      const user = {
        role: 'seller',
        email: profile.email,
        mobile: profile.mobile,
        userName: profile.userName,
        approvalStatus,
        hasBusinessDetails: Boolean(businessRegistration),
        businessTableSupported,
        hasProfilePhoto,
        profilePhotoUrl,
        profilePhotoUpdatedAt,
      };
      const token = signAuthToken(user);
      return { token, user, businessRegistration };
    },

    async loginAdmin({ email, password }) {
      const cfg = adminConfig || env.admin;
      const expectedEmail = String(cfg?.email || '').trim().toLowerCase();
      const expectedPassword = String(cfg?.password || '');
      const expectedHash = String(cfg?.passwordHash || '').trim();

      if (!expectedEmail || (!expectedPassword && !expectedHash)) {
        throw new AppError(
          'Admin login is not configured on this server. Set ADMIN_EMAIL and ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH) in .env.',
          503,
          'ADMIN_NOT_CONFIGURED'
        );
      }

      const normalizedEmail = String(email || '').trim().toLowerCase();
      const emailMatches = timingSafeTextEqual(normalizedEmail, expectedEmail);

      let passwordMatches = false;
      if (expectedHash) {
        passwordMatches = await bcrypt.compare(String(password || ''), expectedHash);
      } else {
        passwordMatches = timingSafeTextEqual(String(password || ''), expectedPassword);
      }

      if (!emailMatches || !passwordMatches) {
        throw new AppError('Invalid admin email or password.', 401, 'INVALID_CREDENTIALS');
      }

      const user = {
        role: 'admin',
        email: expectedEmail,
        mobile: '',
        userName: 'Philowins Admin',
      };
      const token = signAuthToken(user);
      return { token, user };
    },

    async requestSellerOtp({ mobile }) {
      const code = otp.generateOtpCode();
      const message = await repo.updateSellerOtp({ mobile, otp: code });
      if (!message || message.toLowerCase().includes('invalid')) {
        throw new AppError(message || 'Seller mobile number not found.', 404, 'ACCOUNT_NOT_FOUND');
      }
      const delivery = await otp.deliverOtp({
        target: mobile,
        purpose: 'seller_reset',
        code,
      });
      return { message, ...delivery };
    },

    async resetSellerPassword({ mobile, otp: code, newPassword }) {
      if (!otp.isOtpNotExpired(mobile, 'seller_reset')) {
        throw new AppError('OTP has expired. Please request a new OTP.', 400, 'OTP_EXPIRED');
      }
      const message = await repo.resetSellerPassword({ mobile, otp: code, newPassword });
      if (!message || message.toLowerCase().includes('invalid')) {
        throw new AppError(message || 'Invalid mobile number or OTP.', 400, 'INVALID_OTP');
      }
      return { message: 'Seller password updated and account activated.' };
    },
  };
}

module.exports = {
  createAuthService,
  authService: createAuthService(),
};
