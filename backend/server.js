const express = require('express');
const http = require('http');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '.env') });

const helmet = require('helmet');
const compression = require('compression');
const connectDB = require('./config/db');
const { validateOrigin, csrfProtection } = require('./middleware/csrfMiddleware');
const requestLogger = require('./middleware/requestLogger');
const { apiLimiter, authLimiter, mutationLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const logger = require('./utils/logger');

const app = express();
let server;
let shuttingDown = false;

if (process.env.TRUST_PROXY_HOPS) {
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
}
app.use(requestLogger);
app.use(helmet());
app.use(compression());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true, // allow cookies to be sent cross-origin
}));
app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '1mb' }));
app.use(cookieParser()); // parse HttpOnly cookies
app.use(validateOrigin);
app.use(csrfProtection);

app.get('/health/live', (req, res) => res.json({ status: 'ok' }));
app.get('/health/ready', (req, res) => {
  const ready = mongoose.connection.readyState === 1 && !shuttingDown;
  res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'not_ready' });
});

app.use('/api', apiLimiter, mutationLimiter);

// Routes
app.use('/api/auth', authLimiter, require('./routes/authRoutes'));
app.use('/api/slots', require('./routes/slotRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));
app.use('/api/patients', require('./routes/patientRoutes'));
app.use('/api/notes', require('./routes/noteRoutes'));
app.use('/api/therapist-profile', require('./routes/therapistProfileRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/billing', require('./routes/billingRoutes'));
app.use('/api/exercises', require('./routes/exerciseRoutes'));

app.get('/', (req, res) => res.json({ message: 'PhysioApp API running' }));
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  const connection = await connectDB();
  logger.info({ host: connection.connection.host }, 'MongoDB connected');

  server = http.createServer(app);
  server.requestTimeout = Number(process.env.REQUEST_TIMEOUT_MS || 30000);
  server.headersTimeout = Number(process.env.HEADERS_TIMEOUT_MS || 35000);
  server.keepAliveTimeout = Number(process.env.KEEP_ALIVE_TIMEOUT_MS || 5000);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, resolve);
  });
  logger.info({ port: Number(PORT) }, 'Server started');
  return server;
};

const shutdown = async signal => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Graceful shutdown started');

  const forceExit = setTimeout(() => {
    logger.fatal('Graceful shutdown timed out');
    process.exit(1);
  }, Number(process.env.SHUTDOWN_TIMEOUT_MS || 10000));
  forceExit.unref();

  if (server) {
    await new Promise(resolve => server.close(resolve));
  }
  await mongoose.connection.close(false);
  clearTimeout(forceExit);
  logger.info('Graceful shutdown completed');
  process.exit(0);
};

if (require.main === module) {
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', error => {
    logger.fatal({ err: error }, 'Unhandled promise rejection');
    shutdown('unhandledRejection');
  });
  process.on('uncaughtException', error => {
    logger.fatal({ err: error }, 'Uncaught exception');
    shutdown('uncaughtException');
  });

  startServer().catch(error => {
    logger.fatal({ err: error }, 'Server startup failed');
    process.exit(1);
  });
}

module.exports = { app, startServer, shutdown };
