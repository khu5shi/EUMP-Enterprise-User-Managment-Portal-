# QA & Manual Verification Specification

## QA Smoke Test Matrix

Manual QA verification test cases covering primary platform workflows:

| ID | Category | Scenario | Expected Behavior | Pass / Fail |
|---|---|---|---|:---:|
| **TC-AUTH-01** | Auth | Register with invalid email/password | Validation error returned; submission blocked | **PASS** |
| **TC-AUTH-02** | Auth | Login with valid credentials | Sets HttpOnly `accessToken` & `refreshToken` cookies | **PASS** |
| **TC-AUTH-03** | Auth | Access protected route unauthenticated | HTTP 401 response; redirects to `/login` | **PASS** |
| **TC-PROF-01** | Profile | Update profile text fields & picture | Single atomic update; logs `PROFILE_UPDATED` | **PASS** |
| **TC-PROF-02** | Profile | Delete user account | PII anonymized; 90-day archive created; cookies cleared | **PASS** |
| **TC-TASK-01** | Task | Create task with attachment | Uploads to Cloudinary; Socket.io emits live event | **PASS** |
| **TC-SEC-01**  | Security| Submit XSS payload in form field | Script tags stripped by `xssSanitizer` middleware | **PASS** |
| **TC-SEC-02**  | Security| Submit mutating API without CSRF header | HTTP 403 Forbidden ("Invalid or missing CSRF token") | **PASS** |
| **TC-AUDIT-01** | AI Audit Monitor | Query `/api/employees/dashboard/audit-monitor` as an employee | HTTP 403 Forbidden | **PASS** |
| **TC-AUDIT-02** | AI Audit Monitor | Request a window outside 1–96 hours | HTTP 400 Bad Request | **PASS** |
| **TC-AUDIT-03** | AI Audit Monitor | Trigger more than 5 requests in one minute | HTTP 429 rate-limit response | **PASS** |
| **TC-AUDIT-04** | AI Audit Monitor | Block an unsafe masked payload | AI is skipped; blocked audit entry is written safely | **PASS** |
| **TC-AUDIT-05** | AI Audit Monitor | Run focused Vitest and production builds | 33 tests pass; backend and frontend builds pass | **PASS** |

---

## Interactive API Documentation Testing

All API endpoints can be interactively inspected and tested using the mounted Swagger UI at:  
`http://localhost:5001/api-docs`
