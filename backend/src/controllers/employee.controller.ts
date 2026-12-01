import { Request, Response } from 'express';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createEmployeeService,
  listEmployeesService,
  getEmployeeByIdService,
  updateEmployeeStatusService,
  deleteEmployeeService,
  triggerEmployeePasswordResetService,
  getDashboardStatsService,
  getAuditLogsService
} from '../services/employee.service';
import { z } from 'zod';
import { AUDIT_MONITOR_CONFIG } from '../config/auditMonitor.config';
import { getAuditMonitorResponse } from '../services/auditMonitorEndpoint.service';

const createEmployeeSchema = z.object({
  email: z.string().email("Please provide a valid email address."),
});

const updateStatusSchema = z.object({
  status: z.enum(['active', 'temporary_blocked', 'permanent_blocked', 'pending_profile', 'pending_verification']),
});

export const createEmployee = asyncHandler(async (req: Request, res: Response) => {
  const parsed = createEmployeeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const actor = (req as any).user;
  const employee = await createEmployeeService(
    parsed.data.email,
    actor._id.toString(),
    actor.email
  );

  res.status(STATUS_CODES.CREATED).json(
    new ApiResponse(STATUS_CODES.CREATED, employee, "Employee created successfully and invitation email sent.")
  );
});

export const listEmployees = asyncHandler(async (req: Request, res: Response) => {
  const search = String(req.query.search || '');
  const status = String(req.query.status || 'all');
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);

  const actor = (req as any).user;
  const { employees, total } = await listEmployeesService(search, status, page, limit);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { employees, total, page, limit }, "Employees list retrieved successfully.")
  );
});

export const getEmployee = asyncHandler(async (req: Request, res: Response) => {
  const actor = (req as any).user;
  const employee = await getEmployeeByIdService(req.params.id);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, employee, "Employee details retrieved successfully.")
  );
});

export const updateEmployeeStatus = asyncHandler(async (req: Request, res: Response) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const actor = (req as any).user;
  const employee = await updateEmployeeStatusService(
    req.params.id,
    parsed.data.status,
    actor._id.toString(),
    actor.email
  );

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, employee, `Employee status updated to ${parsed.data.status} successfully.`)
  );
});

export const deleteEmployee = asyncHandler(async (req: Request, res: Response) => {
  const actor = (req as any).user;
  await deleteEmployeeService(req.params.id, actor._id.toString(), actor.email);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Employee deleted successfully.")
  );
});

export const resetEmployeePassword = asyncHandler(async (req: Request, res: Response) => {
  const actor = (req as any).user;
  await triggerEmployeePasswordResetService(req.params.id, actor._id.toString(), actor.email);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Password reset link sent to employee email successfully.")
  );
});

export const getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
  const actor = (req as any).user;
  const stats = await getDashboardStatsService();
  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, stats, "Dashboard statistics retrieved successfully.")
  );
});

export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const search = String(req.query.search || '');
  const action = String(req.query.action || 'all');
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);

  const actor = (req as any).user;
  const { logs, total } = await getAuditLogsService(search, action, page, limit);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { logs, total, page, limit }, "Audit logs retrieved successfully.")
  );
});

export const getAuditMonitor = asyncHandler(async (req: Request, res: Response) => {
  const windowHours = req.query.windowHours === undefined
    ? AUDIT_MONITOR_CONFIG.defaultWindowHours
    : Number(req.query.windowHours);

  if (!Number.isInteger(windowHours) || windowHours < 1 || windowHours > AUDIT_MONITOR_CONFIG.maxWindowHours) {
    throw new ApiError(
      STATUS_CODES.BAD_REQUEST,
      `windowHours must be an integer between 1 and ${AUDIT_MONITOR_CONFIG.maxWindowHours}.`
    );
  }

  const actor = (req as any).user;
  const result = await getAuditMonitorResponse(windowHours, {
    actorId: actor._id.toString(),
    email: actor.email,
  });

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, 'AI audit monitor analysis retrieved successfully.')
  );
});
