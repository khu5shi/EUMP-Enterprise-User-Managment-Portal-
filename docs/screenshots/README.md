# Application Visual Walkthrough & UI Screenshots

This directory contains visual walkthrough references for the Enterprise User Management Portal (EUMP).

---

## Screen Catalog & Flows

### 1. Main Security & Operational Dashboard
- **Location:** `/dashboard`
- **Description:** Features metric counters (Total Employees, Active Staff, Pending Actions, Blocked Staff), Task Status & Priority Charts, Task Log Registry Table, and Security Audit Trail Log Grid.

### 2. User Authentication & OTP Pre-Registration
- **Location:** `/login`, `/register`
- **Description:** Multi-step registration flow featuring 6-digit OTP verification inputs for email and phone handles prior to account setup.

### 3. Unified Profile Management Modal
- **Location:** Settings ➔ Profile Modal
- **Description:** Interactive modal dialog rendering client-side live avatar previews (`URL.createObjectURL`), cascading country/state/city dropdowns, and single-click atomic form submission.

### 4. Interactive OpenAPI Swagger Documentation
- **Location:** `http://localhost:5001/api-docs`
- **Description:** Swagger UI rendering all 25+ API endpoints, request body schemas, and response status descriptions.
