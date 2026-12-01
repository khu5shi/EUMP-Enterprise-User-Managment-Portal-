import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Harmonize SMTP environment variables before validation
process.env.SMTP_USER = process.env.SMTP_USER || process.env.SMTP_MAIL;
process.env.SMTP_PASS = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required."),
  JWT_ACCESS_SECRET: z.string().min(1, "JWT_ACCESS_SECRET is required."),
  JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required."),
  FRONTEND_URL: z.string().url("FRONTEND_URL must be a valid URL."),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().email().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is required."),
  CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required."),
  CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required."),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  AUDIT_WORKING_HOURS_START: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('09:00'),
  AUDIT_WORKING_HOURS_END: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('17:00'),
  AUDIT_WORKING_HOURS_TIME_ZONE: z.string().default('UTC').refine((timeZone) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
      return true;
    } catch {
      return false;
    }
  }, 'AUDIT_WORKING_HOURS_TIME_ZONE must be a valid IANA timezone.'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("❌ Environment configuration validation failed:");
  console.error(JSON.stringify(parsedEnv.error.format(), null, 2));
  process.exit(1);
}

export const ENV = parsedEnv.data;
