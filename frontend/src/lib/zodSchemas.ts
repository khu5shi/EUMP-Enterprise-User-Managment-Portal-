import { z } from 'zod';
import { MESSAGES } from '../constants/messages';

const NAME_REGEX = /^[a-zA-Z]+( [a-zA-Z]+)*$/;
const PHONE_REGEX = /^[1-9]\d{9}$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-={}\[\]|\\:;"'<>,.?/~`])[^\s]{8,128}$/;
const TIME_12H_REGEX = /^(0[1-9]|1[0-2]):[0-5][0-9]\s(AM|PM)$/;

const emailSchema = z
  .string()
  .min(1, MESSAGES.VALIDATION.EMAIL_REQUIRED)
  .max(254, "Please ensure email address is 254 characters or less.")
  .refine((val) => {
    const parts = val.split('@');
    if (parts.length !== 2) return false;

    const [local, domain] = parts;
    if (!local || !domain) return false;
    if (val.includes('..')) return false;
    if (!domain.includes('.')) return false;
    if (domain.startsWith('.') || domain.endsWith('.')) return false;

    const domainParts = domain.split('.');
    const tld = domainParts[domainParts.length - 1];

    if (!/^[a-zA-Z]{2,}$/.test(tld)) return false;

    const domainNameBeforeTld = domainParts.slice(0, -1).join('');
    if (/^\d+$/.test(domainNameBeforeTld)) return false;
    if (/[^a-zA-Z0-9\-]/.test(domainNameBeforeTld)) return false;

    return true;
  }, { message: MESSAGES.VALIDATION.EMAIL_INVALID });

export const registerSchema = z.object({
  firstName: z
    .string()
    .min(1, MESSAGES.VALIDATION.FIRST_NAME_REQUIRED)
    .min(2, MESSAGES.VALIDATION.FIRST_NAME_INVALID)
    .max(100, "Please ensure first name is 100 characters or less.")
    .regex(NAME_REGEX, MESSAGES.VALIDATION.FIRST_NAME_INVALID)
    .refine((val) => /^[A-Z]/.test(val), MESSAGES.VALIDATION.FIRST_NAME_CAPS),
  lastName: z
    .string()
    .min(1, MESSAGES.VALIDATION.LAST_NAME_REQUIRED)
    .min(2, MESSAGES.VALIDATION.LAST_NAME_INVALID)
    .max(100, "Please ensure last name is 100 characters or less.")
    .regex(NAME_REGEX, MESSAGES.VALIDATION.LAST_NAME_INVALID)
    .refine((val) => /^[A-Z]/.test(val), MESSAGES.VALIDATION.LAST_NAME_CAPS),
  email: emailSchema,
  phone: z
    .string()
    .min(1, MESSAGES.VALIDATION.PHONE_REQUIRED)
    .regex(PHONE_REGEX, MESSAGES.VALIDATION.PHONE_INVALID),
  countryCode: z
    .string()
    .min(1, MESSAGES.VALIDATION.COUNTRY_CODE_REQUIRED),
  gender: z
    .enum(['male', 'female', 'other'], { message: MESSAGES.VALIDATION.GENDER_INVALID }),
  dateOfBirth: z
    .string()
    .min(1, MESSAGES.VALIDATION.DOB_REQUIRED)
    .refine((val) => {
      const date = new Date(val);
      return date < new Date() && !isNaN(date.getTime());
    }, { message: MESSAGES.VALIDATION.DOB_FUTURE }),
  preferredContactTime: z
    .string()
    .min(1, MESSAGES.VALIDATION.PREFERRED_TIME_REQUIRED)
    .regex(TIME_12H_REGEX, MESSAGES.VALIDATION.PREFERRED_TIME_INVALID),
  country: z
    .string()
    .min(1, MESSAGES.VALIDATION.COUNTRY_REQUIRED),
  state: z
    .string()
    .min(1, MESSAGES.VALIDATION.STATE_REQUIRED),
  city: z
    .string()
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
    .boolean()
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
    .string()
    .min(1, MESSAGES.VALIDATION.PASSWORD_REQUIRED),
  rememberMe: z
    .boolean()
    .optional()
    .default(false),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const verifyOtpSchema = z.object({
  otp: z
    .string()
    .min(1, "Please enter the OTP.")
    .regex(/^\d{6}$/, "Please enter exactly 6 digits for the OTP."),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(1, MESSAGES.VALIDATION.PASSWORD_REQUIRED)
    .regex(PASSWORD_REGEX, MESSAGES.VALIDATION.PASSWORD_INVALID),
  confirmPassword: z
    .string()
    .min(1, MESSAGES.VALIDATION.CONFIRM_PASSWORD_REQUIRED),
}).refine((data) => data.password === data.confirmPassword, {
  message: MESSAGES.VALIDATION.CONFIRM_PASSWORD_MISMATCH,
  path: ['confirmPassword'],
});

export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .min(1, MESSAGES.VALIDATION.FIRST_NAME_REQUIRED)
    .min(2, MESSAGES.VALIDATION.FIRST_NAME_INVALID)
    .max(100, "Please ensure first name is 100 characters or less.")
    .regex(NAME_REGEX, MESSAGES.VALIDATION.FIRST_NAME_INVALID)
    .refine((val) => /^[A-Z]/.test(val), MESSAGES.VALIDATION.FIRST_NAME_CAPS),
  lastName: z
    .string()
    .min(1, MESSAGES.VALIDATION.LAST_NAME_REQUIRED)
    .min(2, MESSAGES.VALIDATION.LAST_NAME_INVALID)
    .max(100, "Please ensure last name is 100 characters or less.")
    .regex(NAME_REGEX, MESSAGES.VALIDATION.LAST_NAME_INVALID)
    .refine((val) => /^[A-Z]/.test(val), MESSAGES.VALIDATION.LAST_NAME_CAPS),
  phone: z
    .string()
    .min(1, MESSAGES.VALIDATION.PHONE_REQUIRED)
    .regex(PHONE_REGEX, MESSAGES.VALIDATION.PHONE_INVALID),
  countryCode: z
    .string()
    .min(1, MESSAGES.VALIDATION.COUNTRY_CODE_REQUIRED),
  gender: z
    .enum(['male', 'female', 'other'], { message: MESSAGES.VALIDATION.GENDER_INVALID }),
  dateOfBirth: z
    .string()
    .min(1, MESSAGES.VALIDATION.DOB_REQUIRED)
    .refine((val) => {
      const date = new Date(val);
      return date < new Date() && !isNaN(date.getTime());
    }, { message: MESSAGES.VALIDATION.DOB_FUTURE }),
  preferredContactTime: z
    .string()
    .min(1, MESSAGES.VALIDATION.PREFERRED_TIME_REQUIRED)
    .regex(TIME_12H_REGEX, MESSAGES.VALIDATION.PREFERRED_TIME_INVALID),
  country: z
    .string()
    .min(1, MESSAGES.VALIDATION.COUNTRY_REQUIRED),
  state: z
    .string()
    .min(1, MESSAGES.VALIDATION.STATE_REQUIRED),
  city: z
    .string()
    .min(1, MESSAGES.VALIDATION.CITY_REQUIRED),
  newsletterSubscribed: z
    .boolean()
    .optional(),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .min(1, MESSAGES.VALIDATION.TITLE_REQUIRED),
  description: z
    .string()
    .min(1, MESSAGES.VALIDATION.DESCRIPTION_REQUIRED),
  priority: z
    .enum(['low', 'medium', 'high'], { message: MESSAGES.VALIDATION.PRIORITY_REQUIRED }),
  status: z
    .enum(['pending', 'in_progress', 'completed'], { message: MESSAGES.VALIDATION.STATUS_REQUIRED }),
  dueDate: z
    .string()
    .min(1, MESSAGES.VALIDATION.DUE_DATE_REQUIRED),
  dueTime: z
    .string()
    .min(1, MESSAGES.VALIDATION.DUE_TIME_REQUIRED),
  userId: z
    .string()
    .optional(),
  projectId: z
    .string()
    .optional(),
});
export default registerSchema;
