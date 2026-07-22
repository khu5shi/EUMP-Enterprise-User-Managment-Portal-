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

/**
 * @openapi
 * tags:
 *   name: Auth
 *   description: Authentication, registration, and OTP verification endpoints
 */

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     summary: Register a new enterprise user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - firstName
 *               - lastName
 *               - email
 *               - password
 *               - phone
 *               - gender
 *               - dateOfBirth
 *               - country
 *               - state
 *               - city
 *               - termsAccepted
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               phone:
 *                 type: string
 *               gender:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *               country:
 *                 type: string
 *               state:
 *                 type: string
 *               city:
 *                 type: string
 *               termsAccepted:
 *                 type: boolean
 *               file:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: Validation error
 */
import { xssSanitizer } from '../middlewares/xss.middleware';

router.post(
  '/register',
  authRateLimiter,
  handleProfilePictureUpload,
  xssSanitizer,
  parseFormDataPrimitives,
  validate(registerSchema),
  register
);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: User login
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful, sets httpOnly access and refresh token cookies
 *       401:
 *         description: Invalid credentials
 */
router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  login
);

/**
 * @openapi
 * /api/auth/pre-register/send-email-otp:
 *   post:
 *     summary: Send email OTP code
 *     tags: [Auth]
 */
router.post('/pre-register/send-email-otp', authRateLimiter, preRegisterSendEmailOtp);

/**
 * @openapi
 * /api/auth/pre-register/verify-email-otp:
 *   post:
 *     summary: Verify email OTP code
 *     tags: [Auth]
 */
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

/**
 * @openapi
 * /api/auth/refresh-token:
 *   post:
 *     summary: Refresh JWT access token
 *     tags: [Auth]
 */
router.post('/refresh-token', refresh);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: Logout user and clear session cookies
 *     tags: [Auth]
 */
router.post('/logout', logout);

export default router;
