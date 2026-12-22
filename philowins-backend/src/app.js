const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const openApiSpec = require('./config/swagger');
const routes = require('./routes');
const { resolveRequestBaseUrl, resolveMediaUrlsDeep } = require('./utils/requestUrl');
const { globalLimiter } = require('./middleware/rateLimit.middleware');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use('/api', globalLimiter);

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      name: 'Philowins API',
      docs: '/api-docs',
      health: '/api/v1/health',
    },
  });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
app.use('/api/v1', (req, res, next) => {
  const originalJson = res.json.bind(res);
  const requestBaseUrl = resolveRequestBaseUrl(req);
  res.json = (body) => originalJson(resolveMediaUrlsDeep(body, requestBaseUrl));
  next();
});
app.use('/api/v1', routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
