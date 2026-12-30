const env = require('../env');
const { createOrReusePool, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const mainPool = createOrReusePool(env.db.databases.main);

module.exports = { sql, mainPool };
