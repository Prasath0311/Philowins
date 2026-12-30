const env = require('../env');
const { createOrReusePool, getSqlDriver } = require('./poolFactory');

const sql = getSqlDriver();
const cartPool = createOrReusePool(env.db.databases.cart);

module.exports = { sql, cartPool };
