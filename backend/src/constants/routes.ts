export const ROUTES = {
  AUTH: {
    BASE: '/api/auth',
    REGISTER: '/register',
    VERIFY_OTP: '/verify-otp',
    RESEND_OTP: '/resend-otp',
    LOGIN: '/login',
    FORGOT_PASSWORD: '/forgot-password',
    VERIFY_RESET_OTP: '/verify-reset-otp',
    RESET_PASSWORD: '/reset-password',
    LOGOUT: '/logout',
    REFRESH: '/refresh-token',
  },
  USERS: {
    BASE: '/api/users',
    PROFILE: '/profile',
    PROFILE_PICTURE: '/profile-picture',
  },
  TASKS: {
    BASE: '/api/tasks',
    ROOT: '/',
    BY_ID: '/:id',
  },
} as const;
