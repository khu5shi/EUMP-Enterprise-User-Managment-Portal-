import { Router } from 'express';
import {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject
} from '../controllers/project.controller';
import { isAuthenticate, isFullyActive, hasRole } from '../middlewares/auth.middleware';

const router = Router();

/**
 * @openapi
 * tags:
 *   name: Projects
 *   description: Enterprise project management endpoints
 */

// Apply authentication guards to all project routes
router.use(isAuthenticate);
router.use(isFullyActive);

/**
 * @openapi
 * /api/projects:
 *   get:
 *     summary: Fetch active enterprise projects
 *     tags: [Projects]
 *     security:
 *       - cookieAuth: []
 *   post:
 *     summary: Create a project (Admin only)
 *     tags: [Projects]
 *     security:
 *       - cookieAuth: []
 */
router.get('/', getProjects);
router.get('/:id', getProject);
router.post('/', hasRole(['admin']), createProject);
router.put('/:id', hasRole(['admin']), updateProject);
router.delete('/:id', hasRole(['admin']), deleteProject);

export default router;
