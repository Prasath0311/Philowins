const env = require('../env');
const { createOrReusePool, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const loggerPool = createOrReusePool(env.db.databases.logger);

module.exports = { sql, loggerPool };
