# System Design

## 1. Core Data Models & Relationships

### `User`
- **Fields:** `firstName`, `lastName`, `email` (unique, lowercase), `password` (hashed), `phone` (10-digit), `countryCode`, `gender`, `dob`, `preferredTime`, `country`, `state`, `city`, `avatarUrl`, `avatarPublicId`, `isVerified` (boolean), `role` (enum: user, admin), `status` (active, blocked, archived).
- **Relations:** Has many `Task` and `Project` records; produces `AuditLog` records.

### `PendingRegistration` & `PendingVerification`
- **Fields:** Temporary registration payload snapshot, email, verification token, auto-expire TTL index.

### `OTP`
- **Fields:** `email`, `otpHash` (bcrypt), `attempts` (number, max 5 lock), `expiresAt` (5 min TTL), `type` (registration, password_reset).

### `Task`
- **Fields:** `title`, `description`, `priority` (low, medium, high), `status` (todo, in_progress, completed), `projectId` (ref: Project), `assignedTo` (ref: User), `attachmentUrl`, `attachmentPublicId`, `dueDate`.

### `Project`
- **Fields:** `name`, `code`, `description`, `ownerId` (ref: User), `status` (active, completed, archived).

### `AuditLog` & `ArchivedUser`
- **AuditLog:** `actorId`, `actorEmail`, `action`, `targetId`, `targetEmail`, `metadata`, `timestamp`. Stores immutable operational audit logs.
- **ArchivedUser:** `originalUserId`, `anonymizedEmailHandle`, `role`, `dpdpConsentWithdrawn`, `dpdpWithdrawalTimestamp`, `retentionReason`, `personalDataSnapshot` (isolated PII), `totalTasksAssigned`, `totalProjectsInvolved`, `archivedAt` (90-day TTL index).

---

## 2. API Contracts Summary

### Auth Routes (`/api/auth`)
* `POST /register`: Accepts multi-field registration form + avatar buffer -> creates pending registration & sends OTP.
* `POST /verify-otp`: Validates 6-digit OTP code -> marks user verified -> sets httpOnly token cookies (`accessToken`, `refreshToken`) -> auto-logins user.
* `POST /login`: Validates credentials -> checks `isVerified` -> sets httpOnly cookies -> returns user session payload.
* `POST /forgot-password`: Requests OTP for password reset sequence.
* `POST /reset-password`: Validates reset OTP and updates hashed password.
* `POST /logout`: Clears httpOnly token cookies and revokes session.

### User Routes (`/api/users`)
* `GET /me`: Fetches authenticated user profile.
* `PUT /profile`: Updates editable profile fields (name, phone, gender, DOB, location).
* `POST /avatar`: Updates profile picture via Cloudinary upload.
* `DELETE /avatar`: Removes profile picture and resets avatar to initials fallback.
* `DELETE /account`: Deletes user account in compliance with DPDP 2023 (anonymizes active PII, frees email handle, archives snapshot for 90 days, revokes tokens and socket sessions).

### Task & Project Routes (`/api/tasks`, `/api/projects`)
* `GET /tasks`: Paginated, searchable, and filterable task list.
* `POST /tasks`: Creates task with optional file upload.
* `GET /projects`: Retrieves enterprise project list.

---

## 3. Key Architectural Decisions

1. **HttpOnly Cookie JWT Architecture:**
   - *Decision:* Store Access Token (15m expiry) and Refresh Token (7d expiry) strictly in HttpOnly, Secure, SameSite cookies.
   - *Reasoning:* Eliminates XSS vulnerability token theft risks associated with localStorage/sessionStorage.

2. **In-Memory Upload Pipeline to Cloudinary:**
   - *Decision:* Use Multer memory storage (`memoryStorage()`) to buffer file streams directly to Cloudinary.
   - *Reasoning:* Prevents writing unverified files to server disk, satisfying security and multi-tenant operational isolation requirements.

3. **DPDP 2023 Compliant Account Erasure & Anonymization:**
   - *Decision:* On account deletion, immediately anonymize user PII (`firstName: "Deleted"`, `lastName: "User"`, `email: "deleted_TIMESTAMP_email"`), release original email/phone handles, and store isolated PII snapshot in `ArchivedUser` with a 90-day automatic TTL index.
   - *Reasoning:* Satisfies DPDP Act 2023 Section 12(3) Right to Erasure while fulfilling Section 8(7) statutory audit retention obligations without exposing PII on active admin dashboards.

4. **Partial Unique Indexing for Re-Registration Safety:**
   - *Decision:* Configure MongoDB schema index on `email` with `partialFilterExpression: { isDeleted: false }`.
   - *Reasoning:* Allows users to register again with the same credentials after account deletion while enforcing single-active-user uniqueness.

5. **Dual Gate Verification Flow:**
   - *Decision:* Block unverified users at login and force direct redirection into the OTP verification flow.
   - *Reasoning:* Prevents partial account registration exploits and ensures verified identity compliance.

6. **Fail-Fast Defense Layering:**
   - *Decision:* Combine Helmet HTTP security headers, express-rate-limit, express-mongo-sanitize, and recursive XSS tag stripping before hitting controller logic.
   - *Reasoning:* Neutralizes malicious payloads at the perimeter before database processing.

---

## 4. Text Sequence Diagram

```
[User Browser]        [Express Server]         [MongoDB / Cloudinary / SMTP]
      |                      |                                |
      |--- 1. POST Form ---->|                                |
      |                      |--- 2. Validate (Zod/XSS) ----->|
      |                      |--- 3. Upload Avatar Buffer --->| Cloudinary
      |                      |--- 4. Generate & Hash OTP ---->| MongoDB
      |                      |--- 5. Send 6-Digit Email ----->| SMTP (Nodemailer)
      |<-- 6. OTP Sent ------|                                |
      |                      |                                |
      |--- 7. POST OTP ----->|                                |
      |                      |--- 8. Verify Hash & Attempt -->| MongoDB
      |                      |--- 9. Mark User Verified ----->| MongoDB
      |<-- 10. Set Cookie ---| (httpOnly JWT Cookies set)     |
      |     & Dashboard Redirect                              |
```
