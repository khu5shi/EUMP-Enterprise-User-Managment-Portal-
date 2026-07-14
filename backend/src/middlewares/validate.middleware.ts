import { Request, Response, NextFunction } from 'express';
import { Schema, ZodError } from 'zod';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';

export const validate = (schema: Schema) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync(req.body);
      req.body = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errorMessages = error.errors.map((e) => e.message);
        // Throw the first error message as the main API error message, and pass the detailed list inside the errors field
        next(new ApiError(STATUS_CODES.BAD_REQUEST, errorMessages[0] || "Please enter valid input details.", errorMessages));
      } else {
        next(error);
      }
    }
  };
};
export default validate;
