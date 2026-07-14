# EUMP Architecture Documentation

The **Enterprise User Management Portal (EUMP)** is structured as a full-stack, enterprise-grade, decoupled application utilizing Next.js 15 for the client console and Node.js + Express + TypeScript for the security API server.

---

## 1. System Integration Diagram

```
                        ┌────────────────────────────────────┐
                        │          Next.js Client            │
                        └─────────────────┬──────────────────┘
                                          │  HTTPS API Requests (with httpOnly Cookies)
                                          ▼
                        ┌────────────────────────────────────┐
                        │        Express API Server          │
                        └───┬─────────────┬─────────────┬────┘
                            │             │             │
              Mongoose queries│             │ SMTP mails  │ upload stream
                            ▼             ▼             ▼
                 ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
                 │   MongoDB   │   │ Gmail SMTP  │   │ Cloudinary  │
                 │   Database  │   │   Service   │   │   Storage   │
                 └─────────────┘   └─────────────┘   └─────────────┘
```

---

## 2. Decoupled Tech Stack

### Frontend Client
* **Framework:** Next.js 15 (App Router with layout route constraints)
* **Styling & Layout:** Tailwind CSS
* **Forms & Schema Checking:** React Hook Form + Zod resolvers
* **State Managers:** Zustand (global local session stores) & TanStack Query (caching and remote DB syncing)
* **Animations & Micro-interactions:** Framer Motion
* **UI Elements:** Sonner toast alerts

### Backend API Server
* **Language/Platform:** Node.js + TypeScript + Express.js
* **Database Driver:** Mongoose (MongoDB ODM)
* **Security headers:** Helmet & CORS
* **Token Signatures:** jsonwebtoken (Access + Refresh JWT Token rotations)
* **Password Hashing:** bcrypt (10 rounds salt)
* **File Upload Filters:** Multer (memory buffer storage only)
* **Mail Dispatcher:** Nodemailer (SMTP transporter configuration)
* **Request throttling:** express-rate-limit

---

## 3. Security Strategy Highlights

1. **Token Storage (No LocalStorage):**
   * Access and Refresh tokens are stored strictly in `httpOnly`, `secure`, `sameSite: 'lax'` cookies. This fully mitigates XSS-based script token extraction.
2. **Fail-Fast Upload Sanitization:**
   * Multer validates sizes (max 2MB for profile, 5MB for task logs) and MIME types at the middleware layer. If validation fails, it throws a custom error, preventing invalid execution from hitting Cloudinary.
3. **NoSQL Injection and XSS Filters:**
   * Input sanitization is executed on all string requests. A custom recursive middleware traverses request payloads to strip script tags and standard HTML elements to protect against input vectors.
4. **Brute Force Throttling:**
   * Key endpoints (login, register, reset, OTP verification) are rate-limited to 5 attempts per 15 minutes per IP address.
