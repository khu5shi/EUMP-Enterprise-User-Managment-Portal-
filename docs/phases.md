# Project Roadmap & Phases

> **Current Phase Status:** **Phase 3 — Enterprise Features, Real-Time Sync & Localization [IN PROGRESS]**

---

## Phase 0: Foundation & Database Schemas
- **Goal:** Setup project repository, build system, TypeScript configuration, and core database models.
- **Scope:** Root repository structure, backend Express TS scaffold, frontend Next.js App Router scaffold, Mongoose models (`User`, `PendingRegistration`, `PendingVerification`, `OTP`, `Task`, `Project`, `AuditLog`, `ArchivedUser`, `Counter`).
- **Completion Criteria:**
  - Backend compiles with `tsc` without errors.
  - Mongoose models defined with schemas and TypeScript interfaces.
  - DB connection utility connected to MongoDB.
- **Status:** **[COMPLETED]**

---

## Phase 1: Security Engine & OTP Auth Flow
- **Goal:** Implement multi-step onboarding registration, OTP verification via email, cookie JWT sessions, and security middleware.
- **Scope:** Registration form validation, 6-digit OTP generation, Nodemailer email transmitter, httpOnly cookie JWT issue/rotation, bcrypt password hashing, XSS/NoSQL sanitizers, express-rate-limit.
- **Completion Criteria:**
  - User registration triggers OTP email delivery.
  - 5 incorrect OTP attempts lock out verification code.
  - Unverified login attempts are blocked and redirected to OTP gate.
  - JWT tokens sent exclusively via httpOnly cookies.
- **Status:** **[COMPLETED]**

---

## Phase 2: Core Task & Project Management
- **Goal:** Implement task and project CRUD APIs, enterprise data grid layout, Cloudinary file uploads, and seeding utility.
- **Scope:** Task and Project Mongoose models, backend routes/controllers/services, frontend enterprise data grid component, modal task creation form with file upload, seed script (`npm run seed`).
- **Completion Criteria:**
  - Backend seed script executes via `npm run seed`.
  - Task creation uploads attachments directly to Cloudinary without local disk storage.
  - Dashboard renders paginated, sortable task logs with skeleton loading states.
- **Status:** **[COMPLETED]**

---

## Phase 3: Enterprise Features, Real-Time Sync & Localization
- **Goal:** Integrate real-time WebSocket sync via Socket.io, multi-language internationalization (`react-i18next`), and profile updates.
- **Scope:** Socket.io server listener and client hooks, `react-i18next` translation configuration, editable profile form, Cloudinary profile photo update and deletion with initials fallback.
- **Completion Criteria:**
  - Real-time task/project update events broadcast to active web clients via WebSockets.
  - Interface strings localized using i18n translation keys.
  - User photo deletion falls back gracefully to user initials.
- **Status:** **[IN PROGRESS]**

---

## Phase 4: Production Hardening, Audit Reporting & SMS MFA
- **Goal:** Implement audit log viewing UI, optional SMS MFA via Twilio, and production distribution optimizations.
- **Scope:** Audit log dashboard UI, Twilio SMS fallback for OTP, automated test coverage, production bundle minification, and deployment guides.
- **Completion Criteria:**
  - Audit log grid displays operational security events.
  - Twilio SMS OTP option selectable during registration.
  - Zero high-severity lint or build errors in production bundle.
- **Status:** **[PLANNED]**
