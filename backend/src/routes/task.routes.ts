import { Router } from 'express';
import {
  getTasks,
  createTask,
  updateTask,
  deleteTask
} from '../controllers/task.controller';
import { isAuthenticate, isFullyActive } from '../middlewares/auth.middleware';
import { handleTaskAttachmentUpload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import { createTaskSchema } from '../validations/task.validation';

const router = Router();

// Apply authentication and active status guards to all task endpoints
router.use(isAuthenticate);
router.use(isFullyActive);

router.get('/', getTasks);
router.post('/', handleTaskAttachmentUpload, validate(createTaskSchema), createTask);
router.put('/:id', updateTask);
router.delete('/:id', deleteTask);

export default router;
