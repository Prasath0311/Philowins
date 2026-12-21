const env = require('../env');
const logger = require('../../utils/logger');
const { mainPool, sql } = require('./mainDatabase');
const { cartPool } = require('./cartDatabase');
const { loggerPool } = require('./loggerDatabase');
const { electronicsPool } = require('./electronicsDatabase');

const pools = {
  main: mainPool,
  cart: cartPool,
  logger: loggerPool,
  electronics: electronicsPool,
};

let initialized = false;

async function connectAllDatabases() {
  if (initialized) return pools;

  await Promise.all([
    mainPool.connect(),
    cartPool.connect(),
    loggerPool.connect(),
    electronicsPool.connect(),
  ]);

  initialized = true;
  logger.info(
    {
      server: env.db.server,
      authType: env.db.authType,
      databases: env.db.databases,
    },
    'Connected all 4 Philowins SQL Server pools'
  );
  return pools;
}

async function ensureConnected(poolName) {
  const pool = pools[poolName];
  if (!pool) {
    throw new Error(`Unknown database pool "${poolName}"`);
  }
  if (!pool.connected && !pool.connecting) {
    await pool.connect();
  }
  return pool;
}

async function checkDatabasesHealth() {
  const results = {};
  const entries = Object.entries(pools);

  await Promise.all(
    entries.map(async ([key, pool]) => {
      try {
        if (!pool.connected) {
          await pool.connect();
        }
        const res = await pool.request().query('SELECT DB_NAME() AS databaseName, 1 AS ok');
        results[key] = {
          status: 'up',
          database: res.recordset[0]?.databaseName || env.db.databases[key],
        };
      } catch (err) {
        results[key] = {
          status: 'down',
          database: env.db.databases[key],
          error: err.message,
        };
      }
    })
  );

  return results;
}

async function closeAllDatabases() {
  initialized = false;
  await Promise.all(
    Object.values(pools).map(async (pool) => {
      if (pool.connected) {
        await pool.close();
      }
    })
  );
}

module.exports = {
  sql,
  pools,
  mainPool,
  cartPool,
  loggerPool,
  electronicsPool,
  connectAllDatabases,
  ensureConnected,
  checkDatabasesHealth,
  closeAllDatabases,
};
