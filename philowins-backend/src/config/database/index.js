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

const connectPromises = new Map();
const registeredPools = new Set();
let initialized = false;

for (const [poolName, pool] of Object.entries(pools)) {
  if (!registeredPools.has(pool)) {
    registeredPools.add(pool);
    pool.on('error', (err) => {
      logger.error({ pool: poolName, err: err?.message }, 'SQL Server pool background error');
      connectPromises.delete(pool);
    });
  }
}

async function connectPool(poolName) {
  const pool = pools[poolName];
  if (!pool) {
    throw new Error(`Unknown database pool "${poolName}"`);
  }
  if (pool.connected) return pool;
  if (!connectPromises.has(pool)) {
    const promise = pool
      .connect()
      .catch(async (err) => {
        connectPromises.delete(pool);
        try {
          if (pool.connecting || pool.connected) await pool.close();
        } catch {
          // Ignore close cleanup error
        }
        throw err;
      })
      .finally(() => {
        connectPromises.delete(pool);
      });
    connectPromises.set(pool, promise);
  }
  await connectPromises.get(pool);
  return pool;
}

async function connectAllDatabases() {
  if (initialized) return pools;

  const uniqueFirstNames = [];
  const seenPools = new Set();
  for (const [name, pool] of Object.entries(pools)) {
    if (!seenPools.has(pool)) {
      seenPools.add(pool);
      uniqueFirstNames.push(name);
    }
  }

  await Promise.all(uniqueFirstNames.map((name) => connectPool(name)));

  initialized = true;
  logger.info(
    {
      server: env.db.server,
      authType: env.db.authType,
      databases: env.db.databases,
      distinctPools: uniqueFirstNames.length,
    },
    'Connected Philowins SQL Server pools'
  );
  return pools;
}

async function ensureConnected(poolName) {
  return connectPool(poolName);
}

async function checkDatabasesHealth() {
  const results = {};
  const byPool = new Map();

  for (const [key, pool] of Object.entries(pools)) {
    if (!byPool.has(pool)) {
      byPool.set(pool, { repKey: key, keys: [] });
    }
    byPool.get(pool).keys.push(key);
  }

  await Promise.all(
    Array.from(byPool.values()).map(async ({ repKey, keys }) => {
      try {
        const pool = await connectPool(repKey);
        const res = await pool.request().query('SELECT DB_NAME() AS databaseName, 1 AS ok');
        const dbName = res.recordset[0]?.databaseName;
        for (const k of keys) {
          results[k] = {
            status: 'up',
            database: dbName || env.db.databases[k],
          };
        }
      } catch (err) {
        for (const k of keys) {
          results[k] = {
            status: 'down',
            database: env.db.databases[k],
            error: err.message,
          };
        }
      }
    })
  );

  return results;
}

async function closeAllDatabases() {
  initialized = false;
  const uniquePools = Array.from(new Set(Object.values(pools)));
  await Promise.all(
    uniquePools.map(async (pool) => {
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
