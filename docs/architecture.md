# System Architecture & Technical Flow

## Overview

The Enterprise User Management Portal (EUMP) uses a decoupled client-server architecture built on top of Next.js 16 (App Router) and Node.js Express TypeScript. The application enforces a strict separation of concerns between presentation logic, HTTP routing, business services, security middlewares, and data persistence models.

---

## High-Level Component Diagram

```
+-----------------------------------------------------------------------+
|                            CLIENT LAYER                               |
|                                                                       |
|   Next.js 16 (React 19) App Router Pages                              |
|   ├── Dashboard Page (/dashboard)                                     |
|   ├── Authentication Pages (/login, /register, /forgot-password)    |
|   ├── Zustand Auth Store (User Context)                               |
|   ├── TanStack Query v5 (Data Fetching & Cache)                       |
|   └── Axios Instance (Auto CSRF & Cookie Refresh Interceptors)        |
+-----------------------------------------------------------------------+
                                   │
                    HTTPS Requests / Cookies / WS
                                   │
                                   ▼
+-----------------------------------------------------------------------+
|                          SERVER MIDDLEWARE                            |
|                                                                       |
|   Express 4 Server Entry (server.ts / app.ts)                         |
|   ├── Helmet Security Headers                                         |
|   ├── CORS Origin Verification                                        |
|   ├── CookieParser (Extracts Access & Refresh JWTs)                   |
|   ├── Express Mongo Sanitize (Strips $ and .)                        |
|   ├── Custom XSS Sanitizer (Recursive Tag Stripping)                  |
|   ├── Dual-Token CSRF Protection Middleware                           |
|   └── Zod Schema Payload Validator                                    |
+-----------------------------------------------------------------------+
                                   │
                                   ▼
+-----------------------------------------------------------------------+
|                            SERVICE LAYER                              |
|                                                                       |
|   Express Controllers & Business Services                             |
|   ├── Auth Controller (Login, Register, OTP, Token Rotation)          |
|   ├── User Controller (Profile, Avatars, Account Deletion)            |
|   ├── Task & Project Controllers (CRUD, Assignment)                   |
|   ├── Employee Controller (Admin Staff Management)                    |
|   ├── Audit Service (Difference-based Action Logging)                 |
|   ├── Cloudinary Service (RAM Buffer Streaming)                       |
|   └── Email / SMS Services (Nodemailer SMTP & Twilio API)             |
+-----------------------------------------------------------------------+
                                   │
                                   ▼
+-----------------------------------------------------------------------+
|                          PERSISTENCE LAYER                            |
|                                                                       |
|   MongoDB Database (Mongoose Schemas & TTL Indexes)                   |
|   ├── User Collection (Active Accounts, Partial Unique Index)         |
|   ├── ArchivedUser Collection (90-Day DPDP Encrypted Archive)          |
|   ├── Task Collection (Operational Tasks & Attachments)              |
|   ├── Project Collection (Teams & Assignees)                          |
|   ├── AuditLog Collection (Security Audit Trail Records)             |
|   ├── PendingVerification Collection (OTP Codes)                      |
|   └── PendingRegistration Collection (Registration Progress)          |
+-----------------------------------------------------------------------+
```

---

## Client-Server Request Lifecycle

```
[ Client Browser ]
        │
        │ 1. HTTP POST Request (credentials: true)
        │    Header: X-CSRF-Token: <token>
        │    Cookie: accessToken=<jwt>, csrfToken=<token>
        ▼
[ Express Application Pipeline ]
        │
        ├──► 1. Helmet: Applays CSP & Security Headers
        ├──► 2. CORS Guard: Verifies Origin against ENV.FRONTEND_URL
        ├──► 3. CookieParser: Populates req.cookies
        ├──► 4. MongoSanitize: Strips NoSQL operators ($ and .)
        ├──► 5. XSS Sanitizer: Recursively strips <script> & HTML tags
        ├──► 6. CSRF Guard: Compares req.cookies.csrfToken vs X-CSRF-Token header
        ├──► 7. Auth Middleware: Decodes accessToken JWT & attaches req.user
        ├──► 8. Zod Validator: Validates req.body against Zod schema
        │
        ▼
[ Controller Execution ]
        │
        ├──► Executes Business Logic
        ├──► Queries MongoDB via Mongoose Models
        ├──► Invokes Audit Service (logAction)
        │
        ▼
[ Response Payload ]
        │
        └──► Returns Standardized ApiResponse (status, data, message)
```

---

## Layer Isolation Principles

1. **Routes Layer (`/routes`):** Defines HTTP routes, Swagger annotations, and applies route-specific middleware chains (`isAuthenticate`, `handleProfilePictureUpload`, `xssSanitizer`, `validate`).
2. **Controller Layer (`/controllers`):** Parses HTTP requests, extracts parameters, delegates to services, and formats standard `ApiResponse` objects.
3. **Service Layer (`/services`):** Encapsulates core business logic (e.g. Cloudinary buffer streaming, email OTP dispatch, audit log generation).
4. **Model Layer (`/models`):** Defines Mongoose schemas, data types, validation constraints, hooks, and indexes.

---

## Real-Time Synchronization Architecture

EUMP integrates **Socket.io** server listeners in `server.ts` to maintain live synchronization between client browser tabs:

```
[ Admin Action: Create Task ] ──► [ Backend Controller ]
                                          │
                                          ├── Saves Task to MongoDB
                                          │
                                          └── Socket.io Server Emits:
                                              'taskCreated' Event
                                                      │
                                                      ▼
                                       [ Active Employee Browsers ]
                                       React Query Cache Invalidated
```

---

## Module Cross-References

- 🔌 [API Specification](./api.md)
- 🔑 [Authentication Architecture](./authentication.md)
- 🗄️ [Database Schemas](./database.md)
- 🛡️ [Security Controls](./security.md)
