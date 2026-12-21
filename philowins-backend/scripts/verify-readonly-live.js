const assert = require('node:assert/strict');
const http = require('node:http');
const { connectAllDatabases, closeAllDatabases } = require('../src/config/database');
const app = require('../src/app');

// Strictly read-only live verification against LAPTOP-DMU6JRKC:
// Only GET endpoints are exercised; zero INSERT/UPDATE/DELETE operations are called.
async function run() {
  await connectAllDatabases();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const getJson = async (path) => {
      const res = await fetch(`${baseUrl}${path}`);
      const json = await res.json();
      return { status: res.status, json };
    };

    const health = await getJson('/api/v1/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.data.databases.main.status, 'up');
    assert.equal(health.json.data.databases.cart.status, 'up');
    assert.equal(health.json.data.databases.logger.status, 'up');
    assert.equal(health.json.data.databases.electronics.status, 'up');
    console.log('PASS /api/v1/health -> all 4 DB pools UP');

    const tHome = Date.now();
    const home = await getJson('/api/v1/products/home');
    assert.equal(home.status, 200);
    assert.equal(home.json.data.bentoSections.length, 4);
    assert.ok(home.json.data.electronicsShowcase.items.length > 0);
    console.log(
      'PASS /api/v1/products/home -> ms=%d bentoSections=%d electronics=%d',
      Date.now() - tHome,
      home.json.data.bentoSections.length,
      home.json.data.electronicsShowcase.items.length
    );

    const sampleApparelId = home.json.data.bentoSections[1].items[0]?.categoryId;
    const sampleElecId = home.json.data.electronicsShowcase.items[0]?.categoryId;

    const segWomens = await getJson('/api/v1/products/categories/womens?page=1&pageSize=5');
    assert.equal(segWomens.status, 200);
    assert.ok(segWomens.json.data.items.length > 0);
    console.log('PASS /api/v1/products/categories/womens -> totalRecords=%d', segWomens.json.data.totalRecords);

    const segElec = await getJson('/api/v1/products/categories/electronics?page=1&pageSize=5');
    assert.equal(segElec.status, 200);
    assert.ok(segElec.json.data.items.length > 0);
    console.log('PASS /api/v1/products/categories/electronics -> totalRecords=%d', segElec.json.data.totalRecords);

    const search = await getJson('/api/v1/products/search?q=shirt');
    assert.equal(search.status, 200);
    assert.ok(search.json.data.count > 0);
    console.log('PASS /api/v1/products/search?q=shirt -> count=%d', search.json.data.count);

    const lookups = await getJson('/api/v1/products/lookups/color');
    assert.equal(lookups.status, 200);
    assert.ok(lookups.json.data.items.length > 0);
    console.log('PASS /api/v1/products/lookups/color -> items=%d', lookups.json.data.items.length);

    if (sampleApparelId) {
      const detail = await getJson(`/api/v1/products/${encodeURIComponent(sampleApparelId)}`);
      assert.equal(detail.status, 200);
      assert.equal(detail.json.data.categoryId, sampleApparelId);

      const imgRes = await fetch(`${baseUrl}/api/v1/products/${encodeURIComponent(sampleApparelId)}/images/1`);
      assert.equal(imgRes.status, 200);
      const mime = imgRes.headers.get('content-type');
      assert.ok(mime.startsWith('image/'));
      console.log('PASS apparel detail & binary image (%s -> %s)', sampleApparelId, mime);

      const rev = await getJson(`/api/v1/products/${encodeURIComponent(sampleApparelId)}/reviews`);
      assert.equal(rev.status, 200);
      console.log('PASS reviews read (%s -> count=%d)', sampleApparelId, rev.json.data.totalReviews);
    }

    if (sampleElecId) {
      const edetail = await getJson(`/api/v1/products/${encodeURIComponent(sampleElecId)}`);
      assert.equal(edetail.status, 200);
      const eimg = await fetch(`${baseUrl}/api/v1/products/${encodeURIComponent(sampleElecId)}/images/1`);
      assert.equal(eimg.status, 200);
      console.log('PASS electronics detail & binary image (%s -> %s)', sampleElecId, eimg.headers.get('content-type'));
    }

    const swaggerRes = await fetch(`${baseUrl}/api-docs/`);
    assert.equal(swaggerRes.status, 200);
    console.log('PASS /api-docs Swagger UI loads');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await closeAllDatabases();
  }
}

run().catch((err) => {
  console.error('READ-ONLY SMOKE FAILED:', err);
  process.exit(1);
});
