const env = require('../env');

function buildPoolConfig(databaseName) {
  if (env.db.authType === 'windows' && !env.db.user && !env.db.password) {
    // True Windows Integrated Authentication (SSPI) via msnodesqlv8 / ODBC
    const serverTarget = env.db.instanceName
      ? `${env.db.server}\\${env.db.instanceName}`
      : env.db.server;
    const encryptFlag = env.db.encrypt ? 'yes' : 'no';
    const trustFlag = env.db.trustServerCertificate ? 'yes' : 'no';

    return {
      driver: 'msnodesqlv8',
      requestTimeout: env.db.requestTimeout,
      connectionString:
        `Driver={${env.db.odbcDriver}};` +
        `Server=${serverTarget};` +
        `Database=${databaseName};` +
        `Trusted_Connection=yes;` +
        `Encrypt=${encryptFlag};` +
        `TrustServerCertificate=${trustFlag};`,
      pool: {
        max: env.db.poolMax,
        min: Math.max(1, Number(env.db.poolMin || 1)),
        idleTimeoutMillis: 180000,
        acquireTimeoutMillis: 25000,
        createTimeoutMillis: 20000,
        reapIntervalMillis: 10000,
      },
      options: {
        trustedConnection: true,
        trustServerCertificate: env.db.trustServerCertificate,
      },
    };
  }

  // Standard Tedious driver (SQL Auth OR Windows NTLM with explicit domain/user/password)
  const config = {
    server: env.db.server,
    port: env.db.port,
    database: databaseName,
    user: env.db.user,
    password: env.db.password,
    requestTimeout: env.db.requestTimeout,
    pool: {
      max: env.db.poolMax,
      min: Math.max(1, Number(env.db.poolMin || 1)),
      idleTimeoutMillis: 180000,
      acquireTimeoutMillis: 25000,
      createTimeoutMillis: 20000,
      reapIntervalMillis: 10000,
    },
    options: {
      encrypt: env.db.encrypt,
      trustServerCertificate: env.db.trustServerCertificate,
      enableArithAbort: true,
      ...(env.db.instanceName ? { instanceName: env.db.instanceName } : {}),
    },
  };

  if (env.db.authType === 'windows' && env.db.domain) {
    config.authentication = {
      type: 'ntlm',
      options: {
        domain: env.db.domain,
        userName: env.db.user,
        password: env.db.password,
      },
    };
  }

  return config;
}

function getSqlDriver() {
  if (env.db.authType === 'windows' && !env.db.user && !env.db.password) {
    try {
      return require('mssql/msnodesqlv8');
    } catch (err) {
      throw new Error(
        `Windows Integrated Auth driver (msnodesqlv8) is unavailable on this OS (${err.message}). Set DB_AUTH_TYPE=sql with DB_USER and DB_PASSWORD.`
      );
    }
  }
  return require('mssql');
}

const sharedPoolsByTarget = new Map();

function getPoolTargetKey(databaseName) {
  return [
    env.db.authType,
    env.db.server,
    env.db.port,
    env.db.instanceName || '',
    databaseName,
    env.db.user || '',
    env.db.domain || '',
    env.db.odbcDriver || '',
  ]
    .join('|')
    .toLowerCase();
}

function createOrReusePool(databaseName) {
  const key = getPoolTargetKey(databaseName);
  if (sharedPoolsByTarget.has(key)) {
    return sharedPoolsByTarget.get(key);
  }
  const sql = getSqlDriver();
  const pool = new sql.ConnectionPool(buildPoolConfig(databaseName));
  sharedPoolsByTarget.set(key, pool);
  return pool;
}

module.exports = { buildPoolConfig, getSqlDriver, getPoolTargetKey, createOrReusePool };
