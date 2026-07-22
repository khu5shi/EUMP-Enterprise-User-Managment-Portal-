# Product Requirements Document (PRD)

## 1. Problem Statement
Enterprise and industrial environments require strict identity verification, precise role controls, and centralized operational task tracking. Standard generic task managers lack multi-stage onboarding security, fail-fast input validation, structured audit logging, and strict data privacy safeguards required for enterprise compliance. EUMP bridges this gap by combining an identity-first registration engine with industrial task and project activity management.

## 2. Product Goals
* **Verified Identity Lifecycle:** Ensure zero unverified user access through mandatory multi-step registration (registration form -> OTP verification -> dashboard auto-login).
* **Industrial Operational Management:** Provide enterprise users with tools to log, prioritize, filter, and track tasks and projects with attached file artifacts.
* **Fail-Safe Security:** Enforce strict data validation, sanitization (XSS and NoSQL injection mitigation), and secure httpOnly token rotation across all operations.
* **Auditability & Traceability:** Maintain systematic records of system actions, user state changes, and task activities for industrial oversight.

## 3. Non-Goals
* **Public Social Features:** No public profile sharing, social feeds, or external user messaging.
* **Third-Party SaaS Integrations:** Out-of-scope for current phase (e.g., Slack, Jira, or Zapier webhooks).
* **Self-Service Billing / Subscription Management:** Enterprise licensing is managed externally; no payment gateways or billing tiers in product scope.

## 4. Core User Stories & Use Cases

### Story 1: Enterprise Onboarding & Verification
As an enterprise user, I want to register with my contact details, location, DOB, and profile photo, and verify my email via a 6-digit OTP code, so that my enterprise identity is authenticated before accessing workspace resources.

### Story 2: Secure Access & Session Management
As an authenticated user, I want to log in seamlessly with httpOnly token cookies, request password resets via OTP if needed, and be blocked from unauthorized routes if my account is unverified or suspended.

### Story 3: Task & Project Logging
As an industrial operator or manager, I want to create, view, sort, filter, and search tasks associated with specific projects, including uploading supporting file attachments, so that operational workflows remain transparent.

### Story 4: Profile & Identity Management
As a registered user, I want to view and edit my personal profile details (excluding locked verified email) and update or delete my avatar with live previews and initials fallback.

## 5. Success Metrics
* **0% Unverified Access:** Zero unauthorized/unverified users able to bypass OTP verification to reach internal dashboard endpoints.
* **Zero Plaintext Secrets:** 100% of credentials hashed with bcrypt, and 0 tokens stored in local client storage.
* **Sub-100ms Input Validation:** Fail-fast Zod validation handling request payloads before database insertion.
* **100% Upload Safety:** Zero local disk file persistence on server; all uploads processed in-memory and stored on Cloudinary.
