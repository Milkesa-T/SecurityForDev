const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { isEnabled, getSwitches } = require('./config/securitySwitches');
const { attachAuth } = require('./middleware/auth');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const { router: tablesAndSessionsRoutes } = require('./routes/tablesAndSessions');
const menuRoutes = require('./routes/menu');
const ordersRoutes = require('./routes/orders');
const reportsRoutes = require('./routes/reports');
const rolesRoutes = require('./routes/roles');
const logsRoutes = require('./routes/logs');
const labRoutes = require('./routes/lab');

const app = express();

// Express 4 extended query parser (allows ?name[$ne]=x for NoSQL injection demo)
app.set('query parser', 'extended');

// Scenario 11 (A02): Security headers & CSP (Scenario 3)
if (isEnabled('SECURE_ERRORS') || isEnabled('SECURE_XSS')) {
  app.use(
    helmet({
      contentSecurityPolicy: isEnabled('SECURE_XSS')
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              connectSrc: ["'self'", process.env.CORS_ORIGIN || 'http://127.0.0.1:5173'],
            },
          }
        : false,
    })
  );
} else {
  // VULNERABLE (A02, A05): No helmet security headers or Content-Security-Policy.
}

// Scenario 11 (A02): CORS configuration
if (!isEnabled('SECURE_ERRORS')) {
  // VULNERABLE (A02): Reflects any Origin with credentials: true.
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
} else {
  // SECURE (A02): Exact-origin CORS allow-list.
  const allowedOrigin = process.env.CORS_ORIGIN || 'http://127.0.0.1:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
}

app.use(express.json());
app.use(cookieParser());
app.use(attachAuth);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'TableTap API' });
});

app.get('/api/config/switches', (_req, res) => {
  res.json(getSwitches());
});

// Intentional error route for testing Scenario 11 (stack trace vs reference ID)
app.get('/api/debug/error', (_req, _res, next) => {
  next(new Error('Simulated database connection failure: mongodb://internal-creds@mongo:27017'));
});

app.use('/api', authRoutes);
app.use('/api', tablesAndSessionsRoutes);
app.use('/api', menuRoutes);
app.use('/api', ordersRoutes);
app.use('/api', reportsRoutes);
app.use('/api', rolesRoutes);
app.use('/api', logsRoutes);
app.use('/api', labRoutes);

app.use(errorHandler);

module.exports = app;
