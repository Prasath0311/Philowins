const env = require('../env');
const { buildPoolConfig, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const cartPool = new sql.ConnectionPool(buildPoolConfig(env.db.databases.cart));

module.exports = { sql, cartPool };
