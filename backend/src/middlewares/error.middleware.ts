import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { logger } from '../utils/logger';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let error = err;

  // If it's not a custom ApiError, wrap it
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || STATUS_CODES.INTERNAL_SERVER_ERROR;
    const message = error.message || "An unexpected error occurred.";
    error = new ApiError(statusCode, message, [], err.stack);
  }

  // Log error
  logger.error(`${req.method} ${req.originalUrl} - status: ${error.statusCode} - message: ${error.message}`, error.stack);

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    code: error.code,
    data: error.data,
    errors: error.errors || [],
  });
};
export default errorHandler;
