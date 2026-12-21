const env = require('../env');
const { buildPoolConfig, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const mainPool = new sql.ConnectionPool(buildPoolConfig(env.db.databases.main));

module.exports = { sql, mainPool };
