const env = require('./src/config/env');
const logger = require('./src/utils/logger');
const { connectAllDatabases, closeAllDatabases } = require('./src/config/database');
const { productsService } = require('./src/services/products.service');
const app = require('./src/app');

let server;

async function start() {
  try {
    await connectAllDatabases();
    // Pre-warm home feed and top images in the background so first buyer request returns in <5ms
    productsService.warmHomeCache().catch((err) => {
      logger.warn({ err: err.message }, 'Initial home cache warm failed');
    });
    server = app.listen(env.port, () => {
      logger.info(
        {
          port: env.port,
          env: env.nodeEnv,
          docsUrl: `http://localhost:${env.port}/api-docs`,
        },
        'Philowins backend listening'
      );
    });
  } catch (err) {
    logger.fatal({ err: err.message }, 'Failed to start Philowins backend');
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down Philowins backend gracefully');
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closeAllDatabases();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
