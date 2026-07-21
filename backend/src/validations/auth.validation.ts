import { z } from 'zod';
import { MESSAGES } from '../constants/messages';

// Regex Definitions
const FIRST_NAME_REGEX = /^[A-Z][a-zA-Z]*$/;
const LAST_NAME_REGEX = /^[A-Z][a-zA-Z]*(?: [A-Za-z]+)*$/;
const PHONE_REGEX = /^[1-9]\d{4,14}$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-={}\[\]|\\:;"'<>,.?/~`])[^\s]{8,128}$/;
const TIME_12H_REGEX = /^(0[1-9]|1[0-2]):[0-5][0-9]\s(AM|PM)$/;

// Custom Email Validation Function to satisfy every edge case
const emailSchema = z
  .string({ required_error: MESSAGES.VALIDATION.EMAIL_REQUIRED })
  .min(1, MESSAGES.VALIDATION.EMAIL_REQUIRED)
  .max(254, "Email address must be 254 characters or less.")
  .refine((val) => {
    // 1. Standard structure check: must have exactly one '@'
    const parts = val.split('@');
    if (parts.length !== 2) return false;

    const [local, domain] = parts;
    if (!local || !domain) return false;

    // 2. Reject consecutive dots
    if (val.includes('..')) return false;

    // 3. Domain constraints
    // Domain should have at least one dot
    if (!domain.includes('.')) return false;

    // Domain cannot start or end with a dot
    if (domain.startsWith('.') || domain.endsWith('.')) return false;

    const domainParts = domain.split('.');
    const tld = domainParts[domainParts.length - 1];

    // TLD must be valid letters (at least 2 chars, e.g., com, in, org)
    if (!/^[a-zA-Z]{2,}$/.test(tld)) return false;

    // Domain name before TLD must not be purely numeric
    const domainNameBeforeTld = domainParts.slice(0, -1).join('');
    if (/^\d+$/.test(domainNameBeforeTld)) return false;

    // Reject invalid spec characters like ',' or '_' in domain parts
    if (/[^a-zA-Z0-9\-]/.test(domainNameBeforeTld)) return false;

    return true;
  }, { message: MESSAGES.VALIDATION.EMAIL_INVALID });

export const registerSchema = z.object({
  firstName: z
    .string({ required_error: MESSAGES.VALIDATION.FIRST_NAME_REQUIRED })
    .min(2, MESSAGES.VALIDATION.FIRST_NAME_INVALID)
    .max(100, "First name must be 100 characters or less.")
    .regex(FIRST_NAME_REGEX, MESSAGES.VALIDATION.FIRST_NAME_INVALID),
  lastName: z
    .string({ required_error: MESSAGES.VALIDATION.LAST_NAME_REQUIRED })
    .min(2, MESSAGES.VALIDATION.LAST_NAME_INVALID)
    .max(100, "Last name must be 100 characters or less.")
    .regex(LAST_NAME_REGEX, MESSAGES.VALIDATION.LAST_NAME_INVALID),
  email: emailSchema,
  phone: z
    .string({ required_error: MESSAGES.VALIDATION.PHONE_REQUIRED })
    .regex(PHONE_REGEX, MESSAGES.VALIDATION.PHONE_INVALID),
  countryCode: z
    .string({ required_error: MESSAGES.VALIDATION.COUNTRY_CODE_REQUIRED })
    .min(1, MESSAGES.VALIDATION.COUNTRY_CODE_REQUIRED),
  gender: z
    .enum(['male', 'female', 'other'], { errorMap: () => ({ message: MESSAGES.VALIDATION.GENDER_INVALID }) }),
  dateOfBirth: z
    .string({ required_error: MESSAGES.VALIDATION.DOB_REQUIRED })
    .transform((val) => new Date(val))
    .refine((date) => date < new Date(), { message: MESSAGES.VALIDATION.DOB_FUTURE }),
  preferredContactTime: z
    .string({ required_error: MESSAGES.VALIDATION.PREFERRED_TIME_REQUIRED })
    .regex(TIME_12H_REGEX, MESSAGES.VALIDATION.PREFERRED_TIME_INVALID),
  country: z
    .string({ required_error: MESSAGES.VALIDATION.COUNTRY_REQUIRED })
    .min(1, MESSAGES.VALIDATION.COUNTRY_REQUIRED),
  state: z
    .string({ required_error: MESSAGES.VALIDATION.STATE_REQUIRED })
    .min(1, MESSAGES.VALIDATION.STATE_REQUIRED),
  city: z
    .string({ required_error: MESSAGES.VALIDATION.CITY_REQUIRED })
    .min(1, MESSAGES.VALIDATION.CITY_REQUIRED),
  password: z
    .string()
    .optional(),
  confirmPassword: z
    .string()
    .optional(),
  userId: z
    .string()
    .optional(),
  termsAccepted: z
    .boolean({ required_error: MESSAGES.VALIDATION.TERMS_REQUIRED })
    .refine((val) => val === true, { message: MESSAGES.VALIDATION.TERMS_REQUIRED }),
  newsletterSubscribed: z
    .boolean()
    .optional()
    .default(false),
}).superRefine((data, ctx) => {
  const isUpdating = !!data.userId;
  const hasPassword = !!data.password && data.password.trim().length > 0;

  if (!isUpdating) {
    if (!data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: MESSAGES.VALIDATION.PASSWORD_REQUIRED,
        path: ['password'],
      });
    } else if (!PASSWORD_REGEX.test(data.password)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: MESSAGES.VALIDATION.PASSWORD_INVALID,
        path: ['password'],
      });
    }

    if (!data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: MESSAGES.VALIDATION.CONFIRM_PASSWORD_REQUIRED,
        path: ['confirmPassword'],
      });
    } else if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: MESSAGES.VALIDATION.CONFIRM_PASSWORD_MISMATCH,
        path: ['confirmPassword'],
      });
    }
  } else {
    if (hasPassword) {
      if (!PASSWORD_REGEX.test(data.password!)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MESSAGES.VALIDATION.PASSWORD_INVALID,
          path: ['password'],
        });
      }
      if (data.password !== data.confirmPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: MESSAGES.VALIDATION.CONFIRM_PASSWORD_MISMATCH,
          path: ['confirmPassword'],
        });
      }
    }
  }
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: MESSAGES.VALIDATION.PASSWORD_REQUIRED })
    .min(1, MESSAGES.VALIDATION.PASSWORD_REQUIRED),
  rememberMe: z
    .boolean()
    .optional()
    .default(false),
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: z
    .string({ required_error: "OTP is required." })
    .regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
  purpose: z.enum(['register', 'forgot_password'], { errorMap: () => ({ message: "Invalid OTP purpose." }) }),
});

export const resendOtpSchema = z.object({
  email: emailSchema,
  purpose: z.enum(['register', 'forgot_password'], { errorMap: () => ({ message: "Invalid OTP purpose." }) }),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  password: z
    .string({ required_error: MESSAGES.VALIDATION.PASSWORD_REQUIRED })
    .regex(PASSWORD_REGEX, MESSAGES.VALIDATION.PASSWORD_INVALID),
  confirmPassword: z
    .string({ required_error: MESSAGES.VALIDATION.CONFIRM_PASSWORD_REQUIRED }),
}).refine((data) => data.password === data.confirmPassword, {
  message: MESSAGES.VALIDATION.CONFIRM_PASSWORD_MISMATCH,
  path: ['confirmPassword'],
});

export const verifyPhoneOtpSchema = z.object({
  otp: z
    .string({ required_error: "OTP is required." })
    .regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
});
