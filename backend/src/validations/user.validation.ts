import { z } from 'zod';
import { MESSAGES } from '../constants/messages';

const FIRST_NAME_REGEX = /^[A-Z][a-zA-Z]*$/;
const LAST_NAME_REGEX = /^[A-Z][a-zA-Z]*(?: [A-Za-z]+)*$/;
const PHONE_REGEX = /^[1-9]\d{4,14}$/;
const TIME_12H_REGEX = /^(0[1-9]|1[0-2]):[0-5][0-9]\s(AM|PM)$/;

export const updateProfileSchema = z.object({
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
  phone: z
    .string()
    .regex(PHONE_REGEX, MESSAGES.VALIDATION.PHONE_INVALID)
    .optional(),
  countryCode: z
    .string()
    .optional(),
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
  newsletterSubscribed: z
    .boolean()
    .optional(),
});
