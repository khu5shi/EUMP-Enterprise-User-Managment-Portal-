# Enterprise User Management Portal (EUMP)
### *A production-grade, secure, full-stack identity management and operational task logs portal.*

---

[![Next.js](https://img.shields.io/badge/next.js-v15.0.0-blue.svg)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/express-v4.19.2-green.svg)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/mongodb-v8.4.1-emerald.svg)](https://www.mongodb.com/)
[![Cloudinary](https://img.shields.io/badge/cloudinary-v2.2.0-blueviolet.svg)](https://cloudinary.com/)
[![License](https://img.shields.io/badge/license-MIT-yellow.svg)](#license)
[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)](#)

---

## 1. Project Overview

The **Enterprise User Management Portal (EUMP)** is a production-grade identity management dashboard and operational task logger. The application implements strict security safeguards including HTTP-only cookie JWT tokens, rate-limiting, custom HTML-tag-stripping XSS filters, and fail-fast file upload validators before transmitting files to Cloudinary.

The portal enforces a strict registration and passcode verification cycle: **REGISTER → OTP VERIFICATION → DASHBOARD (Auto-Login)**. Unverified credentials are automatically blocked from accessing core workspace resources.

---

## 2. Feature List

* **Secure Registry Sign-Up:** Multi-input registration form supporting past-date constraints, 12h AM/PM contact time blocks, searchable country code dials with flags, cascading location selectors (Country -> State -> City), and file dropzones with preview.
* **OTP Email Verifications:** 6-digit OTP delivery (via Gmail SMTP or logged to console during development) with auto-advancing verification boxes, clipboard pasting, and 5-minute countdown locks.
* **Lockout Mechanics:** Deletes verification code records after 5 incorrect attempts, forcing a new request.
* **Credential Login:** Sign-in checks that block unverified users and route them directly to OTP confirmation gates.
* **Security Controls (XSS & NoSQL):** Custom recursive middleware filters HTML tags from inputs and Helmet headers protect communication.
* **Secure Cookie Authentication:** Stores access and refresh JWT signatures in httpOnly cookies, rotating them silently.
* **Operational Dashboard:**
  * **Enterprise Data Grid:** Sortable, paginated, and filterable dummy log entries.
  * **Task Logs Sync:** Remotely fetches and registers user task files to Cloudinary with 5MB dropzone size filters.
  * **Shimmer Skeletons:** Premium shimmer state transitions and empty states.
* **Profile settings manager:** Supports updating registration details and swapping profile pictures on Cloudinary.

---

## 3. Tech Stack

| Component | Technology | Version | Description |
|---|---|---|---|
| **Frontend** | Next.js | `15` | Core application framework (App Router). |
| | React | `19` | UI library. |
| | Zustand | `5` | Local state hydration. |
| | TanStack Query | `5` | Remote server synchronization and query caching. |
| | Tailwind CSS | `3` | Visual styling. |
| | Framer Motion | `11` | Transition animations. |
| | Lucide Icons | | SVG icon elements. |
| | Sonner | | Toast alerts notifications. |
| **Backend** | Node.js | | Platform runtime. |
| | Express.js | `4` | API Routing. |
| | Mongoose | `8` | MongoDB ODM driver. |
| | Multer | `1` | Stream file parser. |
| | Nodemailer | `6` | SMTP mail transmitter. |
| | Cloudinary | `2` | Remote image and file assets storage. |

---

## 4. Folder Structure

```
project-root/
├── frontend/
├── backend/
├── docs/
│   ├── architecture.md
│   ├── database.md
│   ├── sequence.md
│   └── postman-collection.json
├── README.md
├── .gitignore
└── LICENSE
```

---

## 5. Local Setup & Installation

### Prerequisite Checklist
* Install Node.js (v18+)
* Run MongoDB locally or get a MongoDB Atlas connection string.
* Configure Cloudinary cloud keys.

### 5.1 Backend Setup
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
4. Compile and launch the API server in development mode:
   ```bash
   npm run dev
   ```

### 5.2 Frontend Setup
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
4. Compile and start the client console locally:
   ```bash
   npm run dev
   ```
5. Open your browser and navigate to `http://localhost:3000`.

---

## 6. Environment Variables Reference

### Backend `.env`

| Key Name | Description | Example / Default |
|---|---|---|
| `PORT` | API server port. | `5000` or `5001` |
| `NODE_ENV` | Mode block flags. | `development` |
| `MONGO_URI` | Connection URI. | `mongodb://localhost:27017/eump` |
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

## 7. Architecture Overview
EUMP implements a completely decoupled client-server architecture. Custom route validation checks are executed synchronously, database documents handle states locally, and binary assets stream to Cloudinary directly from request memory buffers.

For comprehensive sequence flows and relational ER models, see the Markdown guides:
* [Architecture Diagram & Design](file:///docs/architecture.md)
* [Database Schema Relationships](file:///docs/database.md)
* [OTP & Passcode Transaction Sequences](file:///docs/sequence.md)

---

## 8. Security Measures Implemented

* **Secure HttpOnly Tokens:** Access (`15m`), Refresh (`7d`), and temporary Reset (`15m`) tokens reside strictly in HttpOnly cookies.
* **Fail-Fast Size Guards:** Files are validated in Multer *before* hitting Cloudinary. Max profile sizes are 2MB, tasks are 5MB.
* **Recursive XSS Cleaner:** Parses all inputs to strip HTML script tag blocks.
* **Incorrect OTP lockout:** Deletes OTP documents after 5 failed checks.

---

## 9. API Documentation & Validation Rules
Full endpoint maps and configurations are available in the [Postman Collection](file:///docs/postman-collection.json).

### Validation Constraints Summary
* **Names:** Alphabets only, single spacing, minimum 2 characters.
* **Phone:** Exactly 10 digits, numeric only, cannot start with 0.
* **Email:** RFC-compliant formats, no numeric-only domains, TLD must be characters.
* **Password:** Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character, no spaces.
* **DOB:** Past dates only (future dates disabled).
* **Contact time:** 12-hour AM/PM format (e.g. `09:30 AM`).

---

## 10. Future Improvements
* Multi-factor verification (SMS integrations).
* Role-based permissions checks (Admin vs Employee).
* Workspace file categorization filters.

---

## 11. License
Distributed under the MIT License. See `LICENSE` for more information.
