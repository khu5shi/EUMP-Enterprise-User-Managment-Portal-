import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import app from './app';
import { ENV } from './config/env';
import { connectDB } from './config/db';
import { logger } from './utils/logger';
import { initSocket } from './config/socket';

// Connect to MongoDB
connectDB().then(() => {
  const server = http.createServer(app);
  initSocket(server);

  server.listen(ENV.PORT, () => {
    logger.info(`🚀 Server running in ${ENV.NODE_ENV} mode on port ${ENV.PORT}`);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (err: any) => {
    logger.error('UNHANDLED REJECTION! 💥 Shutting down...', err);
    server.close(() => {
      process.exit(1);
    });
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (err: any) => {
  logger.error('UNCAUGHT EXCEPTION! 💥 Shutting down...', err);
  process.exit(1);
});
