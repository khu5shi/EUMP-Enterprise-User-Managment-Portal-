# Enterprise User Management Portal (EUMP)

[![Node.js](https://img.shields.io/badge/Node.js-v20.x-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-v4.19.x-blue.svg)](https://expressjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-v16.2.x-black.svg)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-v19.2.x-61dafb.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-v5.4.x-3178c6.svg)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-v8.x-47A248.svg)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A full-stack, enterprise-grade user management and operational task portal built with Next.js 16 (App Router), React 19, Express TypeScript, and MongoDB. The system enforces strict role-based access controls (`admin` vs `employee`), HttpOnly cookie JWT session rotation, dual-token CSRF protection, recursive XSS payload sanitization, real-time Socket.io synchronization, and DPDP Act 2023 compliant data erasure workflows.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [High-Level Architecture](#high-level-architecture)
- [Folder Structure](#folder-structure)
- [User Roles & Permissions](#user-roles--permissions)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Running the Application](#running-the-application)
- [Screenshots & UI Workflow](#screenshots--ui-workflow)
- [Documentation Index](#documentation-index)
- [License](#license)

---

## Overview

The Enterprise User Management Portal (EUMP) provides an end-to-end administration platform for managing employee records, tracking project assignments, executing task workflows, and maintaining an immutable audit log of administrative actions.

Designed with defense-in-depth principles, EUMP ensures zero local token persistence (all JWTs reside in HttpOnly cookies), memory-only file buffering for Cloudinary image uploads, and automated statutory data archiving meeting India's Digital Personal Data Protection (DPDP) Act 2023 guidelines.

---

## Key Features

- **Multi-Step Registration & OTP Verification:** Pre-registration validation for email and phone numbers using 6-digit OTP codes prior to account creation.
- **Secure Session Management:** Dual-token rotation using HttpOnly, Secure, SameSite access (`15m`) and refresh (`7d`) cookies with background rotation.
- **Defense-in-Depth Security:** Dual-cookie/header CSRF protection (`X-CSRF-Token`), recursive XSS tag stripping on JSON and multipart forms, and NoSQL injection mitigation via `express-mongo-sanitize`.
- **DPDP Act 2023 Data Privacy Compliance:** Section 12(3) Right to Erasure PII anonymization (`Deleted User`) alongside Section 8(7) statutory 90-day TTL encrypted snapshot archives (`ArchivedUser`).
- **Unified Profile Management:** Single-click atomic form updates for text details and Cloudinary avatar uploads with client-side instant preview (`URL.createObjectURL`).
- **Real-Time Task Synchronization:** WebSocket connection upgrades (`Socket.io`) propagating live task status updates across active client dashboards.
- **Security Audit Trail Logging:** Difference-based tracking logging only modified fields (`Updated: First Name, Profile Picture`) with human-readable event detail formatting.
- **Internationalization (i18n):** Multi-language interface supporting English and Hindi via `react-i18next`.

---

## Technology Stack

### Frontend Architecture
| Technology | Version | Purpose |
|---|---|---|
| **Next.js** | `16.2.10` | App Router React Framework |
| **React** | `19.2.4` | Component Library |
| **Tailwind CSS** | `^4.0.0` | Utility-First Styling System |
| **Zustand** | `^4.5.2` | Global Client Authentication State |
| **TanStack Query** | `^5.35.1` | Server State Hydration & Caching |
| **Axios** | `^1.6.8` | HTTP Client with CSRF & Token Interceptors |
| **Socket.io Client**| `^4.7.5` | Real-time WebSocket Synchronization |
| **react-i18next** | `^14.1.0` | Internationalization (EN / HI) |

### Backend Architecture
| Technology | Version | Purpose |
|---|---|---|
| **Node.js / Express**| `^4.19.2` | RESTful API Engine (TypeScript `^5.4.5`) |
| **MongoDB / Mongoose**| `^8.3.1` | NoSQL Document Database & Schemas |
| **JSON Web Tokens** | `^9.0.2` | Cryptographic Session Tokens |
| **Zod** | `^3.23.8` | Request Payload Schema Validation |
| **Multer** | `^1.4.5-lts.1` | Memory Storage File Upload Middleware |
| **Cloudinary** | `^1.41.0` | Cloud Avatar & Attachment Storage |
| **Nodemailer / Twilio**| `^6.9.13` | Email & SMS OTP Transmitters |
| **Swagger UI** | `^5.0.1` | Interactive OpenAPI 3.0 Documentation (`/api-docs`) |

---

## High-Level Architecture

```
[ Next.js 16 Client App ]
       │
       ├── HttpOnly Cookies (Access & Refresh JWTs)
       ├── Custom Header: X-CSRF-Token
       │
       ▼
[ Express TS Backend Server ]
       │
       ├── 1. Helmet (Security Headers)
       ├── 2. CORS (Origin Whitelist)
       ├── 3. Mongo Sanitize (NoSQLi Protection)
       ├── 4. XSS Sanitizer (Recursive Tag Stripping)
       ├── 5. CSRF Protection Middleware
       ├── 6. Zod Schema Validation
       │
       ├──► Controllers & Services
       │      ├── Mongoose Models (MongoDB Atlas)
       │      ├── Cloudinary SDK (RAM Upload Stream)
       │      ├── Nodemailer / Twilio (OTP Dispatch)
       │      └── Socket.io Server (Real-Time Events)
```

---

## Folder Structure

```
Project/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment, DB, Swagger OpenAPI setup
│   │   ├── constants/       # Status codes and system messages
│   │   ├── controllers/     # Auth, User, Task, Employee, Project controllers
│   │   ├── middlewares/     # Auth, CSRF, XSS, RateLimiter, Upload, Validate
│   │   ├── models/          # Mongoose schemas (User, Task, AuditLog, ArchivedUser)
│   │   ├── routes/          # Express API route modules
│   │   ├── services/        # Audit, Cloudinary, Email, SMS services
│   │   ├── validations/     # Zod validation schemas
│   │   ├── app.ts           # Express application configuration
│   │   └── server.ts        # Server entry point & Socket.io initialization
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js 16 App Router pages
│   │   ├── components/      # Shared UI, layout, chart components
│   │   ├── lib/             # Axios instance, i18n, toast, Zod schemas
│   │   └── store/           # Zustand authentication store
│   └── package.json
│
└── docs/                    # Complete Architecture & System Documentation
    ├── architecture.md      # System Architecture & Flow Diagrams
    ├── api.md               # RESTful API Endpoint Specifications
    ├── authentication.md   # JWT Session Lifecycle & OTP Verification
    ├── database.md          # Database Schemas & Indexing Specifications
    ├── security.md          # Security Controls & Vulnerability Mitigation
    ├── validation.md        # Zod Input Validation Rules
    ├── workflow.md          # DPDP 2023 Compliance & WCAG 2.1 AA Standards
    ├── deployment.md        # Environment Setup & Production Guidelines
    ├── testing.md           # QA Smoke Test Specifications
    └── screenshots/         # UI Walkthrough Catalog & Images
```

---

## User Roles & Permissions

| Feature / Action | Admin | Employee |
|---|:---:|:---:|
| Login & Profile Management | ✅ | ✅ |
| Change Email / Phone via OTP | ✅ | ✅ |
| Delete Own Account (DPDP Erasure) | ❌ (Protected) | ✅ |
| View System Dashboard & Analytics | ✅ | ✅ (Personal Scope) |
| Invite New Employee | ✅ | ❌ |
| Change Employee Status (Block / Unblock) | ✅ | ❌ |
| Create & Assign Operational Tasks | ✅ | ✅ (Assigned Tasks Only) |
| Create Projects & Assign Teams | ✅ | ❌ |
| View Security Audit Trail Logs | ✅ | ❌ |

---

## Installation & Setup

### Prerequisites
- **Node.js:** `v20.x` or higher
- **npm:** `v10.x` or higher
- **MongoDB:** Local instance or MongoDB Atlas Connection String
- **Cloudinary Account:** For avatar image processing

### 1. Repository Setup
```bash
git clone https://github.com/khu5shi/testing.git
cd Project
```

### 2. Backend Installation
```bash
cd backend
npm install
```

### 3. Frontend Installation
```bash
cd ../frontend
npm install
```

---

## Environment Variables

Create `.env` files in both `backend` and `frontend` directories based on the specifications below:

### Backend (`backend/.env`)
```env
PORT=5001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/eump_db
JWT_ACCESS_SECRET=your_jwt_access_secret_key_here
JWT_REFRESH_SECRET=your_jwt_refresh_secret_key_here
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_email_app_password
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
AUDIT_WORKING_HOURS_START=09:00
AUDIT_WORKING_HOURS_END=17:00
AUDIT_WORKING_HOURS_TIME_ZONE=UTC
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:5001/api
```

---

## Running the Application

### 1. Seed Initial Database Data (Optional)
To populate initial task and employee logs:
```bash
cd backend
npm run seed
```

### 2. Start Backend Dev Server
```bash
cd backend
npm run dev
```
*Backend runs on `http://localhost:5001` with Swagger API docs at `http://localhost:5001/api-docs`.*

### 3. Start Frontend Dev Server
```bash
cd frontend
npm run dev
```
*Frontend runs on `http://localhost:3000`.*

---

## Screenshots & UI Workflow

| Executive Dashboard (English Mode) | Executive Dashboard (Hindi i18n Mode) |
|:---:|:---:|
| ![Dashboard English](./docs/screenshots/dashboard_top.png) | ![Dashboard Hindi](./docs/screenshots/dashboard_hindi.png) |

| Staff Registry Directory | Task Log Registry Directory |
|:---:|:---:|
| ![Staff Registry](./docs/screenshots/staff_registry.png) | ![Task Registry](./docs/screenshots/task_registry.png) |

| Project Portfolio Management | Employee Analytics Dashboard |
|:---:|:---:|
| ![Project Portfolio](./docs/screenshots/project_portfolio.png) | ![Employee Analytics](./docs/screenshots/employee_analytics.png) |

| User Registration (Clickable Terms Link) | DPDP Erasure Deletion Modal |
|:---:|:---:|
| ![Registration Screen](./docs/screenshots/register_page.png) | ![Delete Employee Modal](./docs/screenshots/delete_employee_modal.png) |

Refer to [`docs/screenshots/README.md`](./docs/screenshots/README.md) for full visual walkthrough details.

---

## Documentation Index

For detailed deep dives into the implementation architecture, refer to the documentation suite:

- 🏗️ [System Architecture](./docs/architecture.md)
- 🔌 [API Specification](./docs/api.md)
- 🔑 [Authentication & Session Lifecycle](./docs/authentication.md)
- 🗄️ [Database Schemas & Indexing](./docs/database.md)
- 🛡️ [Security Controls & Mitigations](./docs/security.md)
- 📝 [Zod Validation Rules](./docs/validation.md)
- ⚖️ [DPDP 2023 & WCAG Compliance](./docs/workflow.md)
- 🚀 [Deployment & Production Guide](./docs/deployment.md)
- 🧪 [QA & Testing Specification](./docs/testing.md)

---

## License

Distributed under the MIT License. See `LICENSE` for details.
