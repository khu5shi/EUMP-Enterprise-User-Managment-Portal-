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

/**
 * @openapi
 * tags:
 *   name: Tasks
 *   description: Operational task management endpoints
 */

// Apply authentication and active status guards to all task endpoints
router.use(isAuthenticate);
router.use(isFullyActive);

/**
 * @openapi
 * /api/tasks:
 *   get:
 *     summary: Fetch tasks (paginated, searchable, filterable)
 *     tags: [Tasks]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Task log entries fetched successfully
 *   post:
 *     summary: Create a new operational task with file attachment
 *     tags: [Tasks]
 *     security:
 *       - cookieAuth: []
 */
import { xssSanitizer } from '../middlewares/xss.middleware';

router.get('/', getTasks);
router.post('/', handleTaskAttachmentUpload, xssSanitizer, validate(createTaskSchema), createTask);

/**
 * @openapi
 * /api/tasks/{id}:
 *   put:
 *     summary: Update an existing task
 *     tags: [Tasks]
 *     security:
 *       - cookieAuth: []
 *   delete:
 *     summary: Delete a task
 *     tags: [Tasks]
 *     security:
 *       - cookieAuth: []
 */
router.put('/:id', updateTask);
router.delete('/:id', deleteTask);

export default router;
