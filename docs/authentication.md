# Authentication & Session Lifecycle

## Overview

The Enterprise User Management Portal (EUMP) uses a zero-client-storage cookie authentication architecture. Session security is maintained via asymmetric JSON Web Tokens (JWT) stored exclusively in HttpOnly, Secure, SameSite cookies.

---

## Token Lifecycle Specifications

| Token Type | Storage Mechanism | Expiry Time | Purpose |
|---|---|---|---|
| **Access Token** | HttpOnly Cookie (`accessToken`) | `15 Minutes` | Authenticates short-lived API requests |
| **Refresh Token** | HttpOnly Cookie (`refreshToken`) | `7 Days` | Silently rotates Access Tokens |
| **CSRF Token** | JavaScript Accessible Cookie (`csrfToken`) | Session | Dual-token header validation (`X-CSRF-Token`) |

---

## Silent Token Rotation Workflow

```
[ Frontend Client ]                                      [ Backend Express Server ]
        │                                                           │
        │ 1. HTTP Request (e.g. GET /api/tasks)                    │
        ├──────────────────────────────────────────────────────────►│
        │                                                           │
        │ 2. Returns 401 Unauthorized (Access Token Expired)       │
        │◄──────────────────────────────────────────────────────────┤
        │                                                           │
        │ 3. Axios Interceptor Triggers:                            │
        │    POST /api/auth/refresh-token                           │
        ├──────────────────────────────────────────────────────────►│
        │                                                           │
        │ 4. Validates refreshToken cookie                          │
        │    Issues fresh accessToken cookie                        │
        │◄──────────────────────────────────────────────────────────┤
        │                                                           │
        │ 5. Retries Original Request seamlessly                     │
        ├──────────────────────────────────────────────────────────►│
```

---

## Pre-Registration Verification Flow

To prevent bot registrations and invalid email/phone handles, registration is gated behind a 2-step OTP verification state machine:

1. **Email OTP Verification:** User submits email via `POST /api/auth/pre-register/send-email-otp`. Nodemailer dispatches a 6-digit cryptographic code valid for 60 seconds.
2. **Phone OTP Verification:** User submits phone number via `POST /api/auth/pre-register/send-phone-otp`. OTP verification state is stored in the `PendingVerification` MongoDB collection.
3. **Registration Lock:** `POST /api/auth/register` verifies that `isEmailVerified` and `isPhoneVerified` are true in `PendingVerification` before creating the account.

## Password Recovery

`POST /api/auth/forgot-password` responds with the same message whether or not a verified account exists. For a matching account, the backend sends a 256-bit random reset token in a link fragment, stores only its SHA-256 hash in MongoDB, and expires it after 15 minutes. `POST /api/auth/reset-password` accepts the token with the new password, atomically consumes it, and saves the password through the existing bcrypt model hook. Tokens are single-use. The forgot-password UI removes the fragment from browser history after reading it.

Admin-triggered employee reset links use the same one-use token flow. Temporary-password login continues to use the reset-token HttpOnly cookie.

---

## Contact Change Flow

When an authenticated user requests to change their primary email or phone number:

- **Email Change:** Requires verifying an OTP sent to their current registered phone number BEFORE allowing the entry of a new email address.
- **Phone Change:** Requires verifying an OTP sent to their current registered email address BEFORE allowing the entry of a new phone number.
