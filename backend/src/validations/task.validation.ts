import { z } from 'zod';
import { MESSAGES } from '../constants/messages';

export const createTaskSchema = z.object({
  title: z
    .string({ required_error: MESSAGES.VALIDATION.TITLE_REQUIRED })
    .min(1, MESSAGES.VALIDATION.TITLE_REQUIRED),
  description: z
    .string({ required_error: MESSAGES.VALIDATION.DESCRIPTION_REQUIRED })
    .min(1, MESSAGES.VALIDATION.DESCRIPTION_REQUIRED),
  priority: z
    .enum(['low', 'medium', 'high'], { errorMap: () => ({ message: MESSAGES.VALIDATION.PRIORITY_INVALID }) }),
  status: z
    .enum(['pending', 'in_progress', 'completed'], { errorMap: () => ({ message: MESSAGES.VALIDATION.STATUS_INVALID }) }),
  dueDate: z
    .string({ required_error: MESSAGES.VALIDATION.DUE_DATE_REQUIRED })
    .transform((val) => new Date(val)),
  dueTime: z
    .string({ required_error: MESSAGES.VALIDATION.DUE_TIME_REQUIRED })
    .min(1, MESSAGES.VALIDATION.DUE_TIME_REQUIRED),
  userId: z.string().optional(),
  projectId: z.string().optional(),
});
export default createTaskSchema;
