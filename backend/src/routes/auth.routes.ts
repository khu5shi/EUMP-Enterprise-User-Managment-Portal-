import { Router, Request, Response, NextFunction } from 'express';
import {
  register,
  verifyRegister,
  resendOTP,
  login,
  forgotPassword,
  verifyForgotPassword,
  resetPassword,
  refresh,
  logout,
  verifyPhone,
  resendPhoneOTPController,
  preRegisterSendEmailOtp,
  preRegisterVerifyEmailOtp,
  preRegisterSendPhoneOtp,
  preRegisterVerifyPhoneOtp,
  saveRegistrationProgress,
  loadRegistrationProgress
} from '../controllers/auth.controller';
import { authRateLimiter } from '../middlewares/rateLimiter.middleware';
import { handleProfilePictureUpload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyPhoneOtpSchema
} from '../validations/auth.validation';
import { isAuthenticate } from '../middlewares/auth.middleware';

const router = Router();

// Middleware to cast form-data strings to primitives before Zod validation
const parseFormDataPrimitives = (req: Request, res: Response, next: NextFunction) => {
  if (req.body.termsAccepted !== undefined) {
    req.body.termsAccepted = req.body.termsAccepted === 'true' || req.body.termsAccepted === true;
  }
  if (req.body.newsletterSubscribed !== undefined) {
    req.body.newsletterSubscribed = req.body.newsletterSubscribed === 'true' || req.body.newsletterSubscribed === true;
  }
  next();
};

router.post(
  '/register',
  authRateLimiter,
  handleProfilePictureUpload,
  parseFormDataPrimitives,
  validate(registerSchema),
  register
);

router.post('/pre-register/send-email-otp', authRateLimiter, preRegisterSendEmailOtp);
router.post('/pre-register/verify-email-otp', authRateLimiter, preRegisterVerifyEmailOtp);
router.post('/pre-register/send-phone-otp', authRateLimiter, preRegisterSendPhoneOtp);
router.post('/pre-register/verify-phone-otp', authRateLimiter, preRegisterVerifyPhoneOtp);
router.post('/pre-register/save-progress', authRateLimiter, saveRegistrationProgress);
router.get('/pre-register/load-progress', authRateLimiter, loadRegistrationProgress);

router.post(
  '/verify-otp',
  authRateLimiter,
  validate(verifyOtpSchema),
  verifyRegister
);

router.post(
  '/resend-otp',
  authRateLimiter,
  validate(resendOtpSchema),
  resendOTP
);

router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  login
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validate(forgotPasswordSchema),
  forgotPassword
);

router.post(
  '/verify-reset-otp',
  authRateLimiter,
  validate(verifyOtpSchema),
  verifyForgotPassword
);

router.post(
  '/reset-password',
  authRateLimiter,
  validate(resetPasswordSchema),
  resetPassword
);

router.post(
  '/verify-phone-otp',
  authRateLimiter,
  isAuthenticate,
  validate(verifyPhoneOtpSchema),
  verifyPhone
);

router.post(
  '/resend-phone-otp',
  authRateLimiter,
  isAuthenticate,
  resendPhoneOTPController
);

router.post('/refresh-token', refresh);
router.post('/logout', logout);

export default router;
