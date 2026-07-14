export class ApiError extends Error {
  statusCode: number;
  errors: any[];
  success: boolean;
  code?: string;
  data?: any;

  constructor(statusCode: number, message: string, errors: any[] = [], stack = "", code?: string, data?: any) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.success = false;
    this.code = code;
    this.data = data;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}
export default ApiError;
