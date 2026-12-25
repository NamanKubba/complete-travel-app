import mongoose from 'mongoose';
import logger from '../utils/logger.js';

const RETRY_DELAY = 10 * 1000;

// Keeps trying, so the server recovers by itself when the database comes back.
export default async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('username:password')) {
    logger.warn('MONGODB_URI is not set. Only sample packages and destinations are available.');
    return;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    logger.info('MongoDB connected');
  } catch (error) {
    logger.error(`MongoDB connection failed: ${error.message}`);
    setTimeout(connectDB, RETRY_DELAY).unref();
  }
}
