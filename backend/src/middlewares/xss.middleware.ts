import { Request, Response, NextFunction } from 'express';
import xss from 'xss';

const cleanString = (value: string): string => {
  return xss(value).trim();
};

const sanitize = (data: any): any => {
  if (typeof data === 'string') {
    return cleanString(data);
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitize(item));
  }
  if (data !== null && typeof data === 'object') {
    const cleanObj: any = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        cleanObj[key] = sanitize(data[key]);
      }
    }
    return cleanObj;
  }
  return data;
};

export const xssSanitizer = (req: Request, res: Response, next: NextFunction) => {
  if (req.body) req.body = sanitize(req.body);
  if (req.query) req.query = sanitize(req.query);
  if (req.params) req.params = sanitize(req.params);
  next();
};
export default xssSanitizer;
