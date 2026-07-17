# PROJECT MEMORY

## Project Overview
- **Description:** Enterprise User Management Portal (EUMP) is a secure, full-stack admin and employee portal designed to handle registration wizards, task CRUD operations, profile picture uploads, and audit logging.
- **Tech Stack:**
  - **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4, Zustand, Axios, React Query, React Hook Form, Lucide React, Framer Motion.
  - **Backend:** Node.js + Express, TypeScript, Mongoose + MongoDB, Multer (memory storage), Socket.io, Winston Logger, Nodemailer, Cloudinary.

## Completed Work Log (reverse chronological)

### 2026-07-17 — Project Docs Initialization
- Created `/project-docs/` containing `DESIGN.md`, `MEMORY.md`, `RULES.md`, and `STRUCTURE.md` as the unified source of truth.
- Checked other validation rules and verified email unique index configuration.

### 2026-07-17 — Validation Recovery
- Restored original schema-level validation function `isFieldRequired` in `user.model.ts` to enforce profile details constraints on admins/registered employees.
- Files modified: [user.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/user.model.ts).

### 2026-07-17 — Single Workspace Conversion
- Converted application from multi-tenant to a single unified workspace.
- Removed `tenantId` field from database models, controllers, and services.
- Refactored task allocation, dashboard stats, project listings, and audit feeds to run workspace-wide instead of partition-scoped.
- Files modified:
  - **Models:** [user.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/user.model.ts), [project.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/project.model.ts), [task.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/task.model.ts), [auditLog.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/auditLog.model.ts), [archivedUser.model.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/models/archivedUser.model.ts)
  - **Middlewares:** [auth.middleware.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/middlewares/auth.middleware.ts)
  - **Services:** [auth.service.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/services/auth.service.ts), [employee.service.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/services/employee.service.ts), [project.service.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/services/project.service.ts), [audit.service.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/services/audit.service.ts)
  - **Controllers:** [employee.controller.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/controllers/employee.controller.ts), [project.controller.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/controllers/project.controller.ts), [task.controller.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/controllers/task.controller.ts), [user.controller.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/controllers/user.controller.ts)

### 2026-07-17 (Earlier) — Core EUMP Setup
- Built authentication flow (login, register, reset-password, logout) with HTTP-only cookies.
- Implemented email/phone OTP verification wizards, dashboard grid views, profile pictures, and soft-deletion/archival.

## Key Decisions & Why
- **Zustand for client state:** Lightweight, flexible, and simple to set up compared to Redux, which provides a better DX for auth and layout states.
- **Cookie-based token storage:** Access/Refresh JWTs are placed inside httpOnly, secure, sameSite cookies to protect them from XSS token theft.
- **Recursive Custom XSS sanitizer:** Traverses nested body payloads to clean out script elements before routing handlers execute.
- **Conversion to Single Workspace:** Removed `tenantId` partitioning to support a simpler, single-organization administration portal.

## Known Issues / Pending
- None. The app compiles cleanly (`npm run build`) and database seeding runs perfectly.

## Current Status
- **Current Stage:** Codebase simplified to single workspace model. All systems (auth, users, tasks, projects, audit logs) compile and are ready for validation.
- **Next Task:** Wait for user instructions.
