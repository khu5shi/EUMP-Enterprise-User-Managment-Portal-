# MASTER PROMPT — Enterprise User Management Portal
### (Give this entire document as-is to Antigravity / Claude / Cursor / Windsurf)

---

## 0. ROLE & RULES FOR THE AI

You are acting as a **Senior Full-Stack Software Architect** building a **production-grade, enterprise-level** web application. This is a college/mentor evaluation project, so it will be reviewed screen-by-screen for professionalism, security, and completeness.

**Hard rules — do not break these:**
1. Do NOT invent features that are not listed below. Do NOT skip any feature that IS listed below.
2. Do NOT hardcode any user-facing message, string, status code, or route anywhere in the code. Everything must come from centralized constants/config files.
3. Do NOT store any file (images, uploads) on local disk at any point, even temporarily on the server beyond in-memory buffering. All uploads go directly to Cloudinary.
4. Do NOT store JWT tokens in localStorage/sessionStorage. Tokens must be stored in **httpOnly, secure, sameSite cookies** only.
5. If any requirement below is ambiguous, ask a clarifying question before writing code — do not assume.
6. Build in this strict order: **Backend (APIs + validation + security) → Frontend (UI + integration) → README + Documentation.**
7. Every single validation rule, edge case, and message below must be implemented exactly as written — no simplification.

---

## 1. PROJECT OVERVIEW

**Project Name:** Enterprise User Management Portal (EUMP)

A full-stack, enterprise-grade authentication and dashboard system with registration, OTP email verification, login, forgot password, a data dashboard, and profile management.

### Tech Stack

**Frontend**
- Next.js 15 (App Router) + TypeScript
- Tailwind CSS
- React Hook Form + Zod (validation)
- Axios (with interceptors)
- TanStack Query (server state)
- Zustand (client state)
- React Dropzone (file upload UI)
- Framer Motion (animations)
- Lucide Icons
- Sonner (toast notifications)
- Shadcn/UI (component primitives)

**Backend**
- Node.js + Express + TypeScript
- MongoDB + Mongoose
- JWT (Access Token + Refresh Token)
- bcrypt (password hashing)
- Nodemailer (Gmail SMTP for OTP emails)
- Cloudinary (all file/image storage — no local storage anywhere)
- Multer (memory storage only, buffer → Cloudinary directly)
- Helmet, CORS, express-rate-limit, compression, morgan
- Zod / express-validator for request validation
- cookie-parser
- dotenv

---

## 2. FOLDER STRUCTURE

### Root
```
project-root/
├── frontend/
├── backend/
├── docs/
│   ├── architecture-diagram.png
│   ├── database-diagram.png
│   ├── sequence-diagrams/
│   └── postman-collection.json
├── screenshots/
├── README.md
├── .gitignore
└── LICENSE
```

### Backend (`/backend`)
```
backend/
├── src/
│   ├── config/          → db.ts, cloudinary.ts, env.ts, mailer.ts
│   ├── constants/        → messages.ts, routes.ts, statusCodes.ts, roles.ts
│   ├── controllers/      → auth.controller.ts, user.controller.ts, task.controller.ts
│   ├── models/           → user.model.ts, otp.model.ts, task.model.ts
│   ├── routes/           → auth.routes.ts, user.routes.ts, task.routes.ts
│   ├── middlewares/      → auth.middleware.ts, error.middleware.ts, rateLimiter.middleware.ts, upload.middleware.ts, validate.middleware.ts
│   ├── services/         → auth.service.ts, otp.service.ts, cloudinary.service.ts, mail.service.ts
│   ├── validations/      → auth.validation.ts, user.validation.ts (Zod schemas)
│   ├── utils/            → apiResponse.ts, apiError.ts, asyncHandler.ts, logger.ts, generateTokens.ts
│   ├── types/             → express.d.ts, user.types.ts
│   ├── app.ts
│   └── server.ts
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

### Frontend (`/frontend`)
```
frontend/
├── src/
│   ├── app/
│   │   ├── (auth)/register/page.tsx
│   │   ├── (auth)/verify-otp/page.tsx
│   │   ├── (auth)/login/page.tsx
│   │   ├── (auth)/forgot-password/page.tsx
│   │   ├── (dashboard)/dashboard/page.tsx
│   │   ├── (dashboard)/profile/page.tsx
│   │   ├── unauthorized/page.tsx
│   │   ├── not-found.tsx
│   │   ├── error.tsx
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/            → shadcn primitives
│   │   ├── forms/         → RegisterForm, LoginForm, OtpForm, ForgotPasswordForm, AddTaskModal
│   │   ├── layout/        → Navbar, Sidebar, Footer
│   │   ├── dashboard/     → DataGrid, StatsCard, EmptyState, Skeletons
│   │   └── shared/        → PasswordInput, PhoneInput, ImageUpload, ConfirmModal
│   ├── hooks/              → useAuth, useDebounce, useCountdown
│   ├── lib/                → axios.ts, zodSchemas.ts, utils.ts
│   ├── store/               → authStore.ts (zustand)
│   ├── constants/           → messages.ts, routes.ts
│   └── types/
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

---

## 3. FEATURE FLOW (must follow exactly)

```
REGISTER → OTP VERIFICATION → DASHBOARD   (never navigate to Login after register)
LOGIN     → DASHBOARD
FORGOT PASSWORD → OTP → RESET PASSWORD → LOGIN
```

---

## 4. FEATURE-BY-FEATURE SPECIFICATION

### 4.1 REGISTRATION PAGE

**Fields required (use a genuinely wide variety of input types):**
- First Name, Last Name (text)
- Email (text)
- Phone Number with **country code selector showing flags** (dropdown/searchable)
- Gender (radio buttons — single select only)
- Date of Birth (date picker — **only past dates selectable, future dates disabled/greyed out**)
- Preferred Contact Time (time picker — **12-hour format with AM/PM, Indian Standard Time context**)
- Country / State / City (cascading dropdowns)
- Password + Confirm Password
- Profile Picture (image upload with preview)
- Terms & Conditions (checkbox — required)
- Newsletter subscription (checkbox — optional)

**Validation rules (implement every single one):**

**Name:**
- Cannot be empty
- Minimum 2 characters
- Only alphabets and single spaces between words allowed
- Cannot start with a space, number, or symbol
- No leading/trailing/double spaces
- No pure-symbol or pure-number input

**Phone Number:**
- Exactly 10 digits
- Cannot start with 0
- Only numeric characters
- Country code selected separately via flag dropdown
- Reject if letters, spaces, or special characters are entered

**Email (cover every edge case):**
- Standard RFC-compliant format
- Reject double `@@`
- Reject missing domain, missing TLD, or malformed TLD (must be a valid TLD like `.com`, `.in`, etc.)
- Reject numeric-only domains
- Reject consecutive dots (`..`)
- Reject trailing dot before TLD
- Reject special characters not allowed by spec (`,`, `_` in domain, etc.)
- Fixed max length (e.g., 254 chars per RFC, enforce reasonable max like 100 on the input)
- On successful format validation, send OTP via SMTP to that email for verification
- If the email is already registered but **not yet verified**, do not create a duplicate — show a polite message telling the user to verify the existing account first (do not auto-resend silently; direct them to verify).

**Password:**
- Minimum 8, maximum 32 characters
- At least 1 uppercase, 1 lowercase, 1 number, 1 special character
- No spaces allowed
- Show password strength indicator
- Eye icon toggle: closed-eye icon when password is hidden, open-eye icon when password is visible (and vice-versa — this must be visually correct, not reversed)
- Confirm Password must match exactly

**Radio buttons / Checkboxes:**
- Radio buttons must allow only single selection (native radio group behavior)
- Checkboxes must allow independent multi-select where intended, but **Terms checkbox is a single required checkbox**, not a group

**Date Picker:**
- All future dates must be disabled/faded out — only past dates (valid DOB) selectable

**Time Picker:**
- 12-hour format, AM/PM toggle, based on Indian time conventions

**Profile Picture Upload:**
- Allowed formats only: JPEG, PNG, SVG
- Fixed max file size (e.g., 2MB) — reject anything larger with a clear message
- Show live preview of the selected image before upload
- Upload directly to **Cloudinary** — never write to local/server disk at any point
- Allow remove/replace before final submission

**General message rules (apply everywhere in the app, not just registration):**
- Every user-facing message must end with a period (`.`)
- Messages must be short, polite, and use "please" wherever appropriate (e.g., "Please enter a valid email address.", "Please choose a smaller image, maximum size allowed is 2MB.")
- All messages must be centralized in a `messages.ts` / `messages.constants` file — never hardcoded inline in components or controllers.

---

### 4.2 OTP VERIFICATION

- 6-digit OTP, sent via Gmail SMTP (Nodemailer) to the registered email
- OTP has an expiry (e.g., 5 minutes) shown via a live countdown timer
- "Resend OTP" option enabled only after the timer expires
- Limit number of verification attempts and resend attempts (rate-limited) to prevent abuse
- Auto-focus / auto-advance between the 6 OTP boxes; support pasting the full code at once
- On success → mark email as verified → auto-login → redirect to Dashboard (never to Login)

---

### 4.3 LOGIN PAGE

- Fields: Email, Password, "Remember Me" checkbox
- Eye toggle on password field (same behavior as registration)
- **If a user exists in the database but their email is not yet verified**, block login and redirect them into the OTP verification flow instead, with a message explaining they must verify their email first — do not let them log in unverified.
- On success: issue Access Token + Refresh Token, store both in **httpOnly, secure, sameSite cookies**, redirect to Dashboard.
- "Forgot Password" link present.

---

### 4.4 FORGOT PASSWORD

Flow: **Email entry → OTP sent & verified → Set new password → Confirm password → Success → redirect to Login**

- Reuse the same OTP service/component used in registration (do not duplicate logic)
- New password must pass the same password validation rules as registration
- On success, invalidate old sessions/tokens for that user for security

---

### 4.5 DASHBOARD

- **Navbar:** project logo on the left, global search in the center, profile menu (avatar) on the right
- **Main content:** an enterprise-grade data grid (sortable, filterable, paginated, searchable) populated with **dummy data only in this grid** — no dummy/fake data anywhere else in the app
- **"Add" button** on the dashboard opens a modal/popup form containing basic detail fields (e.g., Title, Description, Priority, Status, Date, Time) plus a **file attachment field** with:
  - A fixed max file size restriction
  - A live preview/review of the attached file before saving
- On Save: the new entry appears in a list rendered below the main grid, on the same dashboard page
- Loading states: use skeleton loaders (shimmer effect), not blank screens or plain spinners, while data is fetching
- Empty state: a proper "no data yet" illustration/message when the list/grid is empty
- Maintain a consistent, professional color palette across grid, list, and modal (soft, enterprise-appropriate palette — not clashing colors)

---

### 4.6 PROFILE

- Accessed via the Navbar profile avatar → dropdown with "View Profile" and "Logout"
- **View/Edit Profile page:** user can update their editable details (name, phone, gender, DOB, etc. — confirm with mentor whether email is editable; default assumption: email is **not** editable since it is the verified identity)
- **Profile Picture:**
  - Can be updated with a live preview of the new image before saving (Cloudinary upload, same rules as registration: JPEG/PNG/SVG, fixed max size)
  - Can be deleted — when deleted, the avatar falls back to showing the **user's initials** instead of a broken image or default placeholder
- **Logout:** triggers a confirmation modal ("Are you sure you want to log out?") before clearing cookies and redirecting to Login

---

## 5. SECURITY REQUIREMENTS (non-negotiable)

- Helmet for secure HTTP headers
- express-rate-limit on auth routes (login, register, OTP, forgot-password) to prevent brute force
- JWT Access Token (short-lived) + Refresh Token (long-lived) rotation strategy
- All tokens stored in **httpOnly + secure + sameSite** cookies — never in localStorage/sessionStorage
- Passwords hashed with bcrypt (never stored in plaintext, never returned in any API response)
- Input sanitization against NoSQL injection and XSS on every endpoint
- CORS configured to only allow the known frontend origin
- All secrets/config (DB URI, JWT secrets, SMTP credentials, Cloudinary keys) in environment variables — never hardcoded, `.env` must be in `.gitignore`
- Centralized error handler + centralized API response wrapper (consistent `{ success, message, data }` shape) across all endpoints
- Centralized logger (e.g., Winston or Morgan + custom logger) for server-side logs — no stray `console.log` in production code

---

## 6. UI/UX REQUIREMENTS

- Enterprise-level, modern, clean design — rounded corners, soft shadows, subtle depth
- Fully mobile responsive: mobile, tablet, and desktop breakpoints all tested and working
- Consistent, professional color palette across the entire app (define a soft, cohesive palette — e.g., blues/neutrals — and use it consistently, not ad-hoc colors per page)
- Smooth micro-animations/transitions (Framer Motion) on modals, page transitions, and form feedback — used tastefully, not excessively
- Proper states handled everywhere: Loading (skeleton), Empty, Error, Success
- Dedicated 404 (Not Found), Unauthorized, and Forbidden pages
- Global error boundary on the frontend to gracefully catch unexpected UI crashes

---

## 7. CODE QUALITY & ARCHITECTURE

- Strict TypeScript on both frontend and backend (no `any` unless absolutely unavoidable, and justified in a comment)
- Backend layered architecture: Route → Controller → Service → Model (business logic lives in services, not controllers)
- Centralized constants for: messages, routes, HTTP status codes, and roles — never hardcoded strings/numbers scattered across files
- Reusable custom hooks and components on the frontend — avoid duplicated logic across pages
- Proper `.env.example` files (with placeholder values, not real secrets) in both `frontend/` and `backend/`

---

## 8. DOCUMENTATION DELIVERABLES

### `.gitignore` (root, and one each in frontend/backend)
Must exclude: `node_modules`, `.env`, `.next`, `dist`, `build`, OS files (`.DS_Store`), logs, and any coverage/cache folders.

### `README.md` (root) — must include, in this order:
1. Project title + one-line tagline
2. Badges (tech stack, license, build status placeholders)
3. Project overview / introduction
4. Feature list
5. Tech stack table (frontend + backend separately)
6. Folder structure (as above)
7. Local setup / installation instructions (clone → install → env setup → run, for both frontend and backend)
8. Environment variables reference table (name + description, no real secret values)
9. Architecture overview (brief explanation + reference to `docs/architecture-diagram.png`)
10. Security measures implemented
11. API documentation summary (or link to Swagger/Postman collection in `/docs`)
12. Validation rules summary
13. Screenshots section (placeholders referencing `/screenshots` folder)
14. Future improvements
15. License

### Additional artifacts in `/docs`
- Simple architecture diagram (client → API → DB, showing Cloudinary/SMTP as external services)
- Database schema/ER diagram (User, OTP, Task/Entry collections)
- Sequence diagrams for: Registration+OTP flow, Login flow, Forgot Password flow
- Postman collection covering every API endpoint

---

## 9. CONFIRMED DECISIONS (assume these unless mentor says otherwise)

| Item | Decision |
|---|---|
| Auth strategy | JWT Access + Refresh Token, both in httpOnly cookies |
| OTP length | 6 digits |
| OTP expiry | 5 minutes, with resend-after-expiry only |
| SMTP provider | Gmail SMTP via Nodemailer |
| File storage | Cloudinary only, no local storage anywhere |
| Dashboard grid | Enterprise-grade data grid (sort/filter/search/paginate), dummy data only here |
| Profile email | Not editable (verified identity); name/phone/gender/DOB/photo are editable |
| Roles | Single "User" role for now (structure the code so an "Admin" role can be added later without refactor) |
| Scope | Full production-ready build: working APIs + polished UI + README + diagrams + Postman collection |

---

## 10. FINAL INSTRUCTION TO THE AI

Build this exactly as specified above, in the order: **Backend first (with all validation/security/services working and testable via Postman) → then Frontend (fully integrated, no mock/dummy API calls left) → then final documentation.**

Do not leave any TODO, placeholder logic, or "// implement later" comments in the final delivered code. If something in this spec is genuinely unclear or contradictory, stop and ask before proceeding, rather than guessing.
