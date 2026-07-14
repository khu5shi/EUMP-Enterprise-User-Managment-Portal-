# Implementation Plan - Enterprise User Management Portal (EUMP)

An enterprise-grade, secure, and production-ready full-stack authentication, profile, and task management system built with Next.js 15, Node.js + Express, TypeScript, MongoDB, Cloudinary, and Nodemailer.

---

## User Review Required

> [!IMPORTANT]
> **Key Architecture Decisions (Updated):**
> 1. **Authentication Storage:** Access and Refresh JWT tokens will be stored in `httpOnly`, `secure`, `sameSite: 'lax'` cookies. LocalStorage/SessionStorage will not store tokens.
> 2. **File Storage & Validation (Fail-Fast):** No file will be saved on server disk. Multer memory storage will check the file size and MIME types at the middleware layer *before* any Cloudinary stream upload occurs.
>    * **Profile Pictures:** Max **2MB** (allowed formats: JPEG, PNG, SVG).
>    * **Task Attachments:** Max **5MB** (allowed formats: JPEG, PNG, PDF, DOCX, etc. We will support general document and image formats).
> 3. **Reset-Password Token Security:** The temporary reset token generated upon successful OTP verification will be stored strictly in an `httpOnly`, `secure`, `sameSite: 'lax'` cookie (e.g., `resetToken`). It will *never* be exposed in the response body.
> 4. **Registration Duplicate Handling:** If an email is submitted that already exists in the database but is **unverified**, the registration endpoint will block duplicate creation. It will respond with a polite message requesting the user to verify their existing account (rather than silently auto-resending or creating duplicates).
> 5. **OTP Attempt-Lockout Logic:** In the `OTP` collection, if a user enters an incorrect OTP 5 times, that OTP document is immediately invalidated/deleted, forcing them to request a fresh OTP.
> 6. **Strict Server-side validation:**
>    * The `User` model requires `termsAccepted: { type: Boolean, required: true }`.
>    * Backend validation via Zod mimics all registration checks: name constraints, exactly 10-digit phone number, valid TLDs, no double `@@`, no numeric domains, password complexity, and terms validation.
> 7. **Middlewares & Security Filters:** In addition to `helmet`, `cors`, `compression`, `cookie-parser`, and `express-mongo-sanitize`, we will implement:
>    * **XSS Sanitization Middleware:** A custom middleware that recursively traverses `req.body`, `req.query`, and `req.params` to sanitize string values by stripping HTML/XML tags and scripts, protecting against XSS attacks.
>    * **morgan**: Express HTTP request logger integrated with a custom Winston-based logger.

---

## Resolved Decisions

* **OTP purpose-based reuse prevention:** Approved. The OTP model includes `purpose` (`register` | `forgot_password`) to prevent cross-context token reuse.
* **Country-State-City Cascading Data:** Approved. The standard, production-grade `country-state-city` npm package will be utilized.

---

## Proposed Changes

### 1. Database Schema Design (MongoDB + Mongoose)

We will define three models under `backend/src/models/`:

#### [NEW] [user.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/user.model.ts)
* Fields:
  * `firstName` (String, required, validate alpha)
  * `lastName` (String, required, validate alpha)
  * `email` (String, required, unique, lowercase, index)
  * `phone` (String, required, exactly 10 digits)
  * `countryCode` (String, required, flag selection context)
  * `gender` (String, required, enum: ['male', 'female', 'other'])
  * `dateOfBirth` (Date, required, past-dates only)
  * `preferredContactTime` (String, required, 12-hour AM/PM format)
  * `country` (String, required)
  * `state` (String, required)
  * `city` (String, required)
  * `password` (String, required, excluded from JSON queries by default)
  * `profilePicture` (String, default: '')
  * `profilePicturePublicId` (String, default: '')
  * `isVerified` (Boolean, default: false)
  * `termsAccepted` (Boolean, required: true)
  * `newsletterSubscribed` (Boolean, default: false)
  * `refreshToken` (String, default: null)

#### [NEW] [otp.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/otp.model.ts)
* Fields:
  * `email` (String, required, index)
  * `otp` (String, required)
  * `purpose` (String, required, enum: ['register', 'forgot_password'])
  * `createdAt` (Date, required, default: Date.now, expires: 300) // 5 minutes TTL
  * `attempts` (Number, default: 0)

#### [NEW] [task.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/task.model.ts)
* Fields:
  * `userId` (ObjectId, ref: 'User', required, index)
  * `title` (String, required)
  * `description` (String, required)
  * `priority` (String, required, enum: ['low', 'medium', 'high'])
  * `status` (String, required, enum: ['pending', 'in_progress', 'completed'])
  * `dueDate` (Date, required)
  * `dueTime` (String, required)
  * `attachmentUrl` (String, default: '')
  * `attachmentPublicId` (String, default: '')

---

### 2. Backend Security & Middleware Architecture

We will implement the following middlewares under `backend/src/middlewares/`:
* `helmet`: Secure HTTP headers.
* `cors`: Whitelisting the frontend origin with credentials enabled.
* `compression`: Response compression.
* `morgan`: Express HTTP request logger integrated with a custom logger.
* `express-rate-limit`: Prevent brute-force. Max 5 register/login/OTP requests per 15 minutes.
* `cookie-parser`: To extract cookies.
* `express-mongo-sanitize`: Sanitizing user inputs against MongoDB operator injection.
* `xss.middleware.ts`: Custom middleware for sanitizing script/HTML tags from all string fields in `body`, `query`, and `params`.
* `upload.middleware.ts`: Multer-based memory storage middleware that performs **fail-fast check on file size and mime types (JPEG, PNG, SVG for profile pictures [max 2MB]; standard document and image formats for tasks [max 5MB])** before any Cloudinary stream upload occurs.
* Custom Route Guards: `auth.middleware.ts` to verify JWT access tokens from cookies and inject `req.user`.

---

### 3. Backend Endpoints Map

#### Authentication `/api/auth`
* `POST /register`: Registers user, performs complete validation. If email exists and is verified, rejects duplicate. If email exists and is **unverified**, rejects with a polite message instructing the user to verify their existing account. If new, hashes password, saves user as unverified, generates and sends 6-digit OTP to user's email.
* `POST /verify-otp`: Validates registration OTP. If incorrect OTP is entered 5 times, deletes/invalidates the OTP record. On success, marks user `isVerified=true`, issues JWT Access + Refresh tokens in httpOnly cookies.
* `POST /resend-otp`: Generates a new OTP and resets attempts counter. Rate-limited.
* `POST /login`: Validates password. If user is unverified, blocks login and returns special status/response prompting OTP verification. Sets httpOnly cookies on success.
* `POST /forgot-password`: Generates & sends password-reset OTP.
* `POST /verify-reset-otp`: Validates reset-password OTP (5 attempt limit applies). On success, stores a temporary secure `resetToken` in an `httpOnly`, `secure`, `sameSite: 'lax'` cookie.
* `POST /reset-password`: Reads the `resetToken` cookie, validates it, updates password, invalidates current refresh token to force logout from all sessions, and clears the `resetToken` cookie.
* `POST /logout`: Clears cookies and deletes refresh token from DB.
* `POST /refresh-token`: JWT refresh rotation. Validates cookies, rotates access and refresh tokens.

#### User Profile `/api/users`
* `GET /profile`: Fetch logged in user profile.
* `PUT /profile`: Updates profile data (name, phone, gender, DOB, etc. Email cannot be edited).
* `PUT /profile-picture`: Checks file size/type in Multer (max 2MB), stream uploads to Cloudinary, deletes old image.
* `DELETE /profile-picture`: Deletes from Cloudinary, resets user's avatar string to empty (reverts to initials).

#### Tasks `/api/tasks`
* `GET /`: Get tasks for the logged-in user.
* `POST /`: Add task. Validates payload, handles fail-fast Multer attachment validation (max 5MB), stream uploads to Cloudinary, and saves to DB.
* `DELETE /:id`: Deletes task and its Cloudinary attachment.

---

### 4. Frontend Application (Next.js 15 App Router)

* `/register`: Flag-dropdown country code selector, past-dates date picker, AM/PM 12h Indian Standard time picker, cascading dropdowns, drag-and-drop profile picture upload (max 2MB check), password-strength meter. Enforces terms checkbox.
* `/verify-otp`: 6-digit OTP input with auto-advance and automatic pasting. Includes a 5-minute countdown timer.
* `/login`: Credentials form. If unverified response is received, automatically navigates to `/verify-otp`.
* `/forgot-password`: Multi-step wizard (Enter Email -> Enter OTP -> Reset Password).
* `/dashboard`: Enterprise Layout with data grid (dummy logs), task management list, and Add Task Modal (with drag-and-drop file attachment [max 5MB check] and live preview).
* `/profile`: View and update user info, profile photo upload/deletion, and confirmation-guarded Logout.
* `/unauthorized`, `/not-found`, `/error`

---

### 5. Verification Plan

#### Automated & Integration Testing
* Standard API testing or a Postman collection covering all flows.
* Verification checks:
  * Duplicate unverified registration block response checks.
  * Incorrect OTP input counts and lockout verification.
  * Secure Cookie-only reset-password token checks.
  * Multer fail-fast type and size limit checks (2MB for profile pics, 5MB for task attachments).
  * Custom XSS sanitization payload check (verify script tag stripping).

#### Manual Testing Scenario Checklist
1. Verify register rejects email if existing and unverified with correct message.
2. Verify invalid OTP attempts delete the OTP entry and block verification.
3. Verify password reset token is strictly in HTTP-only cookies and not in JSON response.
4. Verify server-side validation blocks invalid names, domains, or missing terms.
5. Verify uploads larger than 2MB/5MB or invalid types fail immediately without hitting Cloudinary.
