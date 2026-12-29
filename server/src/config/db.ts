import mongoose from 'mongoose';
import { env } from './env';
import { logger } from './logger';

export async function connectDB() {
  await mongoose.connect(env.MONGO_URI);
  logger.info({ database: mongoose.connection.name }, 'MongoDB connected');
}
