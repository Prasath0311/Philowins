const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const defaultDbName = (process.env.DB_NAME || '').trim();
const REQUIRED_DBS = {
  main: (process.env.DB_DATABASE_MAIN || process.env.DB_NAME_1 || defaultDbName || '__________01Philowins').trim(),
  cart: (process.env.DB_DATABASE_CART || process.env.DB_NAME_2 || defaultDbName || '__________02PhilowinsCart').trim(),
  logger: (process.env.DB_DATABASE_LOGGER || process.env.DB_NAME_3 || defaultDbName || '__________03PhilowinsLogger').trim(),
  electronics: (process.env.DB_DATABASE_ELECTRONICS || process.env.DB_NAME_4 || defaultDbName || '__________04PhilowinsElectronics').trim(),
};

const rawAuthType = (process.env.DB_AUTH_TYPE || '').trim().toLowerCase();
const hasSqlCredentials = Boolean(process.env.DB_USER && process.env.DB_PASSWORD);
const authType = rawAuthType || (hasSqlCredentials && !process.env.DB_DOMAIN ? 'sql' : 'windows');
if (!['windows', 'sql'].includes(authType)) {
  throw new Error(`Invalid DB_AUTH_TYPE "${authType}". Expected "windows" or "sql".`);
}

if (authType === 'sql' && (!process.env.DB_USER || !process.env.DB_PASSWORD)) {
  throw new Error('DB_USER and DB_PASSWORD are required when DB_AUTH_TYPE=sql.');
}

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 16) {
  throw new Error('JWT_SECRET must be set (minimum 16 characters).');
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  db: {
    server: process.env.DB_SERVER || 'LAPTOP-DMU6JRKC',
    instanceName: process.env.DB_INSTANCE || '',
    port: Number(process.env.DB_PORT || 1433),
    authType,
    odbcDriver: process.env.DB_ODBC_DRIVER || 'ODBC Driver 18 for SQL Server',
    user: process.env.DB_USER || '',
    password: process.env.DB_PASSWORD || '',
    domain: process.env.DB_DOMAIN || '',
    databases: REQUIRED_DBS,
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    poolMax: Number(process.env.DB_POOL_MAX || 25),
    poolMin: Number(process.env.DB_POOL_MIN || 2),
    requestTimeout: Number(process.env.DB_REQUEST_TIMEOUT || 30000),
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  admin: {
    email: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || '',
    passwordHash: (process.env.ADMIN_PASSWORD_HASH || '').trim(),
  },
  corsOrigin: process.env.CORS_ORIGIN || '*',
  publicApiBaseUrl: (process.env.PUBLIC_API_BASE_URL || 'https://philowins.onrender.com').replace(/\/$/, ''),
  otp: {
    deliveryMode: (process.env.OTP_DELIVERY_MODE || 'console').toLowerCase(),
    webhookUrl: process.env.OTP_WEBHOOK_URL || '',
    ttlMinutes: Number(process.env.OTP_TTL_MINUTES || 10),
  },
  payment: {
    provider: (process.env.PAYMENT_PROVIDER || 'stub').toLowerCase(),
    webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || '',
    deliveryFeeFlat: Number(process.env.DELIVERY_FEE_FLAT || 0),
    freeDeliveryThreshold: Number(process.env.FREE_DELIVERY_THRESHOLD || 499),
  },
};

module.exports = env;
