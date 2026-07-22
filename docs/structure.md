# Project Structure

## 1. Directory Tree & Layout

```
project-root/
├── backend/
│   ├── src/
│   │   ├── config/          # Database, Cloudinary, environment, and mailer configurations
│   │   ├── constants/       # Centralized status codes, error messages, and route paths
│   │   ├── controllers/     # HTTP request handlers parsing inputs and invoking services
│   │   ├── middlewares/     # Auth checks, rate limiting, XSS/NoSQL sanitization, upload memory parser
│   │   ├── models/          # Mongoose database schemas (User, Task, Project, OTP, AuditLog, etc.)
│   │   ├── routes/          # Express route declarations (auth, user, task, project, employee)
│   │   ├── scripts/         # Database seeding and migration utilities
│   │   ├── services/        # Core business logic (auth, OTP, mail, Cloudinary)
│   │   ├── types/           # TypeScript type definitions and ambient module declarations
│   │   ├── utils/           # Shared helpers (API error classes, loggers, token generators)
│   │   ├── validations/     # Zod request validation schemas
│   │   ├── app.ts           # Express application middleware assembly
│   │   └── server.ts        # HTTP server listener and Socket.io bootstrap
│   ├── .env.example         # Template environment variable definitions
│   └── package.json         # Backend dependencies and execution scripts
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js App Router pages ((auth), (dashboard), blocked, unauthorized)
│   │   ├── components/      # React UI components (forms, layout, dashboard grid, shared primitives)
│   │   ├── constants/       # Client-side route and message constants
│   │   ├── lib/             # Axios interceptor instance, Zod schemas, helper utilities
│   │   └── store/           # Zustand client state stores (authStore)
│   ├── .env.local           # Local client environment configurations
│   └── package.json         # Frontend dependencies and Next.js scripts
└── docs/                    # Project documentation suite
```

## 2. Tech Stack & Architectural Choices

### Backend
* **Node.js & Express.js (TypeScript):** Type-safe RESTful API routing, middleware pipeline, and rapid asynchronous execution.
* **MongoDB & Mongoose ODM:** Document-oriented database suitable for flexible user profiles, dynamic task attributes, and audit logs.
* **Socket.io:** WebSockets for real-time task sync and notification events across active enterprise sessions.
* **Cloudinary:** Remote cloud binary asset storage to avoid saving files on server disk.
* **Swagger UI:** Interactive OpenAPI 3.0 API testing interface mounted at `/api-docs`.
* **Nodemailer & Twilio:** Email SMTP delivery for 6-digit OTP verification codes and optional SMS gateway capability.
* **Zod & Express Sanitization:** Strict schema validation with recursive XSS and NoSQL injection protection.

### Frontend
* **Next.js 16 (App Router) & React 19:** Server and client component architecture with route grouping and layouts.
* **Tailwind CSS v4 & Framer Motion:** Modern utility-first styling and micro-animations.
* **Zustand & TanStack Query v5:** Lightweight client state management paired with server state caching and hydration.
* **React Hook Form & Zod:** Declarative form management with schema validation.
* **React i18next:** Multi-language internationalization support for enterprise users.

## 3. Naming Conventions
* **Files & Directories:** `camelCase` for utilities/models (`user.model.ts`), `kebab-case` for routes/pages (`verify-otp/page.tsx`), `PascalCase` for React components (`RegisterForm.tsx`).
* **Variables & Functions:** `camelCase` for function names and variable instances (`generateTokens`).
* **Constants & Environment Variables:** `UPPER_SNAKE_CASE` for environment keys and static config constants (`JWT_ACCESS_SECRET`).
* **Types & Interfaces:** `PascalCase` with explicit descriptor suffixes (`IUser`, `AuthResponse`).

## 4. Module Dependencies & Execution Flow
1. **Request Entry:** Client sends HTTP requests via Axios interceptor (with `withCredentials: true`).
2. **Middleware Layer:** Backend executes CORS, Helmet, Rate Limiter, Mongo Sanitize, XSS Sanitizer, and CSRF protection in sequence.
3. **Route & Validation:** Route passes request through Zod validation schemas.
4. **Controller Layer:** Controller extracts validated payload and delegates execution to Service layer.
5. **Service & Model Layer:** Service executes core business logic, interacts with Mongoose models, and calls external services (Cloudinary / SMTP).
6. **Response / Error Handling:** Standardized API response or global error middleware returns formatted JSON response.
