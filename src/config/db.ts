import mongoose from 'mongoose';
import { env } from './env';

/**
 * Connects to MongoDB Atlas using the configured MONGODB_URI.
 * Exits the process if the connection fails so the server never starts silently.
 */
export const connectDB = async (): Promise<void> => {
  if (!env.MONGODB_URI) {
    console.error('❌ MONGODB_URI is not defined in environment variables.');
    process.exit(1);
  }

  if (env.MONGODB_URI.includes('YOUR_PASSWORD') || env.MONGODB_URI.includes('<db_password>')) {
    console.error('❌ MONGODB_URI still contains a placeholder password. Please set your actual MongoDB Atlas password in backend/.env.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      dbName: 'peopleflow_hrms',
    });
    console.log(`✅ MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`);
  } catch (error) {
    console.error('❌ MongoDB connection error:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
};
