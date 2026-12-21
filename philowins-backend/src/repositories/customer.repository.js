const { ensureConnected, sql } = require('../config/database');

async function getAddressesByMobile(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('MobileNo', sql.VarChar(15), mobileNo)
    .execute('dbo.SP_GetDeliveryAddress');
  const rows = res.recordset || [];
  return rows.slice().sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
}

async function getDefaultAddressByMobile(mobileNo) {
  const pool = await ensureConnected('cart');
  const res = await pool
    .request()
    .input('MobileNo', sql.VarChar(15), mobileNo)
    .execute('dbo.SP_GetDeliveryDefaultAddresstoCart');
  const defaultRows = (res.recordset || [])
    .slice()
    .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  if (defaultRows[0]) {
    return defaultRows[0];
  }

  // Fallback to newest saved address when user saved without DefaultAddress='YES'
  const allRows = await getAddressesByMobile(mobileNo);
  return allRows[0] || null;
}

async function insertAddress(address) {
  const pool = await ensureConnected('cart');
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const existingRes = await tx
      .request()
      .input('MobileNo', sql.VarChar(15), address.mobileNo)
      .query(
        `SELECT id, DefaultAddress
         FROM dbo.CustomersDeliveryAddress
         WHERE MobileNo = @MobileNo
         ORDER BY id DESC;`
      );
    const existingRows = existingRes.recordset || [];
    const existingYes = existingRows.filter(
      (r) => String(r.DefaultAddress || '').trim().toUpperCase() === 'YES'
    );

    // Enforce strictly one default address per customer; promote first address automatically
    const shouldBeDefault = Boolean(address.isDefault) || existingYes.length === 0;

    if (shouldBeDefault) {
      await tx
        .request()
        .input('MobileNo', sql.VarChar(15), address.mobileNo)
        .query(
          `UPDATE dbo.CustomersDeliveryAddress
           SET DefaultAddress = 'NO'
           WHERE MobileNo = @MobileNo AND ISNULL(DefaultAddress, '') <> 'NO';`
        );
    } else if (existingYes.length > 1) {
      const keepDefaultId = existingYes[0].id;
      await tx
        .request()
        .input('MobileNo', sql.VarChar(15), address.mobileNo)
        .input('KeepId', sql.Int, keepDefaultId)
        .query(
          `UPDATE dbo.CustomersDeliveryAddress
           SET DefaultAddress = 'NO'
           WHERE MobileNo = @MobileNo AND id <> @KeepId AND ISNULL(DefaultAddress, '') <> 'NO';`
        );
    }

    await tx
      .request()
      .input('Date', sql.VarChar(30), address.date)
      .input('UserEmailid', sql.VarChar(30), address.email)
      .input('MobileNo', sql.VarChar(15), address.mobileNo)
      .input('HouseNo', sql.VarChar(10), address.houseNo)
      .input('Street', sql.VarChar(20), address.street)
      .input('VillageandTwonship', sql.VarChar(20), address.village)
      .input('City', sql.VarChar(20), address.city)
      .input('District', sql.VarChar(20), address.district)
      .input('State', sql.VarChar(20), address.state)
      .input('Country', sql.VarChar(10), address.country)
      .input('Name', sql.VarChar(30), address.name)
      .input('Phone1', sql.VarChar(15), address.phone1)
      .input('Phone2', sql.VarChar(15), address.phone2)
      .input('Pincode', sql.VarChar(10), address.pincode)
      .input('DefaultAddress', sql.VarChar(10), shouldBeDefault ? 'YES' : 'NO')
      .execute('dbo.SP_InsertDeliveryAddress');

    await tx.commit();
  } catch (err) {
    try {
      await tx.rollback();
    } catch (_) {
      // Ignore rollback errors
    }
    throw err;
  }
}

async function setDefaultAddress(mobileNo, addressId) {
  const pool = await ensureConnected('cart');
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const ownedRes = await tx
      .request()
      .input('Id', sql.Int, addressId)
      .input('MobileNo', sql.VarChar(15), mobileNo)
      .query(
        `SELECT TOP 1 id
         FROM dbo.CustomersDeliveryAddress
         WHERE id = @Id AND MobileNo = @MobileNo;`
      );

    if (!ownedRes.recordset?.[0]) {
      await tx.rollback();
      return false;
    }

    await tx
      .request()
      .input('MobileNo', sql.VarChar(15), mobileNo)
      .query(
        `UPDATE dbo.CustomersDeliveryAddress
         SET DefaultAddress = 'NO'
         WHERE MobileNo = @MobileNo;`
      );

    await tx
      .request()
      .input('Id', sql.Int, addressId)
      .input('MobileNo', sql.VarChar(15), mobileNo)
      .query(
        `UPDATE dbo.CustomersDeliveryAddress
         SET DefaultAddress = 'YES'
         WHERE id = @Id AND MobileNo = @MobileNo;`
      );

    await tx.commit();
    return true;
  } catch (err) {
    try {
      await tx.rollback();
    } catch (_) {
      // Ignore rollback errors
    }
    throw err;
  }
}

async function deleteAddressById(mobileNo, addressId) {
  const pool = await ensureConnected('cart');
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const targetRes = await tx
      .request()
      .input('Id', sql.Int, addressId)
      .input('MobileNo', sql.VarChar(15), mobileNo)
      .query(
        `SELECT TOP 1 id, DefaultAddress
         FROM dbo.CustomersDeliveryAddress
         WHERE id = @Id AND MobileNo = @MobileNo;`
      );

    const target = targetRes.recordset?.[0];
    if (!target) {
      await tx.rollback();
      return false;
    }

    await tx
      .request()
      .input('Id', sql.Int, addressId)
      .input('MobileNo', sql.VarChar(15), mobileNo)
      .query(
        `DELETE FROM dbo.CustomersDeliveryAddress
         WHERE id = @Id AND MobileNo = @MobileNo;`
      );

    const remainingRes = await tx
      .request()
      .input('MobileNo', sql.VarChar(15), mobileNo)
      .query(
        `SELECT id, DefaultAddress
         FROM dbo.CustomersDeliveryAddress
         WHERE MobileNo = @MobileNo
         ORDER BY id DESC;`
      );
    const remaining = remainingRes.recordset || [];

    if (remaining.length > 0) {
      const remainingYes = remaining.filter(
        (r) => String(r.DefaultAddress || '').trim().toUpperCase() === 'YES'
      );
      const keepDefaultId = remainingYes[0]?.id ?? remaining[0].id;

      await tx
        .request()
        .input('MobileNo', sql.VarChar(15), mobileNo)
        .input('KeepId', sql.Int, keepDefaultId)
        .query(
          `UPDATE dbo.CustomersDeliveryAddress
           SET DefaultAddress = CASE WHEN id = @KeepId THEN 'YES' ELSE 'NO' END
           WHERE MobileNo = @MobileNo;`
        );
    }

    await tx.commit();
    return true;
  } catch (err) {
    try {
      await tx.rollback();
    } catch (_) {
      // Ignore rollback errors
    }
    throw err;
  }
}

module.exports = {
  getAddressesByMobile,
  getDefaultAddressByMobile,
  insertAddress,
  setDefaultAddress,
  deleteAddressById,
};
