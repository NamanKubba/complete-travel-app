import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import logger from '../utils/logger.js';

export const securityHeaders = helmet();
export const compressionMiddleware = compression({ level: 6, threshold: 1024 });

const limiter = (minutes, limit, message, options = {}) => rateLimit({
  windowMs: minutes * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Rate limit reached on ${req.baseUrl}${req.path}`);
    res.status(429).json({ success: false, message });
  },
  ...options,
});

export const createLimiters = () => ({
  api: limiter(15, 600, 'Too many requests. Please try again in a few minutes.'),
  form: limiter(15, 20, 'Too many requests sent. Please try again in 15 minutes.'),
  login: limiter(15, 10, 'Too many login attempts. Please try again in 15 minutes.', { skipSuccessfulRequests: true }),
  code: limiter(15, 20, 'Too many attempts. Please try again in 15 minutes.'),
});

export const requestLogger = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => logger.info({
    message: `${req.method} ${req.path} ${res.statusCode}`, duration: `${Date.now() - start}ms`,
  }));
  next();
};

export const errorLogger = (err, req, _res, next) => {
  if ((err.statusCode || err.status || 500) >= 500) {
    logger.error({ message: err.message, stack: err.stack, method: req.method, path: req.path });
  }
  next(err);
};
