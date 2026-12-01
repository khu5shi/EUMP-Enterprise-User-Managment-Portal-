import axios from 'axios';

export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/+$/, '');

if (!BACKEND_URL) {
  throw new Error('NEXT_PUBLIC_BACKEND_URL is not configured.');
}

const API_URL = `${BACKEND_URL}/api`;

export const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const getCookie = (name: string): string => {
  if (typeof document === 'undefined') return '';
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || '';
  return '';
};

apiClient.interceptors.request.use(
  async (config) => {
    if (typeof document !== 'undefined') {
      const isMutating = ['post', 'put', 'delete', 'patch'].includes(config.method?.toLowerCase() || '');
      let csrfToken = getCookie('csrfToken');

      // Pre-fetch CSRF token if missing on mutating requests
      if (isMutating && !csrfToken && !config.url?.includes('/csrf-token')) {
        try {
          const res = await axios.get(`${BACKEND_URL}/api/csrf-token`, { withCredentials: true });
          csrfToken = res.data?.csrfToken || getCookie('csrfToken');
        } catch (e) {
          // Non-blocking fallback
        }
      }

      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Skip token refresh logic for login, register, and refresh-token endpoints
    if (
      originalRequest.url?.includes('/auth/login') ||
      originalRequest.url?.includes('/auth/refresh-token') ||
      originalRequest.url?.includes('/auth/register') ||
      originalRequest.url?.includes('/auth/forgot-password') ||
      originalRequest.url?.includes('/auth/reset-password')
    ) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return apiClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Trigger silent cookie refresh rotation
        await apiClient.post('/auth/refresh-token');
        processQueue(null);
        isRefreshing = false;
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        
        // Redirect to login if refreshing token fails (invalid session) on protected routes
        if (typeof window !== 'undefined') {
          const isProtectedRoute = 
            window.location.pathname.startsWith('/dashboard') || 
            window.location.pathname.startsWith('/profile');

          if (isProtectedRoute) {
            window.location.href = '/login';
          }
        }
        return Promise.reject(refreshError);
      }
    }

    if (
      error.response?.status === 403 &&
      (error.response?.data?.message === "USER_BLOCKED" ||
       error.response?.data?.message?.toLowerCase().includes("blocked"))
    ) {
      if (typeof window !== 'undefined') {
        window.location.href = '/blocked';
      }
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export default apiClient;
