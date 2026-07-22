# Enterprise User Management Portal (EUMP)
### *A production-grade, secure, full-stack identity management and operational task logs portal.*

---

[![Next.js](https://img.shields.io/badge/next.js-v16.2.10-blue.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/typescript-v5.4.5-blue.svg)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/express-v4.19.2-green.svg)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/mongodb-v8.4.1-emerald.svg)](https://www.mongodb.com/)
[![Cloudinary](https://img.shields.io/badge/cloudinary-v2.2.0-blueviolet.svg)](https://cloudinary.com/)
[![License](https://img.shields.io/badge/license-MIT-yellow.svg)](#license)
[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)](#)

---

## 1. Project Overview

The **Enterprise User Management Portal (EUMP)** is a production-grade identity management dashboard and operational task logger. The application implements strict security safeguards including HTTP-only cookie JWT tokens, rate-limiting, custom HTML-tag-stripping XSS filters, NoSQL injection prevention, and fail-fast file upload validators before transmitting files to Cloudinary.

The portal enforces a strict registration and passcode verification cycle: **REGISTER → OTP VERIFICATION → DASHBOARD (Auto-Login)**. Unverified credentials are automatically blocked from accessing core workspace resources.

---

## 2. Feature List

* **Secure Registry Sign-Up:** Multi-input registration form supporting past-date constraints, 12h AM/PM contact time blocks, searchable country code dials with flags, cascading location selectors (Country -> State -> City), and file dropzones with preview.
* **OTP Email Verifications:** 6-digit OTP delivery via Gmail SMTP (Nodemailer) with auto-advancing verification boxes, clipboard pasting, and 5-minute countdown locks.
* **Lockout Mechanics:** Deletes verification code records after 5 incorrect attempts, forcing a new request.
* **Credential Login:** Sign-in checks that block unverified users and route them directly to OTP confirmation gates.
* **Security Controls (XSS & NoSQL):** Custom recursive middleware filters HTML tags from inputs, Mongo sanitization prevents injection attacks, and Helmet headers protect communication.
* **Secure Cookie Authentication:** Stores access (15m) and refresh (7d) JWT signatures strictly in httpOnly cookies, rotating them silently.
* **Operational Task & Project Management:**
  * **Enterprise Data Grid:** Sortable, paginated, and filterable log entries for tasks and projects.
  * **Task Logs Sync:** Remotely fetches and registers user task files to Cloudinary with 5MB dropzone size filters.
  * **Real-time WebSockets:** Socket.io synchronization for operational updates across active clients.
  * **Database Seeding:** Included CLI script (`npm run seed`) to quickly populate mock tasks, projects, and users.
* **Profile Settings Manager:** Supports updating registration details and updating or deleting profile pictures on Cloudinary with an initials fallback avatar.
* **Multi-Language Support:** Integrated `react-i18next` for internationalization readiness across enterprise regions.

---

## 3. Tech Stack

| Component | Technology | Version | Description |
|---|---|---|---|
| **Frontend** | Next.js | `16.2.10` | Core application framework (App Router). |
| | React | `19.2.4` | UI library. |
| | TypeScript | `5.0` | Strict type checking. |
| | Tailwind CSS | `4` | Utility-first visual styling. |
| | Zustand | `5.0.14` | Client state management. |
| | TanStack Query | `5.101.2` | Remote server synchronization and query caching. |
| | Framer Motion | `12.42.2` | Transition micro-animations. |
| | Socket.io Client | `4.8.3` | Real-time WebSocket connection. |
| | React i18next | `17.0.9` | Multi-language internationalization. |
| | React Hook Form & Zod | `7` / `4` | Form handling and client schema validation. |
| | Axios | `1.18.1` | HTTP client with credentials interceptors. |
| | Lucide Icons / Sonner | | Icons and toast notifications. |
| **Backend** | Node.js & TypeScript | `5.4.5` | Platform runtime and type safety (`ts-node`, `nodemon`). |
| | Express.js | `4.19.2` | API Routing framework. |
| | Mongoose | `8.4.1` | MongoDB ODM driver. |
| | Socket.io | `4.8.3` | Server WebSocket event dispatcher. |
| | Twilio | `6.0.2` | SMS OTP delivery integration capability. |
| | Zod | `3.23.8` | API request validation schemas. |
| | Multer | `1.4.5` | Stream file memory parser (no server disk storage). |
| | Nodemailer | `6.9.13` | Gmail SMTP mail transmitter. |
| | Cloudinary | `2.2.0` | Remote image and file assets storage. |

---

## 4. Documentation Suite

The complete project technical documentation suite is available inside the [`/docs`](docs/) directory:

* 📄 **[PRD](docs/prd.md):** Product requirements, core user stories, scope non-goals, and success metrics.
* 🏗️ **[Project Structure](docs/structure.md):** Repository tree, tech stack rationale, naming conventions, and module dependency layout.
* 📐 **[System Design](docs/design.md):** Data schemas (User, Task, Project, OTP, AuditLog), API endpoints, architectural decisions, and flow sequence diagrams.
* 🛡️ **[Coding Rules & Guardrails](docs/rules.md):** Development standards, strict AI agent forbidden patterns, and PR review checklist.
* 🚩 **[Project Roadmap & Phases](docs/phases.md):** Phase breakdown (Phase 0 to 4) mapped directly to current code implementation states.
* 🧠 **[Running Project Memory](docs/memory.md):** Living log of project state, dated key decision history, and open questions/assumptions log.

---

## 5. Folder Structure

```
project-root/
├── backend/
│   ├── src/
│   │   ├── config/          # DB, Cloudinary, Mailer, and ENV configs
│   │   ├── constants/       # Status codes, messages, and routes constants
│   │   ├── controllers/     # Route controllers
│   │   ├── middlewares/     # Auth, security, sanitizers, and upload memory parsers
│   │   ├── models/          # User, Task, Project, OTP, AuditLog, Counter Mongoose schemas
│   │   ├── routes/          # Express route endpoints (auth, users, tasks, projects, employees)
│   │   ├── scripts/         # DB Seed script (ts-node src/scripts/seed.ts)
│   │   ├── services/        # Service layer business logic
│   │   ├── types/           # TS definitions
│   │   ├── utils/           # Helper utilities and logger
│   │   └── validations/     # Zod request validation schemas
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js App Router routes ((auth), (dashboard), blocked, unauthorized)
│   │   ├── components/      # UI components (forms, layout, dashboard grid, shared)
│   │   ├── constants/       # Frontend constants
│   │   ├── lib/             # Axios instance, Zod schemas, helper functions
│   │   └── store/           # Zustand client auth store
│   ├── .env.local
│   └── package.json
├── docs/                    # Project documentation suite
│   ├── prd.md
│   ├── structure.md
│   ├── design.md
│   ├── rules.md
│   ├── phases.md
│   └── memory.md
├── README.md
├── .gitignore
└── LICENSE
```

---

## 6. Local Setup & Installation

### Prerequisite Checklist
* Install Node.js (v18+)
* Run MongoDB locally or obtain a MongoDB Atlas connection string.
* Configure Cloudinary cloud keys.

### 6.1 Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   * Copy the template `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   * Set your `MONGO_URI`, JWT secret strings, and Cloudinary keys inside `.env`.
4. (Optional) Seed the database with mock tasks and projects:
   ```bash
   npm run seed
   ```
5. Compile and launch the API server in development mode:
   ```bash
   npm run dev
   ```

### 6.2 Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   * Copy the template `.env.example` to `.env.local`:
     ```bash
     cp .env.example .env.local
     ```
   * Ensure `NEXT_PUBLIC_API_URL` points to your active Express backend port (default: `http://localhost:5001/api`).
4. Start the development client locally:
   ```bash
   npm run dev
   ```
5. Open your browser and navigate to `http://localhost:3000`.

---

## 7. Environment Variables Reference

### Backend `.env`

| Key Name | Description | Example / Default |
|---|---|---|
| `PORT` | API server port. | `5000` or `5001` |
| `NODE_ENV` | Environment mode. | `development` |
| `MONGO_URI` | MongoDB Connection string. | `mongodb://localhost:27017/eump` |
| `JWT_ACCESS_SECRET` | Secret key for access token signing. | *long random string* |
| `JWT_REFRESH_SECRET`| Secret key for refresh token signing. | *long random string* |
| `JWT_RESET_SECRET` | Secret key for temporary reset token signing. | *long random string* |
| `FRONTEND_URL` | Trusted client origin. | `http://localhost:3000` |
| `SMTP_USER` | Gmail address for OTPs (Optional). | *your-email@gmail.com* |
| `SMTP_PASS` | Gmail app password (Optional). | *your-app-password* |
| `CLOUDINARY_CLOUD_NAME`| Cloudinary cloud identifier. | *your-cloud-name* |
| `CLOUDINARY_API_KEY`| Cloudinary access key. | *your-api-key* |
| `CLOUDINARY_API_SECRET`| Cloudinary credentials secret. | *your-api-secret* |

### Frontend `.env.local`

| Key Name | Description | Default |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Express target endpoint base. | `http://localhost:5001/api` |

---

## 8. Security Measures Implemented

* **Secure HttpOnly Tokens:** Access (`15m`), Refresh (`7d`), and temporary Reset (`15m`) tokens reside strictly in HttpOnly cookies.
* **Fail-Fast Size Guards:** Files are validated in Multer memory buffers *before* hitting Cloudinary. Max profile sizes are 2MB, tasks are 5MB.
* **Recursive XSS Cleaner:** Parses all inputs to strip HTML script tag blocks.
* **NoSQL Injection Guard:** `express-mongo-sanitize` strips reserved operators from request payloads.
* **Incorrect OTP Lockout:** Deletes OTP documents after 5 failed checks.

---

## 9. Validation Constraints Summary

* **Names:** Alphabets only, single spacing, minimum 2 characters.
* **Phone:** Exactly 10 digits, numeric only, cannot start with 0.
* **Email:** RFC-compliant formats, no numeric-only domains, valid TLD required.
* **Password:** Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character, no spaces.
* **DOB:** Past dates only (future dates disabled).
* **Contact time:** 12-hour AM/PM format (e.g. `09:30 AM`).

---

## 10. License

Distributed under the MIT License. See `LICENSE` for more information.
