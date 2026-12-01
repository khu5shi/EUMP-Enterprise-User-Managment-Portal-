import { Router } from 'express';
import {
  createEmployee,
  listEmployees,
  getEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  resetEmployeePassword,
  getDashboardStats,
  getAuditLogs,
  getAuditMonitor
} from '../controllers/employee.controller';
import { isAuthenticate, hasRole, isFullyActive } from '../middlewares/auth.middleware';
import { auditMonitorRateLimiter } from '../middlewares/rateLimiter.middleware';

const router = Router();

// Only fully verified admins can access employee management endpoints
router.use(isAuthenticate);
router.use(hasRole(['admin']));
router.use(isFullyActive);

router.post('/', createEmployee);
router.get('/', listEmployees);
router.get('/dashboard/stats', getDashboardStats);
router.get('/dashboard/audit-logs', getAuditLogs);
router.get('/dashboard/audit-monitor', auditMonitorRateLimiter, getAuditMonitor);
router.get('/:id', getEmployee);
router.put('/:id/status', updateEmployeeStatus);
router.post('/:id/reset-password', resetEmployeePassword);
router.delete('/:id', deleteEmployee);

export default router;
