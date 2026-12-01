# Security Controls & Vulnerability Mitigation

## Overview

EUMP implements a defense-in-depth security model targeting the OWASP Top 10 web vulnerabilities. Security controls are enforced across HTTP headers, CORS policies, authentication cookies, input sanitization, rate limiting, and RAM-only upload pipelines.

---

## Implemented Security Controls

### 1. Cross-Site Scripting (XSS) Mitigation
- **Middleware Placement:** `xssSanitizer` in [`xss.middleware.ts`](file:///c:/Users/Admin/Desktop/Project/backend/src/middlewares/xss.middleware.ts) recursively cleans strings, arrays, and objects using the `xss` library.
- **Multipart Form Defense:** Mounted after Multer upload middleware on `/register`, `/profile`, `/profile-picture`, and `/tasks` routes, ensuring text fields parsed from `multipart/form-data` are sanitized before reaching controllers.
- **React Escaping:** React 19 JSX auto-escapes client-side rendered values.

### 2. Cross-Site Request Forgery (CSRF) Mitigation
- **Dual Cookie/Header Token Checks:** Safe HTTP methods (`GET`, `HEAD`, `OPTIONS`) generate a 32-byte cryptographic token cookie (`csrfToken`). Mutating methods (`POST`, `PUT`, `DELETE`) validate the `X-CSRF-Token` header against `req.cookies.csrfToken` ([`csrf.middleware.ts`](file:///c:/Users/Admin/Desktop/Project/backend/src/middlewares/csrf.middleware.ts)).
- **Client Auto-Fetch:** Frontend request interceptor ([`axios.ts`](file:///c:/Users/Admin/Desktop/Project/frontend/src/lib/axios.ts)) pre-fetches `/api/csrf-token` if `csrfToken` cookie is missing prior to sending mutating requests.

### 3. NoSQL Injection Defense
- **Middleware:** `express-mongo-sanitize` strips reserved operators (`$`, `.`) from request bodies, query strings, and params.
- **Parameterized Queries:** Mongoose schema query builders are used exclusively; zero raw un-sanitized string queries exist in the codebase.

### 4. Zero Client Storage Authentication
- **HttpOnly Cookies:** JWT Access (`15m`) and Refresh (`7d`) tokens are stored in `httpOnly: true`, `secure: isProduction`, `sameSite: 'lax'` cookies.
- **Zero LocalStorage Usage:** Client JavaScript cannot access session tokens, rendering XSS token theft impossible.

### 5. Memory-Only Upload Pipeline
- **RAM Buffering:** Multer uses `memoryStorage()`. Files buffer in memory and stream directly to Cloudinary via `cloudinary.uploader.upload_stream`. Zero disk writes occur on local server storage.
- **Size Capping:** Profile photos capped at 2MB; task attachments capped at 5MB.

### 6. Rate Limiting & Brute-Force Protection
- **Rate Limiters:** `express-rate-limit` enforces a maximum of 5 failed OTP attempts before lockouts on authentication routes.
- **AI Audit Monitor Limit:** The admin-only audit-monitor endpoint allows 5 requests per minute per authenticated administrator.
- **AI Response Safety:** Gemini receives allowlisted, request-scoped masked event fields only. Payloads containing emails, IP addresses, tokens, or mapped identities are blocked before an AI call.
- **AI Audit Privacy:** Every successful, failed, or blocked AI attempt writes an `AI_AUDIT_MONITOR` audit entry containing only the administrator identity, event count, masked status, result, and short reason. Payload and AI response text are not stored.

---

## Security Audit Matrix Summary

| Threat / Risk | Mitigating Safeguard | Implementation Status |
|---|---|---|
| **Broken Access Control** | Auth Middleware (`isAuthenticate`, `isFullyActive`) | **VERIFIED** |
| **Cryptographic Failures** | Passwords hashed with bcrypt (salt 10); HttpOnly cookies | **VERIFIED** |
| **Injection (XSS / NoSQLi)** | `xssSanitizer` + `express-mongo-sanitize` | **VERIFIED** |
| **CSRF Attacks** | Dual-token header check (`X-CSRF-Token`) | **VERIFIED** |
| **File Upload Vulnerabilities** | RAM-only Multer stream to Cloudinary; size limits | **VERIFIED** |
| **Data Privacy (DPDP 2023)** | PII anonymization + 90-day TTL encrypted archive | **VERIFIED** |
