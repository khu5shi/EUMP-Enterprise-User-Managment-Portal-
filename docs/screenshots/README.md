# Application Visual Walkthrough & UI Screenshots

This document provides complete visual walkthrough references for the Enterprise User Management Portal (EUMP), showcasing live application screens, authentication pages, registration OTP workflows, analytics dashboards, security audit logs, employee directories, task management flows, project portfolios, and multi-language (English/Hindi) dialogs.

---

## 1. User Authentication & Registration Pages
Features secure login (`/login`) and multi-step registration (`/register`) with pre-registration email/phone OTP verification, password strength meter, and interactive clickable **[Terms & Conditions](file:///c:/Users/Admin/Desktop/Project/frontend/public/terms-and-conditions.pdf)** link.

![Account Registration Page with Clickable Terms Link](register_page.png)
*User Registration Form with Pre-Registration Verification & Clickable Terms PDF Link*

![User Login Interface](login_page.png)
*Secure HttpOnly Cookie Authentication Login Screen*

---

## 2. Main Executive Dashboard & Metric Analytics (English & Hindi i18n)
Renders metric counters (Total Employees, Active Staff, Pending Actions, Blocked Staff), Task Status Distribution donut charts, Priority Distribution bar charts, Task Completion trend charts, and Task Registry Directory table.

![Executive Analytics & Task Dashboard English](dashboard_top.png)
*Main Executive Dashboard & Metric Analytics Overview (English Mode)*

![Executive Analytics & Task Dashboard Hindi](dashboard_hindi.png)
*Main Executive Dashboard & Metric Analytics Overview (Hindi i18n Mode)*

---

## 3. Security Audit Trail Logs Grid
Immutable security audit log grid tracking user and administrative actions (`ADMIN_UPDATED`, `EMPLOYEE_BLOCKED`, `EMPLOYEE_UNBLOCKED`), target accounts, timestamp tags, and human-readable field change summaries (`Updated: First Name, Last Name, Profile Picture`).

![Security Audit Trail Logs](dashboard_audit_trail.png)
*Security Audit Trail Log Table & Metadata Tracking*

---

## 4. Operational Task Analytics & Employee Status Charts
Features detailed task status breakdown, project performance progress, staff profile completion percentages (91%), gender distribution, and new joinee trends.

![Task Analytics Dashboard](analytics_dashboard.png)
*Task Analytics & Project Performance Summary*

![Employee Analytics Dashboard](employee_analytics.png)
*Employee Metrics & Staff Status Distribution Dashboard*

---

## 5. Staff Registry Directory & Invite Workflow
Displays the active employee directory with unique ID tags (`EUMP-EMP`), status badges (`ACTIVE`, `PENDING_VERIFICATION`, `TEMPORARY_BLOCKED`), and single-click invite/suspend/delete triggers.

![Staff Registry Directory](staff_registry.png)
*Staff Registry Directory Table & Single-Click Invite Panel*

---

## 6. Operational Task Registry & Task Creation Modal
Lists operational tasks with priority indicators (`HIGH`, `MEDIUM`, `LOW`), status tags (`PENDING`, `IN_PROGRESS`, `COMPLETED`), assigned staff, and project portfolio tags. Includes interactive task creation dialog.

![Task Log Registry Table](task_registry.png)
*Operational Task Registry Directory*

![Log Operational Task Dialog Modal](create_task_modal.png)
*Create Operational Task Modal Dialog*

---

## 7. Project Portfolio Management
Interface for creating organization project portfolios, assigning team members, and managing active projects (`Enterprise EUMP Core Platform V1`, `Cloud Data & Asset Migration`, `Security & Audit Rigor Hardening`).

![Project Portfolio Management Page](project_portfolio.png)
*Active Organization Projects & Assignment Panel*

---

## 8. Unified Enterprise Profile Management Modal
Features avatar selection with initials fallback (`KA`), verified email/phone handles, gender radio options, DOB picker, IST contact time select, cascading Country/State/City dropdowns (`India` ➔ `Delhi` ➔ `Delhi`), DPDP Act 2023 privacy controls, and single-click atomic submit.

![Profile Management Dialog English Mode](profile_modal_english.png)
*Profile Management Dialog (English Mode)*

![Profile Management Dialog Hindi i18n Mode](profile_modal_top.png)
*Profile Management Dialog (Hindi i18n Mode)*

![Profile Management Privacy & Action Buttons](profile_modal_bottom.png)
*DPDP 2023 Consent Notice & Submit Action Buttons*

---

## 9. DPDP Act 2023 Compliant Employee Deletion Modal
Triggers a confirmation dialog for soft-deleting employee accounts, releasing email handles for re-registration, anonymizing active PII, and archiving records into the 90-day TTL MongoDB archive collection.

![Delete Employee Confirmation Dialog](delete_employee_modal.png)
*Delete Employee Confirmation Modal*
