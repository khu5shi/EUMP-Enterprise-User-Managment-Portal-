# RESTful API Endpoint Specifications

Interactive OpenAPI 3.0 documentation is available at runtime at `http://localhost:5001/api-docs`.

---

## Authentication Endpoints (`/api/auth`)

### 1. Pre-Register Send Email OTP
- **Method:** `POST`
- **Route:** `/api/auth/pre-register/send-email-otp`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "user@example.com"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "statusCode": 200,
    "data": null,
    "message": "Verification code sent to your email address."
  }
  ```

### 2. Pre-Register Verify Email OTP
- **Method:** `POST`
- **Route:** `/api/auth/pre-register/verify-email-otp`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "otp": "123456"
  }
  ```

### 3. Pre-Register Send Phone OTP
- **Method:** `POST`
- **Route:** `/api/auth/pre-register/send-phone-otp`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "phone": "9876543210",
    "countryCode": "+91"
  }
  ```

### 4. Pre-Register Verify Phone OTP
- **Method:** `POST`
- **Route:** `/api/auth/pre-register/verify-phone-otp`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "phone": "9876543210",
    "countryCode": "+91",
    "otp": "123456"
  }
  ```

### 5. Register User
- **Method:** `POST`
- **Route:** `/api/auth/register`
- **Auth:** Public (Rate Limited)
- **Headers:** `Content-Type: multipart/form-data`
- **Form Fields:** `firstName`, `lastName`, `email`, `password`, `phone`, `gender`, `dateOfBirth`, `country`, `state`, `city`, `termsAccepted`, `file` (Optional)
- **Response (201 Created):**
  ```json
  {
    "statusCode": 201,
    "data": {
      "_id": "6691a...",
      "email": "user@example.com",
      "firstName": "Jane",
      "lastName": "Doe"
    },
    "message": "User registered successfully."
  }
  ```

### 6. Login
- **Method:** `POST`
- **Route:** `/api/auth/login`
- **Auth:** Public (Rate Limited)
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "Password123!"
  }
  ```
- **Response (200 OK):** Sets `accessToken` and `refreshToken` HttpOnly cookies.

### 7. Refresh Token
- **Method:** `POST`
- **Route:** `/api/auth/refresh-token`
- **Auth:** Refresh Cookie Required
- **Response (200 OK):** Rotates `accessToken` cookie.

### 8. Logout
- **Method:** `POST`
- **Route:** `/api/auth/logout`
- **Auth:** Required
- **Response (200 OK):** Clears `accessToken` and `refreshToken` cookies.

### 9. Request Password Reset
- **Method:** `POST`
- **Route:** `/api/auth/forgot-password`
- **Auth:** Public (Rate Limited)
- **Request Body:** `{ "email": "user@example.com" }`
- **Response (200 OK):** Generic response that does not confirm whether the email is registered. A reset link is sent for an eligible account.

### 10. Reset Password
- **Method:** `POST`
- **Route:** `/api/auth/reset-password`
- **Auth:** Public; requires a valid, unused 15-minute reset token from the email link (temporary-password login uses its HttpOnly cookie).
- **Request Body:** `{ "token": "<reset-token>", "password": "<new-password>", "confirmPassword": "<new-password>" }`
- **Response (200 OK):** Updates the password using the existing bcrypt model hook and invalidates refresh-token sessions.

---

## User Profile Endpoints (`/api/users`)

### 1. Get Profile
- **Method:** `GET`
- **Route:** `/api/users/profile`
- **Auth:** Required (`isAuthenticate`)

### 2. Update Profile
- **Method:** `PUT`
- **Route:** `/api/users/profile`
- **Auth:** Required (`isAuthenticate`)
- **Headers:** `Content-Type: multipart/form-data`
- **Form Fields:** `firstName`, `lastName`, `gender`, `dateOfBirth`, `preferredContactTime`, `country`, `state`, `city`, `newsletterSubscribed`, `profilePicture` (Optional File)

### 3. Delete Profile Picture
- **Method:** `DELETE`
- **Route:** `/api/users/profile-picture`
- **Auth:** Required (`isAuthenticate`)

### 4. Delete Account (DPDP Compliant)
- **Method:** `DELETE`
- **Route:** `/api/users/delete-account`
- **Auth:** Required (`isAuthenticate`, Non-Admin)
- **Response (200 OK):** Anonymizes active PII, creates `ArchivedUser` 90-day archive snapshot, clears cookies.

### 5. Export Personal Data
- **Method:** `GET`
- **Route:** `/api/users/export-data`
- **Auth:** Required (`isAuthenticate`)
- **Response (200 OK):** JSON export of user profile and audit logs.

---

## Operational Task Endpoints (`/api/tasks`)

### 1. Get Tasks
- **Method:** `GET`
- **Route:** `/api/tasks`
- **Auth:** Required (`isAuthenticate`, `isFullyActive`)
- **Query Params:** `page`, `limit`, `search`, `status`, `priority`

### 2. Create Task
- **Method:** `POST`
- **Route:** `/api/tasks`
- **Auth:** Required (`isAuthenticate`, `isFullyActive`)
- **Headers:** `Content-Type: multipart/form-data`
- **Form Fields:** `title`, `description`, `priority`, `status`, `dueDate`, `dueTime`, `projectId`, `userId`, `file` (Optional)

### 3. Update Task
- **Method:** `PUT`
- **Route:** `/api/tasks/:id`
- **Auth:** Required (`isAuthenticate`, `isFullyActive`)

### 4. Delete Task
- **Method:** `DELETE`
- **Route:** `/api/tasks/:id`
- **Auth:** Required (`isAuthenticate`, `isFullyActive`)

---

## Employee & Audit Trail Endpoints (`/api/employees`)

### 1. Invite Employee
- **Method:** `POST`
- **Route:** `/api/employees/invite`
- **Auth:** Required (`Admin`)

### 2. Update Employee Status
- **Method:** `PUT`
- **Route:** `/api/employees/:id/status`
- **Auth:** Required (`Admin`)
- **Request Body:**
  ```json
  {
    "status": "temporary_blocked",
    "reason": "Security violation investigation"
  }
  ```

### 3. Fetch Audit Logs
- **Method:** `GET`
- **Route:** `/api/employees/dashboard/audit-logs`
- **Auth:** Required (`Admin`)
- **Query Params:** `page`, `limit`, `search`, `action`

### 4. AI Audit Monitor
- **Method:** `GET`
- **Route:** `/api/employees/dashboard/audit-monitor`
- **Auth:** Required (`Admin`, fully active)
- **Query Params:** `windowHours` (optional integer from 1 to 96; default 24)
- **Rate Limit:** 5 requests per minute per administrator
- **Cache:** 5-minute process-local cache per administrator and window
- **Response:** Risk level, summary, recommended actions, masked event flags, AI availability, optional failure reason, and cache status

---

## System Health & Utility Endpoints

### 1. Health Check
- **Method:** `GET`
- **Route:** `/health`
- **Auth:** Public

### 2. CSRF Token Initialization
- **Method:** `GET`
- **Route:** `/api/csrf-token`
- **Auth:** Public
- **Response (200 OK):** Sets `csrfToken` cookie and returns `{ csrfToken }`.
