const env = require('../env');
const { buildPoolConfig, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const loggerPool = new sql.ConnectionPool(buildPoolConfig(env.db.databases.logger));

module.exports = { sql, loggerPool };
