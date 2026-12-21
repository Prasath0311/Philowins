const express = require('express');
const customerController = require('../controllers/customer.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { createAddressSchema } = require('../validators/customer.validator');

const router = express.Router();

router.use(authenticate, authorizeRoles('customer'));

router.get('/profile', customerController.getProfile);
router.get('/addresses', customerController.listAddresses);
router.get('/addresses/default', customerController.getDefaultAddress);
router.post('/addresses', validate(createAddressSchema), customerController.addAddress);
router.put('/addresses/:id', customerController.updateAddressUnsupported);
router.delete('/addresses/:id', customerController.deleteAddressUnsupported);
router.patch('/addresses/:id/default', customerController.setDefaultAddressUnsupported);

module.exports = router;
