const env = require('../env');
const { buildPoolConfig, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const electronicsPool = new sql.ConnectionPool(buildPoolConfig(env.db.databases.electronics));

module.exports = { sql, electronicsPool };
