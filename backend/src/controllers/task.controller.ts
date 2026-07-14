import { Request, Response, NextFunction } from 'express';
import { Task } from '../models/task.model';
import { uploadToCloudinary, deleteFromCloudinary } from '../services/cloudinary.service';
import { ApiResponse } from '../utils/apiResponse';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';
import { asyncHandler } from '../utils/asyncHandler';

export const getTasks = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const query: any = {};

  if (user.role === 'employee') {
    query.userId = user._id;
  } else {
    // Admin can filter by userId if passed in query params
    const filterUserId = req.query.userId;
    if (filterUserId) {
      query.userId = filterUserId;
    }
  }

  const tasks = await Task.find(query).populate('userId', 'firstName lastName email').sort({ createdAt: -1 });

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, tasks, MESSAGES.TASK.FETCH_SUCCESS)
  );
});

export const createTask = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const userId = (req as any).user._id;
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

    // Legacy fallbacks for compatibility
    let attachmentUrl = '';
    let attachmentPublicId = '';
    if (attachments.length > 0) {
      attachmentUrl = attachments[0].url;
      attachmentPublicId = attachments[0].publicId;
    }

    const { title, description, priority, status, dueDate, dueTime } = req.body;

    const task = await Task.create({
      userId,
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

    res.status(STATUS_CODES.CREATED).json(
      new ApiResponse(STATUS_CODES.CREATED, task, MESSAGES.TASK.CREATE_SUCCESS)
    );
  } catch (error) {
    // Rollback any uploaded files if database insert fails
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

export const deleteTask = asyncHandler(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const taskId = req.params.id;

  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, MESSAGES.TASK.TASK_NOT_FOUND);
  }

  // Prevent user from deleting someone else's task unless they are admin
  if (user.role !== 'admin' && task.userId.toString() !== user._id.toString()) {
    throw new ApiError(STATUS_CODES.FORBIDDEN, MESSAGES.AUTH.FORBIDDEN);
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

  // Delete legacy attachment if present
  if (task.attachmentPublicId) {
    await deleteFromCloudinary(task.attachmentPublicId);
  }

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, MESSAGES.TASK.DELETE_SUCCESS)
  );
});
