import cors from 'cors';
import express from 'express';
import errorHandler from './middleware/errorHandler.js';
import {
  compressionMiddleware, createLimiters, errorLogger, requestLogger, securityHeaders,
} from './middleware/security.js';
import { isDbConnected, rejectUnsafeKeys } from './utils/input.js';
import adminRoutes from './routes/admin.js';
import bookingRoutes from './routes/bookings.js';
import contactRoutes from './routes/contact.js';
import customPackageRoutes from './routes/customPackages.js';
import destinationRoutes from './routes/destinations.js';
import packageRoutes from './routes/packages.js';
import tripThemeRoutes from './routes/tripThemes.js';
import userRoutes from './routes/users.js';

const list = (value) => (value || '').split(',').map((item) => item.trim().replace(/\/$/, '')).filter(Boolean);

export function createApp() {
  const production = process.env.NODE_ENV === 'production';
  const app = express();
  const limits = createLimiters();

  // How many proxies sit in front of the server. Too high a number lets visitors fake their address.
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? (production ? 1 : 0));
  app.set('trust proxy', Number.isInteger(hops) && hops >= 0 ? hops : 1);
  app.set('query parser', 'simple');

  const localOrigins = [5173, 5174, 3000].flatMap((port) => [`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
  app.use(cors({
    origin: [...list(process.env.FRONTEND_URL), ...list(process.env.ALLOWED_ORIGINS), ...(production ? [] : localOrigins)],
  }));
  app.use(securityHeaders);
  app.use(compressionMiddleware);
  app.use(requestLogger);

  app.get('/api/health', (_req, res) => res.json({
    success: true, message: 'Server is running', database: isDbConnected() ? 'connected' : 'unavailable',
  }));

  app.use('/api', limits.api);
  app.use(express.json({ limit: '100kb' }));
  app.use(rejectUnsafeKeys);

  // Without a database, nothing can be saved. Development can still browse sample packages.
  app.use('/api', (req, res, next) => {
    if (isDbConnected() || (!production && req.method === 'GET')) return next();
    return res.status(503).json({
      success: false, message: 'We cannot process this right now and nothing was saved. Please try again shortly.',
    });
  });

  app.use('/api/packages', packageRoutes(limits));
  app.use('/api/bookings', bookingRoutes(limits));
  app.use('/api/admin', adminRoutes(limits));
  app.use('/api/users', userRoutes(limits));
  app.use('/api/contact', contactRoutes(limits));
  app.use('/api/custom-packages', customPackageRoutes(limits));
  app.use('/api/destinations', destinationRoutes(limits));
  app.use('/api/trip-themes', tripThemeRoutes(limits));

  app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
  app.use(errorLogger);
  app.use(errorHandler);
  return app;
}
