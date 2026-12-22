const { z } = require('zod');

const mobileSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{10,15}$/, 'Mobile number must be 10 to 15 digits.');

const mobile10Schema = z
  .string()
  .trim()
  .regex(/^[0-9]{10}$/, 'Mobile number must be exactly 10 digits for OTP reset.');

const otpSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{4,10}$/, 'OTP must be 4 to 10 numeric digits.');

const customerRegisterSchema = z.object({
  email: z.string().trim().email().max(30, 'Email must be at most 30 characters.'),
  mobile: mobileSchema,
  password: z
    .string()
    .min(4, 'Password must be at least 4 characters.')
    .max(13, 'Customer password cannot exceed 13 characters (existing DB limit).'),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email().max(30, 'Email must be at most 30 characters.'),
  mobile: z.string().trim().min(10).max(20),
  otp: otpSchema,
});

const customerLoginSchema = z.object({
  mobile: z.string().trim().min(10).max(30),
  password: z.string().min(1).max(13),
});

const otpRequestSchema = z.object({
  mobile: mobile10Schema,
});

const customerPasswordResetSchema = z.object({
  mobile: mobile10Schema,
  otp: otpSchema,
  newPassword: z
    .string()
    .min(4, 'Password must be at least 4 characters.')
    .max(13, 'Customer password cannot exceed 13 characters (existing DB limit).'),
});

const sellerRegisterSchema = z
  .object({
    userName: z.string().trim().min(2).max(25, 'User name must be at most 25 characters.'),
    email: z.string().trim().email().max(30, 'Seller email must be at most 30 characters.'),
    mobile: mobileSchema,
    password: z.string().min(6).max(50),
    confirmPassword: z.string().min(6).max(50),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and confirmPassword must match.',
    path: ['confirmPassword'],
  });

const sellerLoginSchema = z.object({
  email: z.string().trim().email().max(30, 'Seller email must be at most 30 characters.'),
  password: z.string().min(1).max(100),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email().max(100),
  password: z.string().min(1).max(200),
});

const sellerPasswordResetSchema = z.object({
  mobile: mobile10Schema,
  otp: otpSchema,
  newPassword: z.string().min(6).max(50),
});

module.exports = {
  customerRegisterSchema,
  verifyOtpSchema,
  customerLoginSchema,
  otpRequestSchema,
  customerPasswordResetSchema,
  sellerRegisterSchema,
  sellerLoginSchema,
  adminLoginSchema,
  sellerPasswordResetSchema,
};
