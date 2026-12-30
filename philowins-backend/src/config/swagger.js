const env = require('./env');

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Philowins Multi-Vendor eCommerce API',
    version: '1.0.0',
    description:
      'Node.js + Express REST API integrating the 4 existing Philowins SQL Server databases (__________01Philowins, __________02PhilowinsCart, __________03PhilowinsLogger, __________04PhilowinsElectronics) while preserving existing schemas and stored procedures.',
  },
  servers: [
    { url: `${env.publicApiBaseUrl}/api/v1`, description: 'Local / Configured API Server' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Verify read-only connectivity across all 4 SQL Server databases',
        responses: { 200: { description: 'All pools connected' } },
      },
    },
    '/meta/capabilities': {
      get: {
        tags: ['System'],
        summary: 'List supported vs DB-SP-blocked capabilities under strict schema protection',
        responses: { 200: { description: 'Capabilities matrix' } },
      },
    },
    '/auth/customer/register': {
      post: { tags: ['Auth'], summary: 'Register customer & issue OTP', responses: { 201: { description: 'Created' } } },
    },
    '/auth/customer/verify-otp': {
      post: { tags: ['Auth'], summary: 'Verify customer registration OTP', responses: { 200: { description: 'Verified' } } },
    },
    '/auth/customer/login': {
      post: { tags: ['Auth'], summary: 'Customer login (JWT)', responses: { 200: { description: 'JWT issued' } } },
    },
    '/auth/customer/otp/request': {
      post: { tags: ['Auth'], summary: 'Request customer password reset OTP', responses: { 200: { description: 'OTP issued' } } },
    },
    '/auth/customer/password/reset': {
      post: { tags: ['Auth'], summary: 'Reset customer password using OTP', responses: { 200: { description: 'Password updated' } } },
    },
    '/auth/seller/register': {
      post: { tags: ['Auth'], summary: 'Register seller (SHA2_256 in SQL) & issue OTP', responses: { 201: { description: 'Created' } } },
    },
    '/auth/seller/verify-otp': {
      post: { tags: ['Auth'], summary: 'Verify seller registration OTP', responses: { 200: { description: 'Verified' } } },
    },
    '/auth/seller/login': {
      post: { tags: ['Auth'], summary: 'Seller login (JWT + ActiveStatus check)', responses: { 200: { description: 'JWT issued' } } },
    },
    '/auth/seller/password/reset': {
      post: { tags: ['Auth'], summary: 'Reset seller password using OTP', responses: { 200: { description: 'Password updated' } } },
    },
    '/auth/me': {
      get: { tags: ['Auth'], security: [{ bearerAuth: [] }], summary: 'Get authenticated JWT identity', responses: { 200: { description: 'Current user' } } },
    },
    '/customer/profile': {
      get: { tags: ['Customer'], security: [{ bearerAuth: [] }], summary: 'Get customer profile & default address', responses: { 200: { description: 'Profile' } } },
    },
    '/customer/addresses': {
      get: { tags: ['Customer'], security: [{ bearerAuth: [] }], summary: 'List saved delivery addresses', responses: { 200: { description: 'Address list' } } },
      post: { tags: ['Customer'], security: [{ bearerAuth: [] }], summary: 'Add delivery address (enforces single default)', responses: { 201: { description: 'Saved' } } },
    },
    '/customer/addresses/{id}': {
      delete: {
        tags: ['Customer'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete saved delivery address owned by customer',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Deleted' }, 404: { description: 'Not found' } },
      },
    },
    '/customer/addresses/{id}/default': {
      patch: {
        tags: ['Customer'],
        security: [{ bearerAuth: [] }],
        summary: 'Set single delivery address as default for customer',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Default updated' }, 404: { description: 'Not found' } },
      },
    },
    '/products/home': {
      get: { tags: ['Products'], summary: 'Get homepage banners, bento cards, electronics showcase & carousels', responses: { 200: { description: 'Homepage feed' } } },
    },
    '/products/categories/{segment}': {
      get: {
        tags: ['Products'],
        summary: 'Paginated catalog by segment (womens|mens|girls|boys|electronics)',
        parameters: [{ name: 'segment', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Paged products' } },
      },
    },
    '/products/search': {
      get: {
        tags: ['Products'],
        summary: 'Cross-database search across apparel and electronics',
        parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Matching products' } },
      },
    },
    '/products/{categoryId}': {
      get: {
        tags: ['Products'],
        summary: 'Full product details, size stock, specs & reviews summary',
        parameters: [{ name: 'categoryId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Product details' } },
      },
    },
    '/products/{categoryId}/images/{slot}': {
      get: {
        tags: ['Products'],
        summary: 'Stream binary product image (slots 1..5)',
        parameters: [
          { name: 'categoryId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'slot', in: 'path', required: true, schema: { type: 'integer', minimum: 1, maximum: 5 } },
        ],
        responses: { 200: { description: 'Binary image' } },
      },
    },
    '/products/browse-history': {
      get: { tags: ['Products'], security: [{ bearerAuth: [] }], summary: 'Get viewed unpaid products', responses: { 200: { description: 'Viewed products' } } },
      post: { tags: ['Products'], security: [{ bearerAuth: [] }], summary: 'Record product view', responses: { 204: { description: 'Recorded' } } },
    },
    '/cart': {
      get: { tags: ['Cart'], security: [{ bearerAuth: [] }], summary: 'Get active cart items & grand total', responses: { 200: { description: 'Cart' } } },
    },
    '/cart/count': {
      get: { tags: ['Cart'], security: [{ bearerAuth: [] }], summary: 'Get active cart item count', responses: { 200: { description: 'Count' } } },
    },
    '/cart/items': {
      post: { tags: ['Cart'], security: [{ bearerAuth: [] }], summary: 'Add item to cart', responses: { 201: { description: 'Added' } } },
    },
    '/cart/items/{cartId}/increment': {
      patch: { tags: ['Cart'], security: [{ bearerAuth: [] }], summary: 'Increment item quantity (+1)', responses: { 200: { description: 'Updated' } } },
    },
    '/cart/items/{cartId}': {
      delete: { tags: ['Cart'], security: [{ bearerAuth: [] }], summary: 'Remove cart item', responses: { 200: { description: 'Removed' } } },
    },
    '/orders': {
      get: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Get paged paid order history', responses: { 200: { description: 'Orders' } } },
    },
    '/orders/all': {
      get: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Get all customer orders across statuses', responses: { 200: { description: 'Orders' } } },
    },
    '/orders/checkout': {
      post: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Create checkout order confirmation lines via TVP', responses: { 201: { description: 'Order created' } } },
    },
    '/orders/{orderId}/payment/confirm': {
      post: { tags: ['Orders'], security: [{ bearerAuth: [] }], summary: 'Confirm payment, clear cart & deduct stock', responses: { 200: { description: 'Confirmed' } } },
    },
    '/seller/dashboard': {
      get: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Seller KPIs, active product counts & order chart summary', responses: { 200: { description: 'Dashboard' } } },
    },
    '/seller/profile': {
      get: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Seller account, business registration & profile photo metadata', responses: { 200: { description: 'Profile' } } },
    },
    '/seller/profile/photo': {
      get: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Get authenticated seller profile photo metadata', responses: { 200: { description: 'Photo metadata' } } },
      put: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Upload or replace seller profile photo in dbo.SellerProfilePhotos', responses: { 200: { description: 'Uploaded' } } },
      delete: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Delete seller profile photo from dbo.SellerProfilePhotos', responses: { 200: { description: 'Removed' } } },
    },
    '/seller/profile-photo/{sellerId}': {
      get: {
        tags: ['Seller'],
        summary: 'Stream binary seller profile photo by seller ID',
        parameters: [{ name: 'sellerId', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } }],
        responses: { 200: { description: 'Binary image' }, 404: { description: 'Not found' } },
      },
    },
    '/seller/products': {
      get: {
        tags: ['Seller'],
        security: [{ bearerAuth: [] }],
        summary: 'List seller active products across all 5 categories or single segment with optional date filter',
        responses: { 200: { description: 'Paged products' } },
      },
      post: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Create apparel or electronics product', responses: { 201: { description: 'Created' } } },
    },
    '/seller/products/{categoryId}/images/{slot}': {
      put: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'Upload/replace product image slot (1..5)', responses: { 200: { description: 'Uploaded' } } },
    },
    '/seller/orders': {
      get: { tags: ['Seller'], security: [{ bearerAuth: [] }], summary: 'List seller incoming/paid/pending/not_packed orders', responses: { 200: { description: 'Paged orders' } } },
    },
  },
};

module.exports = openApiSpec;
