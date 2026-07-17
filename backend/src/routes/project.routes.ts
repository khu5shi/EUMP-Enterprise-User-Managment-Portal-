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

// Apply authentication guards to all project routes
router.use(isAuthenticate);
router.use(isFullyActive);

router.get('/', getProjects);
router.get('/:id', getProject);
router.post('/', hasRole(['admin']), createProject);
router.put('/:id', hasRole(['admin']), updateProject);
router.delete('/:id', hasRole(['admin']), deleteProject);

export default router;
