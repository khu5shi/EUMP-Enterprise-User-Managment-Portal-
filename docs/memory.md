# Running Project Memory

> **Agents: append new entries here after any meaningful task. Do not rewrite history — add to it.**

---

## 1. Current Project State
The Enterprise User Management Portal (EUMP) has completed its core database schemas, security authentication pipeline (registration -> OTP verification -> httpOnly cookie JWT session -> auto-login), task/project CRUD endpoints, and database seed script. The project is currently in **Phase 3**, actively integrating real-time Socket.io updates and multi-language internationalization (`react-i18next`).

---

## 2. Key Decisions History
* **2026-07-22:** Added explicit audit logging (`logAction`) for avatar upload/deletion endpoints (`updateProfilePicture` and `deleteProfilePicture`) in `user.controller.ts` and formatted `profilePicture` field as `Updated: Profile Picture` in Audit Trail event details.
* **2026-07-22:** Updated profile controller (`user.controller.ts`) to compare submitted values against existing database values, logging ONLY genuinely modified fields (e.g. `Updated: City`) in audit metadata instead of all submitted form keys.
* **2026-07-22:** Truncated long field lists in Security Audit Trail Log table to a clean single line with 3-item limit followed by `...` (e.g., `Updated: First Name, Last Name, Gender...`) and added full hover tooltip inspection.
* **2026-07-22:** Fixed audit trail action naming (`ADMIN_UPDATED` for Admin accounts vs `EMPLOYEE_UPDATED`) and converted raw JSON metadata strings in the Security Audit Trail Log table into clean, human-readable sentences (e.g., `Updated: First Name, Last Name`, `Status: Active ➔ Temporary Blocked`).
* **2026-07-22:** Resolved security findings SEC-01 (applied `xssSanitizer` after Multer upload middleware on multipart routes) and SEC-02 (added `/api/csrf-token` initialization endpoint and updated `axios.ts` pre-fetch request interceptor).
* **2026-07-22:** Performed comprehensive end-to-end QA audit & compliance assessment covering Architecture, Security (XSS, CSRF, NoSQLi), DPDP Act 2023, WCAG 2.1 AA Accessibility, and API execution pipeline. Generated `docs/audit_report.md`.
* **2026-07-22:** Configured Swagger UI (`swagger-ui-express` & `swagger-jsdoc`) mounted at `/api-docs` with OpenAPI 3.0 annotations on Express API routes for interactive backend testing.
* **2026-07-22:** Refactored account deletion workflow to comply with India's DPDP Act 2023 (Section 12(3) Right to Erasure & Section 8(7) Audit Retention). Implemented structured `ArchivedUser` schema with 90-day TTL index, active PII anonymization (`Deleted User`), email handle release, partial unique indexing on active users, Cloudinary asset cleanup, and audit logging.
* **2026-07-22:** Initialized 6-file documentation suite (`prd.md`, `structure.md`, `design.md`, `rules.md`, `phases.md`, `memory.md`) and updated root `README.md`.
* **2026-07-20:** Implemented Socket.io server listener and client dependencies (`socket.io`, `socket.io-client`) for real-time task sync.
* **2026-07-18:** Implemented MongoDB database seed script (`npm run seed` in backend) for populating initial task/project logs.
* **2026-07-15:** Integrated Cloudinary in-memory Multer storage pipeline to prevent local disk file persistence.
* **2026-07-12:** Standardized httpOnly cookie JWT authentication architecture for access and refresh tokens.

---

## 3. Open Questions & Known Issues
* **Open Question (Email Editing):** Profile editing allows updating name, phone, DOB, and avatar, but email remains locked as the verified identity handle. Confirm if enterprise admin override for email changes is required.
* **Known Issue (SMS Fallback):** Twilio dependency is installed on backend, but Nodemailer Gmail SMTP is currently the primary OTP transmitter. SMS OTP toggle needs UI selector.
* **Known Issue (Tailwind CSS v4 Integration):** Frontend uses `@tailwindcss/postcss` v4; verify all legacy v3 utility directives in custom stylesheets remain compatible.

---

## 4. Assumptions Log
* **Assumption 1 (Database Models):** Backend codebase includes `Project`, `Task`, `Employee`, `AuditLog`, and `ArchivedUser` schemas beyond basic user authentication; documented as core platform entities.
* **Assumption 2 (Frontend Framework Versions):** `package.json` specifies Next.js `16.2.10`, React `19.2.4`, and Tailwind CSS `^4`. README framework table updated accordingly to reflect actual repository versions instead of legacy v15/v3 descriptions.
* **Assumption 3 (Database Seeding):** Backend `package.json` contains script `"seed": "ts-node src/scripts/seed.ts"`; documented as standard setup step for populating log data.
