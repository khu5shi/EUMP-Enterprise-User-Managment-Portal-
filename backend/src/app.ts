import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import morgan from 'morgan';

import { ENV } from './config/env';
import { STATUS_CODES } from './constants/statusCodes';
import { ApiError } from './utils/apiError';
import { logger } from './utils/logger';

// Middlewares
import { xssSanitizer } from './middlewares/xss.middleware';
import errorHandler from './middlewares/error.middleware';

// Routes
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import taskRoutes from './routes/task.routes';
import employeeRoutes from './routes/employee.routes';
import projectRoutes from './routes/project.routes';

const app = express();

import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';

// Security Headers (Configured to allow Swagger UI inline assets)
app.use(helmet({ contentSecurityPolicy: false }));

// Cross-Origin Resource Sharing
app.use(
  cors({
    origin: ENV.FRONTEND_URL,
    credentials: true,
  })
);

// Response compression
app.use(compression());

// Parse incoming payloads
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Parse cookies
app.use(cookieParser());

// Sanitize inputs against NoSQL injection
app.use(mongoSanitize());

// Custom XSS Sanitizer (recursively strips script/HTML tags)
app.use(xssSanitizer);

// CSRF Protection
import { csrfProtection } from './middlewares/csrf.middleware';
app.use(csrfProtection);

// Morgan HTTP request logging integrated with custom logger
app.use(
  morgan(
    ':method :url :status :res[content-length] - :response-time ms',
    {
      stream: {
        write: (message: string) => logger.info(message.trim()),
      },
    }
  )
);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(STATUS_CODES.OK).json({ status: 'healthy', timestamp: new Date() });
});

// Dedicated CSRF token initialization endpoint
app.get('/api/csrf-token', (req, res) => {
  const csrfToken = req.cookies?.csrfToken || '';
  res.status(STATUS_CODES.OK).json({ status: 'success', csrfToken });
});

// Swagger API Interactive Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// API Routes mounting
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/projects', projectRoutes);

// Catch all unhandled routes (404)
app.use('*', (req, res, next) => {
  next(new ApiError(STATUS_CODES.NOT_FOUND, `Route ${req.originalUrl} not found.`));
});

// Global Error Handler Middleware
app.use(errorHandler);

export default app;
