const env = require('../env');
const { createOrReusePool, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const electronicsPool = createOrReusePool(env.db.databases.electronics);

module.exports = { sql, electronicsPool };
