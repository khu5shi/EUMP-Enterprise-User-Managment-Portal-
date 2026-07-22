# Database Schemas & Indexing Specifications

## Overview

EUMP uses MongoDB 8 for document persistence via Mongoose schemas. Database operations enforce strict schema definitions, type validation, compound indexing, partial unique indexing, and automated TTL document archiving.

---

## Entity Relationship Summary

```
   +---------------+             1:N             +---------------+
   |     User      |────────────────────────────►|     Task      |
   +---------------+                             +---------------+
           │                                             │
           │ 1:N                                         │ N:1
           ▼                                             ▼
   +---------------+                             +---------------+
   |   AuditLog    |                             |    Project    |
   +---------------+                             +---------------+
           │
           │ 1:1 (On Erasure)
           ▼
   +---------------+
   | ArchivedUser  |  (90-Day MongoDB TTL Index)
   +---------------+
```

---

## Mongoose Schemas & Specifications

### 1. User Schema (`users`)

Stores active user accounts and role profiles.

| Field Name | Type | Constraints / Defaults | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Auto Primary Key | Internal document identifier |
| `firstName` | `String` | Required, Trim | User first name |
| `lastName` | `String` | Required, Trim | User last name |
| `email` | `String` | Required, Trim, Lowercase | Primary identity email |
| `password` | `String` | Required | Bcrypt hashed password (salt 10) |
| `phone` | `String` | Optional | Primary contact number |
| `countryCode` | `String` | Default: `"+91"` | International phone country code |
| `role` | `String` | Enum: `["admin", "employee"]` | Authorization role |
| `employeeStatus`| `String` | Enum: `["pending_profile", "pending_verification", "active", "temporary_blocked", "permanent_blocked"]` | Account operational state |
| `isEmailVerified`| `Boolean`| Default: `false` | Email verification status |
| `isPhoneVerified`| `Boolean`| Default: `false` | Phone verification status |
| `isDeleted` | `Boolean` | Default: `false` | Soft-deletion flag |

#### Indexes:
- **Partial Unique Index:** `userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } })`  
  *Ensures active users maintain unique email handles while permitting soft-deleted accounts to release original email addresses for re-registration without `E11000 Duplicate Key Errors`.*

---

### 2. ArchivedUser Schema (`archived_users`)

Statutory DPDP Act 2023 retention archive snapshot.

| Field Name | Type | Constraints / Defaults | Description |
|---|---|---|---|
| `originalUserId` | `ObjectId` | Required, Index | Original User document ID |
| `personalDataSnapshot` | `Object` | Required | Encrypted PII snapshot object |
| `dpdpConsentWithdrawn` | `Boolean` | Default: `true` | Legal consent state flag |
| `archivedAt` | `Date` | Default: `Date.now` | Archive creation timestamp |

#### Indexes:
- **Automated TTL Index:** `archivedUserSchema.index({ archivedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 })`  
  *Automatically hard-deletes archived snapshots from MongoDB 90 days after account deletion.*

---

### 3. Task Schema (`tasks`)

| Field Name | Type | Description |
|---|---|---|
| `title` | `String` | Operational task title |
| `description` | `String` | Detailed task description |
| `status` | `String` | Enum: `["pending", "in_progress", "completed"]` |
| `priority` | `String` | Enum: `["low", "medium", "high"]` |
| `dueDate` | `Date` | Target completion date |
| `userId` | `ObjectId` | Ref: `User` (Assignee) |
| `projectId` | `ObjectId` | Ref: `Project` |
| `attachmentUrl` | `String` | Cloudinary file URL |

---

### 4. AuditLog Schema (`audit_logs`)

| Field Name | Type | Description |
|---|---|---|
| `actorId` | `String` | User ID of user performing action |
| `actorEmail` | `String` | Email handle of user performing action |
| `action` | `String` | Action tag (e.g. `ADMIN_UPDATED`, `LOGIN`, `EMPLOYEE_BLOCKED`) |
| `targetUserId` | `String` | User ID of target account |
| `targetEmail` | `String` | Email handle of target account |
| `metadata` | `Object` | Changed fields or status transition payload |
| `timestamp` | `Date` | ISO execution timestamp |
