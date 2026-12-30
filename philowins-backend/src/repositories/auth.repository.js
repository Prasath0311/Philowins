const { ensureConnected, sql } = require('../config/database');

async function checkCustomerExists(email, mobile) {
  const pool = await ensureConnected('main');
  const [emailRes, mobileRes] = await Promise.all([
    pool.request().input('Emailid', sql.VarChar(50), email).execute('dbo.SP_PhilowinscheckEmailexistance'),
    pool.request().input('Mobile', sql.VarChar(50), mobile).execute('dbo.SP_PhilowinscheckMobilexistance'),
  ]);
  return {
    emailExists: (emailRes.recordset || []).length > 0,
    mobileExists: (mobileRes.recordset || []).length > 0,
  };
}

async function createCustomerAccount({ createDate, email, mobile, otp, password }) {
  const pool = await ensureConnected('main');
  await pool
    .request()
    .input('Acc_CreateDate', sql.VarChar(25), createDate)
    .input('Emailid', sql.VarChar(30), email)
    .input('Mobile', sql.VarChar(15), mobile)
    .input('OTP', sql.VarChar(10), otp)
    .input('ConfirmOTP', sql.VarChar(10), 'NILL')
    .input('IsActive', sql.VarChar(10), 'INACTIVE')
    .input('OTPverified', sql.VarChar(10), 'NILL')
    .input('Password', sql.VarChar(13), password)
    .execute('dbo.SP_CreateAccountForCustomer');
}

async function verifyCustomerOtp({ email, mobile, otp }) {
  const pool = await ensureConnected('main');
  await pool
    .request()
    .input('Emailid', sql.VarChar(30), email)
    .input('Mobile', sql.VarChar(20), mobile)
    .input('OTP', sql.VarChar(10), otp)
    .execute('dbo.SP_VerifyOTPForCustomer');

  const checkRes = await pool
    .request()
    .input('Emailid', sql.VarChar(50), email)
    .input('Mobile', sql.VarChar(50), mobile)
    .input('OTP', sql.VarChar(10), otp)
    .query(
      `SELECT TOP 1 Emailid, Mobile, IsActive, OTPverified
       FROM dbo.AccountforCustomer
       WHERE Emailid = @Emailid AND Mobile = @Mobile AND ConfirmOTP = @OTP AND IsActive = 'ACTIVE'`
    );
  return checkRes.recordset[0] || null;
}

async function getCustomerCredentialsByMobile(mobile) {
  const pool = await ensureConnected('main');
  try {
    const res = await pool
      .request()
      .input('Mobile', sql.VarChar(30), mobile)
      .execute('dbo.SP_SignInAccountForCustomer');
    return res.recordset[0] || null;
  } catch (err) {
    if (err?.number !== 2812) throw err;
    const res = await pool
      .request()
      .input('Mobile', sql.VarChar(30), mobile)
      .query(
        `SELECT TOP 1 Id, Emailid, Mobile, Password, IsActive, OTPverified
         FROM dbo.AccountforCustomer WITH (NOLOCK)
         WHERE LTRIM(RTRIM(Mobile)) = LTRIM(RTRIM(@Mobile)) AND UPPER(LTRIM(RTRIM(ISNULL(IsActive, '')))) = 'ACTIVE'`
      );
    return res.recordset[0] || null;
  }
}

async function getCustomerEmailByMobile(mobile) {
  const pool = await ensureConnected('main');
  try {
    const res = await pool
      .request()
      .input('Mobile', sql.VarChar(15), mobile)
      .execute('dbo.SP_GetEmailByMobile');
    return res.recordset[0]?.Emailid || null;
  } catch (err) {
    if (err?.number !== 2812) throw err;
    const res = await pool
      .request()
      .input('Mobile', sql.VarChar(15), mobile)
      .query(
        `SELECT TOP 1 Emailid
         FROM dbo.AccountforCustomer WITH (NOLOCK)
         WHERE LTRIM(RTRIM(Mobile)) = LTRIM(RTRIM(@Mobile))`
      );
    return res.recordset[0]?.Emailid || null;
  }
}

async function updateCustomerOtp({ mobile, otp }) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('Mobile', sql.VarChar(10), mobile)
    .input('OTP', sql.VarChar(6), otp)
    .input('ConfirmOTP', sql.VarChar(10), 'NILL')
    .input('IsActive', sql.VarChar(10), 'INACTIVE')
    .input('OTPverified', sql.VarChar(10), 'NILL')
    .input('Password', sql.VarChar(10), 'TEMP')
    .execute('dbo.SP_UpdateOTPusingMobileNumber');
  return res.recordset[0]?.Message || '';
}

async function resetCustomerPassword({ mobile, otp, newPassword }) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('Mobile', sql.VarChar(10), mobile)
    .input('ConfirmOTP', sql.VarChar(10), otp)
    .input('IsActive', sql.VarChar(10), 'ACTIVE')
    .input('OTPverified', sql.VarChar(10), 'VERIFIED')
    .input('Password', sql.VarChar(50), newPassword)
    .execute('dbo.SP_UpdatePassword');
  return res.recordset[0]?.Message || '';
}

async function checkSellerExists(email, mobile) {
  const pool = await ensureConnected('main');
  // Avoid SP_PhilowinsSellercheckEmailexistance @Emailid varchar(20) truncation for 21..50 char emails
  const emailPromise =
    email.length <= 20
      ? pool.request().input('Emailid', sql.VarChar(20), email).execute('dbo.SP_PhilowinsSellercheckEmailexistance')
      : pool
          .request()
          .input('Emailid', sql.VarChar(50), email)
          .query('SELECT Emailid FROM dbo.AccountforSeller WHERE Emailid = @Emailid');

  const mobilePromise =
    mobile.length <= 10
      ? pool.request().input('Mobile', sql.VarChar(10), mobile).execute('dbo.SP_PhilowinsSellercheckMobilexistance')
      : pool
          .request()
          .input('Mobile', sql.VarChar(50), mobile)
          .query('SELECT Mobile FROM dbo.AccountforSeller WHERE Mobile = @Mobile');

  const [emailRes, mobileRes] = await Promise.all([emailPromise, mobilePromise]);
  return {
    emailExists: (emailRes.recordset || []).length > 0,
    mobileExists: (mobileRes.recordset || []).length > 0,
  };
}

async function createSellerAccount({ createDate, userName, email, mobile, password, confirmPassword, otp }) {
  const pool = await ensureConnected('main');
  await pool
    .request()
    .input('Acc_CreatedDate', sql.VarChar(50), createDate)
    .input('UserName', sql.VarChar(25), userName)
    .input('Emailid', sql.VarChar(30), email)
    .input('Mobile', sql.VarChar(15), mobile)
    .input('Password', sql.VarChar(100), password)
    .input('ConfirmPassword', sql.VarChar(100), confirmPassword)
    .input('OTP', sql.VarChar(10), otp)
    .input('ConfirmOTP', sql.VarChar(10), 'NILL')
    .input('ActiveStatus', sql.VarChar(15), 'INACTIVE')
    .execute('dbo.SP_CreateAccountForSeller');
}

async function verifySellerOtp({ email, mobile, otp }) {
  const pool = await ensureConnected('main');
  await pool
    .request()
    .input('EmailId', sql.VarChar(30), email)
    .input('Mobile', sql.VarChar(20), mobile)
    .input('OTP', sql.VarChar(10), otp)
    .execute('dbo.SP_VerifyOTPForSeller');

  const checkRes = await pool
    .request()
    .input('Emailid', sql.VarChar(50), email)
    .input('Mobile', sql.VarChar(50), mobile)
    .input('OTP', sql.VarChar(50), otp)
    .query(
      `SELECT TOP 1 UserName, Emailid, Mobile, ActiveStatus
       FROM dbo.AccountforSeller
       WHERE Emailid = @Emailid AND Mobile = @Mobile AND ConfirmOTP = @OTP AND ActiveStatus = 'ACTIVE'`
    );
  return checkRes.recordset[0] || null;
}

async function loginSellerWithSp(email, password) {
  const pool = await ensureConnected('main');
  const trimmedEmail = String(email || '').trim();
  const verifyDirect = async () => {
    const res = await pool
      .request()
      .input('Emailid', sql.VarChar(50), trimmedEmail)
      .input('Password', sql.VarChar(100), password)
      .query(
        `SELECT TOP 1 ActiveStatus
         FROM dbo.AccountforSeller WITH (NOLOCK)
         WHERE LOWER(LTRIM(RTRIM(Emailid))) = LOWER(LTRIM(RTRIM(@Emailid)))
           AND UPPER(LTRIM(RTRIM(ISNULL(Password, '')))) = CONVERT(varchar(64), HASHBYTES('SHA2_256', @Password), 2)`
      );
    return res.recordset[0] ? 'SUCCESS' : 'FAILURE';
  };

  if (trimmedEmail.length > 30) {
    return verifyDirect();
  }

  try {
    const res = await pool
      .request()
      .input('Emailid', sql.VarChar(30), trimmedEmail)
      .input('Password', sql.VarChar(100), password)
      .execute('dbo.SP_Sellerlogin');
    return res.recordset[0]?.Status || 'FAILURE';
  } catch (err) {
    if (err?.number !== 2812) throw err;
    return verifyDirect();
  }
}

async function getSellerProfileWithStatus(email) {
  const pool = await ensureConnected('main');
  const trimmedEmail = String(email || '').trim().slice(0, 50);
  try {
    const [profileRes, statusRes] = await Promise.all([
      pool.request().input('Emailid', sql.VarChar(50), trimmedEmail).execute('PhilowinsDB.USP_GetSellerEmailandMobileno'),
      pool
        .request()
        .input('Emailid', sql.VarChar(50), trimmedEmail)
        .query(
          `SELECT TOP 1 id, Acc_CreatedDate, ActiveStatus
           FROM dbo.AccountforSeller WITH (NOLOCK)
           WHERE LOWER(LTRIM(RTRIM(Emailid))) = LOWER(LTRIM(RTRIM(@Emailid)))
           ORDER BY id DESC;`
        ),
    ]);
    const profile = profileRes.recordset[0];
    const metaRow = statusRes.recordset[0];
    if (!profile && !metaRow) return null;
    return {
      id: metaRow?.id ?? null,
      userName: profile?.UserName || '',
      email: (profile?.Emailid || trimmedEmail).trim(),
      mobile: profile?.Mobile || '',
      registrationDate: metaRow?.Acc_CreatedDate || '',
      activeStatus: metaRow?.ActiveStatus || 'INACTIVE',
    };
  } catch (err) {
    if (err?.number !== 2812 && err?.number !== 2760) throw err;
    const res = await pool
      .request()
      .input('Emailid', sql.VarChar(50), trimmedEmail)
      .query(
        `SELECT TOP 1 id, Acc_CreatedDate, UserName, Emailid, Mobile, ActiveStatus
         FROM dbo.AccountforSeller WITH (NOLOCK)
         WHERE LOWER(LTRIM(RTRIM(Emailid))) = LOWER(LTRIM(RTRIM(@Emailid)))
         ORDER BY id DESC;`
      );
    const profile = res.recordset[0];
    if (!profile) return null;
    return {
      id: profile.id ?? null,
      userName: profile.UserName || '',
      email: String(profile.Emailid || '').trim(),
      mobile: profile.Mobile || '',
      registrationDate: profile.Acc_CreatedDate || '',
      activeStatus: profile.ActiveStatus || 'INACTIVE',
    };
  }
}

async function updateSellerOtp({ mobile, otp }) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('Mobile', sql.VarChar(10), mobile)
    .input('OTP', sql.VarChar(6), otp)
    .input('ConfirmOTP', sql.VarChar(10), 'NILL')
    .input('ActiveStatus', sql.VarChar(10), 'INACTIVE')
    .input('Password', sql.VarChar(10), 'TEMP')
    .execute('dbo.SP_UpdateSellerOTPusingmobileNumber');
  return res.recordset[0]?.Message || '';
}

async function resetSellerPassword({ mobile, otp, newPassword }) {
  const pool = await ensureConnected('main');
  const res = await pool
    .request()
    .input('Mobile', sql.VarChar(10), mobile)
    .input('ConfirmOTP', sql.VarChar(10), otp)
    .input('ActiveStatus', sql.VarChar(10), 'ACTIVE')
    .input('Password', sql.VarChar(50), newPassword)
    .execute('dbo.SP_UpdatePasswordforSeller');
  return res.recordset[0]?.Message || '';
}

module.exports = {
  checkCustomerExists,
  createCustomerAccount,
  verifyCustomerOtp,
  getCustomerCredentialsByMobile,
  getCustomerEmailByMobile,
  updateCustomerOtp,
  resetCustomerPassword,
  checkSellerExists,
  createSellerAccount,
  verifySellerOtp,
  loginSellerWithSp,
  getSellerProfileWithStatus,
  updateSellerOtp,
  resetSellerPassword,
};
