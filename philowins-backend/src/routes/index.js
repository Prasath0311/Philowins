const express = require('express');
const { checkDatabasesHealth } = require('../config/database');
const { NotImplementedFeatureError } = require('../utils/errors');

const authRoutes = require('./auth.routes');
const customerRoutes = require('./customer.routes');
const productsRoutes = require('./products.routes');
const cartRoutes = require('./cart.routes');
const ordersRoutes = require('./orders.routes');
const sellerRoutes = require('./seller.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.get('/health', async (_req, res) => {
  const databases = await checkDatabasesHealth();
  const allUp = Object.values(databases).every((d) => d.status === 'up');
  res.status(allUp ? 200 : 503).json({
    success: allUp,
    data: {
      service: 'philowins-backend',
      timestamp: new Date().toISOString(),
      databases,
    },
  });
});

router.get('/meta/capabilities', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      databaseSchemaPreserved: true,
      supportedPortals: ['buyer', 'seller', 'admin'],
      superAdminSupported: false,
      adminReadOnlySupported: true,
      wishlistSupported: false,
      limitations: {
        addressUpdate: false,
        addressDeleteSupported: true,
        addressSingleDefaultSupported: true,
        cartQuantityDecrementOrExactSet: false,
        reviewSubmitNonIntegerIds: false,
        sellerProductEditOrDeactivate: true,
        sellerProductDeleteSupported: true,
        sellerImageRemoveSupported: true,
        sellerOrderFulfillmentUpdate: false,
        electronicsStockDecrementAfterPayment: false,
      },
    },
  });
});

router.use('/auth', authRoutes);
router.use('/customer', customerRoutes);
router.use('/products', productsRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', ordersRoutes);
router.use('/seller', sellerRoutes);
router.use('/admin', adminRoutes);

router.all('/wishlist*', (_req, _res, next) => {
  next(
    new NotImplementedFeatureError(
      'Wishlist',
      'No Wishlist table or stored procedures exist in any of the four SQL Server databases.'
    )
  );
});

module.exports = router;
