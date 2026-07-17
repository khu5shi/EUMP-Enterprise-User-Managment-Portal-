import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { MESSAGES } from '../constants/messages';

const storage = multer.memoryStorage();

// Profile picture type filter
const profilePicFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/svg+xml'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.VALIDATION.PROFILE_PICTURE_INVALID_TYPE) as any, false);
  }
};

// Task attachment type filter (Allow PDF, DOC/DOCX, TXT, and images: JPEG, PNG, SVG)
const taskAttachmentFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimeTypes = [
    'image/jpeg',
    'image/png',
    'image/svg+xml',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.TASK.ATTACHMENT_INVALID_TYPE) as any, false);
  }
};

const uploadProfilePicture = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: profilePicFilter,
}).single('profilePicture');

const uploadTaskAttachment = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: taskAttachmentFilter,
}).array('attachments', 10);

export const handleProfilePictureUpload = (req: Request, res: Response, next: NextFunction) => {
  uploadProfilePicture(req, res, (err: any) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.VALIDATION.PROFILE_PICTURE_TOO_LARGE));
      }
      return next(err);
    }
    next();
  });
};

export const handleTaskAttachmentUpload = (req: Request, res: Response, next: NextFunction) => {
  uploadTaskAttachment(req, res, (err: any) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(STATUS_CODES.BAD_REQUEST, MESSAGES.TASK.ATTACHMENT_TOO_LARGE));
      }
      return next(err);
    }
    next();
  });
};
