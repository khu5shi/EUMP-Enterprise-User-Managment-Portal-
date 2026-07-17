import { Request, Response } from 'express';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createProjectService,
  listProjectsService,
  getProjectByIdService,
  updateProjectService,
  deleteProjectService
} from '../services/project.service';
import { z } from 'zod';

const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required."),
  description: z.string().optional().default(''),
  employees: z.array(z.string()).optional().default([]),
});

const updateProjectSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(['pending', 'in_progress', 'completed']).optional(),
  employees: z.array(z.string()).optional(),
});

export const createProject = asyncHandler(async (req: Request, res: Response) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const user = (req as any).user;
  const project = await createProjectService(
    parsed.data.name,
    parsed.data.description,
    parsed.data.employees,
    user._id.toString()
  );

  res.status(STATUS_CODES.CREATED).json(
    new ApiResponse(STATUS_CODES.CREATED, project, "Project created successfully.")
  );
});

export const getProjects = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const projects = await listProjectsService();

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, projects, "Projects list retrieved successfully.")
  );
});

export const getProject = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const project = await getProjectByIdService(req.params.id);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, project, "Project retrieved successfully.")
  );
});

export const updateProject = asyncHandler(async (req: Request, res: Response) => {
  const parsed = updateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, parsed.error.errors[0].message);
  }

  const user = (req as any).user;
  const project = await updateProjectService(
    req.params.id,
    parsed.data
  );

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, project, "Project updated successfully.")
  );
});

export const deleteProject = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  await deleteProjectService(req.params.id);

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, "Project deleted successfully.")
  );
});
