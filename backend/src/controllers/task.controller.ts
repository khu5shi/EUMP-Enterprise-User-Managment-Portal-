import { Request, Response, NextFunction } from 'express';
import { Task } from '../models/task.model';
import { User } from '../models/user.model';
import { uploadToCloudinary, deleteFromCloudinary } from '../services/cloudinary.service';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import { asyncHandler } from '../utils/asyncHandler';
import {
  sendEmployeeTaskNotificationEmail,
  sendAdminTaskStatusNotificationEmail
} from '../services/mail.service';
import mongoose from 'mongoose';

export const getTasks = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const query: any = { isDeleted: { $ne: true } };

  if (user.role === 'employee') {
    query.userId = user._id;
  } else {
    // Admin can filter by userId if passed in query params
    const filterUserId = req.query.userId;
    if (filterUserId) {
      query.userId = filterUserId;
    }
  }

  const tasks = await Task.find(query)
    .populate('userId', 'firstName lastName email')
    .populate('projectId', 'name description status')
    .sort({ createdAt: -1 });

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, tasks, MESSAGES.TASK.FETCH_SUCCESS)
  );
});

export const createTask = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user;
  
  if (user.role !== 'admin') {
    throw new ApiError(STATUS_CODES.FORBIDDEN, "Only administrators are permitted to create tasks.");
  }

  const attachments: any[] = [];

  try {
    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files) {
        const uploadResult = await uploadToCloudinary(file.buffer, 'eump/tasks');
        attachments.push({
          url: uploadResult.secure_url,
          publicId: uploadResult.public_id,
          name: file.originalname,
        });
      }
    }

    let attachmentUrl = '';
    let attachmentPublicId = '';
    if (attachments.length > 0) {
      attachmentUrl = attachments[0].url;
      attachmentPublicId = attachments[0].publicId;
    }

    const { title, description, priority, status, dueDate, dueTime, userId, projectId } = req.body;

    if (!userId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "An employee assignment is required.");
    }

    // Verify assigned employee exists
    const employee = await User.findOne({
      _id: userId,
      role: 'employee',
      isDeleted: false
    });

    if (!employee) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Assigned employee does not belong to your organization.");
    }

    const task = await Task.create({
      userId: new mongoose.Types.ObjectId(userId),
      projectId: projectId ? new mongoose.Types.ObjectId(projectId) : undefined,
      title,
      description,
      priority,
      status,
      dueDate,
      dueTime,
      attachmentUrl,
      attachmentPublicId,
      attachments,
    });

    // Notify employee of task assignment
    await sendEmployeeTaskNotificationEmail(employee.email, title, 'assigned');

    res.status(STATUS_CODES.CREATED).json(
      new ApiResponse(STATUS_CODES.CREATED, task, MESSAGES.TASK.CREATE_SUCCESS)
    );
  } catch (error) {
    if (attachments.length > 0) {
      for (const att of attachments) {
        if (att.publicId) {
          await deleteFromCloudinary(att.publicId);
        }
      }
    }
    next(error);
  }
});

export const updateTask = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user;
  const taskId = req.params.id;

  const task = await Task.findOne({ _id: taskId, isDeleted: { $ne: true } });
  if (!task) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.TASK.TASK_NOT_FOUND);
  }

  const { title, description, priority, status, dueDate, dueTime, userId, projectId } = req.body;

  if (user.role === 'employee') {
    if (task.userId.toString() !== user._id.toString()) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "You are only permitted to update tasks assigned to you.");
    }
    // Employee can ONLY update task status
    const bodyFields = Object.keys(req.body);
    if (bodyFields.some(key => key !== 'status')) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Employees are only permitted to update task status.");
    }

    const oldStatus = task.status;
    task.status = status;
    await task.save();

    // Notify Admin of task status update
    const admin = await User.findOne({ role: 'admin', isDeleted: false });
    if (admin) {
      const employeeName = `${user.firstName} ${user.lastName}`;
      await sendAdminTaskStatusNotificationEmail(admin.email, employeeName, task.title, status);
    }

    return res.status(STATUS_CODES.OK).json(
      new ApiResponse(STATUS_CODES.OK, task, "Task status updated successfully.")
    );
  }

  // Admin can edit all fields
  const oldUserId = task.userId.toString();
  const newUserId = userId || oldUserId;

  if (userId && oldUserId !== newUserId) {
    // Verify new employee exists
    const newEmployee = await User.findOne({
      _id: newUserId,
      role: 'employee',
      isDeleted: false
    });
    if (!newEmployee) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Assigned employee does not belong to your organization.");
    }
    task.userId = new mongoose.Types.ObjectId(newUserId);

    // Notify old and new employee
    const oldEmployee = await User.findById(oldUserId);
    if (oldEmployee) {
      await sendEmployeeTaskNotificationEmail(oldEmployee.email, task.title, 'removed');
    }
    await sendEmployeeTaskNotificationEmail(newEmployee.email, task.title, 'assigned');
  }

  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (priority !== undefined) task.priority = priority;
  if (status !== undefined) task.status = status;
  if (dueDate !== undefined) task.dueDate = new Date(dueDate);
  if (dueTime !== undefined) task.dueTime = dueTime;
  if (projectId !== undefined) {
    task.projectId = projectId ? new mongoose.Types.ObjectId(projectId) : undefined;
  }

  await task.save();

  // Notify assigned employee of update if assignment didn't change
  if (oldUserId === newUserId) {
    const employee = await User.findById(task.userId);
    if (employee) {
      await sendEmployeeTaskNotificationEmail(employee.email, task.title, 'updated');
    }
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, task, "Task updated successfully.")
  );
});

export const deleteTask = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  
  if (user.role !== 'admin') {
    throw new ApiError(STATUS_CODES.FORBIDDEN, "Only administrators are permitted to delete tasks.");
  }

  const taskId = req.params.id;
  const task = await Task.findOne({ _id: taskId, isDeleted: { $ne: true } });
  if (!task) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.TASK.TASK_NOT_FOUND);
  }

  await Task.findByIdAndDelete(taskId);

  // Delete all attachments from Cloudinary
  if (task.attachments && task.attachments.length > 0) {
    for (const att of task.attachments) {
      if (att.publicId) {
        await deleteFromCloudinary(att.publicId);
      }
    }
  }
  if (task.attachmentPublicId) {
    await deleteFromCloudinary(task.attachmentPublicId);
  }

  // Notify employee of task removal
  const employee = await User.findById(task.userId);
  if (employee) {
    await sendEmployeeTaskNotificationEmail(employee.email, task.title, 'removed');
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, MESSAGES.TASK.DELETE_SUCCESS)
  );
});
