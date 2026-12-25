import 'dotenv/config';
import { createApp } from './app.js';
import connectDB from './config/db.js';
import logger from './utils/logger.js';

const secret = process.env.JWT_SECRET || '';
if (!secret) {
  logger.error('JWT_SECRET is not set. The server cannot start without it.');
  process.exit(1);
}
if (secret.length < 32 || secret.includes('change_this')) {
  logger.error('JWT_SECRET is weak. Replace it with a long random value.');
}

// A failed background task is logged. It must not take the whole site down.
process.on('unhandledRejection', (error) => logger.error(`Unhandled rejection: ${error?.stack || error}`));

await connectDB();
const port = process.env.PORT || 5000;
const server = createApp().listen(port, () => logger.info(`Server started on port ${port}`));

process.on('SIGTERM', () => server.close(() => process.exit(0)));
