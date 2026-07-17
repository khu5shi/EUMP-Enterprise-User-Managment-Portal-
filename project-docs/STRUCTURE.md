# PROJECT STRUCTURE

## Folder Tree
```
project-root/
├── backend/                        → Express backend project
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/                 → Config & environment setups
│       │   ├── cloudinary.ts
│       │   ├── db.ts
│       │   ├── env.ts
│       │   ├── mailer.ts
│       │   └── socket.ts
│       ├── constants/              → App standard constants
│       │   ├── messages.ts
│       │   ├── roles.ts
│       │   ├── routes.ts
│       │   └── statusCodes.ts
│       ├── controllers/            → Route logic (receives request, calls services)
│       │   ├── auth.controller.ts
│       │   ├── contactChange.controller.ts
│       │   ├── employee.controller.ts
│       │   ├── project.controller.ts
│       │   ├── task.controller.ts
│       │   └── user.controller.ts
│       ├── middlewares/            → Express endpoint filters
│       │   ├── auth.middleware.ts
│       │   ├── csrf.middleware.ts
│       │   ├── error.middleware.ts
│       │   ├── rateLimiter.middleware.ts
│       │   ├── upload.middleware.ts
│       │   ├── validate.middleware.ts
│       │   └── xss.middleware.ts
│       ├── models/                 → Database Mongoose models
│       │   ├── archivedUser.model.ts
│       │   ├── auditLog.model.ts
│       │   ├── counter.model.ts
│       │   ├── otp.model.ts
│       │   ├── pendingRegistration.model.ts
│       │   ├── pendingVerification.model.ts
│       │   ├── project.model.ts
│       │   ├── task.model.ts
│       │   └── user.model.ts
│       ├── routes/                 → Router middleware mappings
│       │   ├── auth.routes.ts
│       │   ├── employee.routes.ts
│       │   ├── project.routes.ts
│       │   ├── task.routes.ts
│       │   └── user.routes.ts
│       ├── scripts/                → Seed and setup scripts
│       │   └── seed.ts
│       ├── services/               → Backend core services
│       │   ├── audit.service.ts
│       │   ├── auth.service.ts
│       │   ├── cloudinary.service.ts
│       │   ├── employee.service.ts
│       │   ├── mail.service.ts
│       │   ├── otp.service.ts
│       │   └── project.service.ts
│       ├── types/                  → Declarations extensions
│       │   └── express.d.ts
│       ├── utils/                  → Backend logging and handlers wrappers
│       │   ├── apiError.ts
│       │   ├── apiResponse.ts
│       │   ├── asyncHandler.ts
│       │   ├── generateTokens.ts
│       │   └── logger.ts
│       └── validations/            → Zod input assertions
│           ├── auth.validation.ts
│           ├── task.validation.ts
│           └── user.validation.ts
├── frontend/                       → Next.js 16 frontend project
│   ├── package.json
│   ├── next.config.ts
│   └── src/
│       ├── app/                    → App Router folders and routes
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── error.tsx
│       │   ├── not-found.tsx
│       │   ├── globals.css
│       │   ├── (auth)/             → Auth wizards and forms
│       │   │   ├── forgot-password/page.tsx
│       │   │   ├── login/page.tsx
│       │   │   ├── register/page.tsx
│       │   │   ├── verify-otp/page.tsx
│       │   │   └── verify-phone/page.tsx
│       │   ├── (dashboard)/        → App panel
│       │   │   ├── layout.tsx
│       │   │   └── dashboard/page.tsx
│       │   ├── blocked/
│       │   │   └── page.tsx
│       │   └── unauthorized/
│       │       └── page.tsx
│       ├── components/             → Interface layout and widgets
│       │   ├── layout/             → Sidebar, Navbar
│       │   │   ├── Navbar.tsx
│       │   │   └── Sidebar.tsx
│       │   └── shared/             → Reusable form inputs and dialogs
│       │       ├── ConfirmModal.tsx
│       │       ├── DashboardCharts.tsx
│       │       ├── ImageUpload.tsx
│       │       ├── PasswordInput.tsx
│       │       ├── PhoneInput.tsx
│       │       ├── ProfileModal.tsx
│       │       ├── Providers.tsx
│       │       ├── SearchableSelect.tsx
│       │       └── VerifiableField.tsx
│       ├── constants/              → Visual texts and routing keys
│       │   ├── messages.ts
│       │   └── routes.ts
│       ├── lib/                    → Shared libs and localizations helpers
│       │   ├── axios.ts
│       │   ├── i18n.ts
│       │   ├── toast.ts
│       │   └── zodSchemas.ts
│       └── store/                  → Zustand state containers
│           └── authStore.ts
├── project-docs/                   → Memory files
│   ├── CONVERSATION_HISTORY.md
│   ├── DESIGN.md
│   ├── MEMORY.md
│   ├── RULES.md
│   └── STRUCTURE.md
├── README.md
└── LICENSE
```

## System Architecture

The EUMP application operates on a modern, decoupled client-server architecture:

### 1. Authentication & Session Strategy
- **Token Rotation:** Implements a double-token JWT rotation strategy. The client is issued a short-lived Access Token and a long-lived Refresh Token.
- **Security Guardrails:** All tokens are stored in `httpOnly`, `secure`, `sameSite: 'lax'` cookies to prevent client-side JavaScript access (XSS mitigation).
- **Automatic Interception:** The client-side Axios instance ([axios.ts](file:///c:/Users/Admin/Desktop/Project/frontend/src/lib/axios.ts)) intercepts response errors. If a 401 (Unauthorized) status is received, it triggers a silent POST to `/auth/refresh-token` to execute a rotation before repeating the failed request.

### 2. Multi-Tiered Validation Flow
- **Layer 1 (Frontend):** Form-level validation using React Hook Form and Zod schemas ([zodSchemas.ts](file:///c:/Users/Admin/Desktop/Project/frontend/src/lib/zodSchemas.ts)).
- **Layer 2 (Backend Routes):** Route validation middlewares (`validate.middleware.ts`) using backend Zod validation schemas ([auth.validation.ts](file:///c:/Users/Admin/Desktop/Project/backend/src/validations/auth.validation.ts)).
- **Layer 3 (Database Schemas):** Mongoose schema-level constraints (uniqueness indexes, size/length boundaries, custom validators like `isFieldRequired`).

### 3. Real-Time Communication
- **Websockets:** Integrated via Socket.io on both client and server to manage instant notifications.
- **Use Cases:** Used to push instant logout requests (`force-logout` events) when an employee is blocked or deleted, and to send unblock notices without requiring page refreshes.

### 4. Audit Trail Logger
- **Centralized Logs:** A Winston-based logging system records server actions.
- **Action Tracing:** Centralized `logAction` service writes security events (employee creation, block updates, deletes) to the `AuditLog` collection, providing a clear audit trail.

### 5. Compliance & Archival (DPDP)
- **Data Export:** Supports the compliance requirement for data download (`Download My Data`) by packaging the user's profile, assigned tasks, and projects in a JSON format.
- **Soft Deletions:** Deleting an account executes a soft delete (marking `isDeleted: true`). The data is archived in the `ArchivedUser` collection, set with a 90-day Time-To-Live (TTL) expiration index.

## File Purpose Index
| File/Folder Path | Purpose |
|---|---|
| `backend/src/models/user.model.ts` | Definition of the Mongoose User schema and model. |
| `backend/src/models/task.model.ts` | Definition of the Mongoose Task schema and model. |
| `backend/src/models/project.model.ts` | Definition of the Mongoose Project schema and model. |
| `backend/src/services/auth.service.ts` | Logic handler for registration, logins, OTP creation, and validations. |
| `backend/src/services/employee.service.ts` | Logic handler for inviting, listing, updating status, and checking dashboard stats. |
| `backend/src/validations/auth.validation.ts` | Zod schemas enforcing requirements on inputs for all auth routes. |
| `frontend/src/lib/zodSchemas.ts` | Shared client-side Zod validation schemas. |
| `frontend/src/store/authStore.ts` | Zustand store for managing login sessions and user data. |
| `frontend/src/components/shared/` | Folder containing core reusable visual elements (modals, inputs, dropdowns). |

## Recent Structural Changes (log)
- **2026-07-17** — Created `/project-docs/` containing initial `DESIGN.md`, `MEMORY.md`, `RULES.md`, and `STRUCTURE.md` documents.
