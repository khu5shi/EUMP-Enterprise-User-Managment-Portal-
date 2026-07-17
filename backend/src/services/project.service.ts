import { Project, IProject } from '../models/project.model';
import { User } from '../models/user.model';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { sendEmployeeProjectNotificationEmail } from './mail.service';
import mongoose from 'mongoose';

export const createProjectService = async (
  name: string,
  description: string,
  employeeIds: string[],
  creatorId: string
): Promise<IProject> => {
  const project = await Project.create({
    name,
    description,
    employees: employeeIds.map(id => new mongoose.Types.ObjectId(id)),
    createdBy: new mongoose.Types.ObjectId(creatorId)
  });

  // Notify newly assigned employees
  if (employeeIds && employeeIds.length > 0) {
    const employees = await User.find({ _id: { $in: employeeIds }, role: 'employee', isDeleted: false });
    for (const emp of employees) {
      await sendEmployeeProjectNotificationEmail(emp.email, name, 'added');
    }
  }

  return project;
};

export const listProjectsService = async (): Promise<IProject[]> => {
  return Project.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
};

export const getProjectByIdService = async (id: string): Promise<IProject> => {
  const project = await Project.findOne({ _id: id, isDeleted: { $ne: true } });
  if (!project) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Project not found.");
  }
  return project;
};

export const updateProjectService = async (
  id: string,
  updates: { name?: string; description?: string; status?: 'pending' | 'in_progress' | 'completed'; employees?: string[] }
): Promise<IProject> => {
  const project = await Project.findOne({ _id: id, isDeleted: { $ne: true } });
  if (!project) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Project not found.");
  }

  const oldEmployees = project.employees.map(e => e.toString());
  const newEmployees = updates.employees || [];

  if (updates.name !== undefined) project.name = updates.name;
  if (updates.description !== undefined) project.description = updates.description;
  if (updates.status !== undefined) project.status = updates.status;
  if (updates.employees !== undefined) {
    project.employees = newEmployees.map(eId => new mongoose.Types.ObjectId(eId));
  }

  await project.save();

  // Send notifications for employee changes
  if (updates.employees !== undefined) {
    const addedIds = newEmployees.filter(eId => !oldEmployees.includes(eId));
    const removedIds = oldEmployees.filter(eId => !newEmployees.includes(eId));

    if (addedIds.length > 0) {
      const addedEmps = await User.find({ _id: { $in: addedIds }, role: 'employee', isDeleted: false });
      for (const emp of addedEmps) {
        await sendEmployeeProjectNotificationEmail(emp.email, project.name, 'added');
      }
    }

    if (removedIds.length > 0) {
      const removedEmps = await User.find({ _id: { $in: removedIds }, role: 'employee', isDeleted: false });
      for (const emp of removedEmps) {
        await sendEmployeeProjectNotificationEmail(emp.email, project.name, 'removed');
      }
    }
  }

  return project;
};

export const deleteProjectService = async (id: string): Promise<void> => {
  const result = await Project.deleteOne({ _id: id });
  if (result.deletedCount === 0) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Project not found.");
  }
};
