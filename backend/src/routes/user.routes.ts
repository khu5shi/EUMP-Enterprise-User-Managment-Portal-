import { Router, Request, Response, NextFunction } from 'express';
import {
  getProfile,
  updateProfile,
  updateProfilePicture,
  deleteProfilePicture,
  deleteAccount,
  exportData
} from '../controllers/user.controller';
import {
  sendPhoneOTPForEmailChange,
  verifyPhoneBeforeEmailChange,
  requestEmailChange,
  confirmEmailChange,
  sendEmailOTPForPhoneChange,
  verifyEmailBeforePhoneChange,
  requestPhoneChange,
  confirmPhoneChange
} from '../controllers/contactChange.controller';
import { isAuthenticate } from '../middlewares/auth.middleware';
import { handleProfilePictureUpload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import { updateProfileSchema } from '../validations/user.validation';

const router = Router();

/**
 * @openapi
 * tags:
 *   name: Users
 *   description: Profile management, avatar uploads, account deletion, and data exports
 */

// Apply authentication guard to all profile endpoints
router.use(isAuthenticate);

/**
 * @openapi
 * /api/users/profile:
 *   get:
 *     summary: Fetch current authenticated user profile
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Profile payload retrieved successfully
 *   put:
 *     summary: Update profile details
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 */
router.get('/profile', getProfile);

// Middleware to cast form-data strings to primitives before updating profile if needed
const parseProfileFormData = (req: Request, res: Response, next: NextFunction) => {
  if (req.body.newsletterSubscribed !== undefined) {
    req.body.newsletterSubscribed = req.body.newsletterSubscribed === 'true' || req.body.newsletterSubscribed === true;
  }
  next();
};

router.put('/profile', parseProfileFormData, validate(updateProfileSchema), updateProfile);

/**
 * @openapi
 * /api/users/profile-picture:
 *   put:
 *     summary: Upload or update profile picture via Cloudinary
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *   delete:
 *     summary: Delete profile picture and fall back to initials avatar
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 */
import { xssSanitizer } from '../middlewares/xss.middleware';

router.put('/profile-picture', handleProfilePictureUpload, xssSanitizer, updateProfilePicture);
router.delete('/profile-picture', deleteProfilePicture);

/**
 * @openapi
 * /api/users/delete-account:
 *   delete:
 *     summary: Delete user account with DPDP 2023 compliant PII anonymization and archiving
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Account anonymized, PII erased, 90-day archive created, cookies cleared.
 */
router.delete('/delete-account', deleteAccount);

/**
 * @openapi
 * /api/users/export-data:
 *   get:
 *     summary: Export personal data and user logs (JSON payload)
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 */
router.get('/export-data', exportData);

// Email Change Flow routes
router.post('/change-email/send-phone-otp', sendPhoneOTPForEmailChange);
router.post('/change-email/verify-phone-otp', verifyPhoneBeforeEmailChange);
router.post('/change-email/request', requestEmailChange);
router.post('/change-email/confirm', confirmEmailChange);

// Phone Change Flow routes
router.post('/change-phone/send-email-otp', sendEmailOTPForPhoneChange);
router.post('/change-phone/verify-email-otp', verifyEmailBeforePhoneChange);
router.post('/change-phone/request', requestPhoneChange);
router.post('/change-phone/confirm', confirmPhoneChange);

export default router;
