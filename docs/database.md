# EUMP Database Schema & Collections

The portal utilizes MongoDB via the Mongoose ODM driver. It stores credentials, session OTP codes, and operational dashboard tasks.

---

## 1. Collections Overview

### User Collection (`users`)
Main repository for user accounts and corporate profiles.

| Field Name | Type | Constraints | Description |
|---|---|---|---|
| `_id` | ObjectId | Auto-generated, Primary Key | Unique record ID. |
| `firstName` | String | Required, Trimmed | User's first name. |
| `lastName` | String | Required, Trimmed | User's last name. |
| `email` | String | Required, Unique, Lowercase, Indexed | Verified identity email address. |
| `phone` | String | Required, Trimmed | exactly 10 numeric digits. |
| `countryCode` | String | Required, Trimmed | Selected calling flag prefix (e.g. +91). |
| `gender` | String | Required, Enum: `male`, `female`, `other` | User's gender. |
| `dateOfBirth` | Date | Required | User DOB (Past dates only). |
| `preferredContactTime` | String | Required | Time block window in 12h AM/PM format. |
| `country` | String | Required, Trimmed | Selection from cascading list. |
| `state` | String | Required, Trimmed | Selection from cascading list. |
| `city` | String | Required, Trimmed | Selection from cascading list. |
| `password` | String | Required, Hidden (`select: false`) | Hashed passwords (bcrypt 10 salt). |
| `profilePicture` | String | Default: `""` | Secure HTTPS URL pointing to Cloudinary. |
| `profilePicturePublicId`| String | Default: `""` | Associated asset key for Cloudinary destructions. |
| `isVerified` | Boolean | Default: `false` | Marks email validation status. |
| `termsAccepted` | Boolean | Required: `true` | Explicit server-side validation. |
| `newsletterSubscribed` | Boolean | Default: `false` | Opt-in monthly newsletters logs. |
| `refreshToken` | String | Default: `null`, Hidden | Rotated session refresh tokens signatures. |

### OTP Collection (`otps`)
Temporary collection for registering and resetting passcode authentication states.

* **TTL Constraint:** Documents automatically delete 5 minutes (300 seconds) after creation via native database indexing.

| Field Name | Type | Constraints | Description |
|---|---|---|---|
| `_id` | ObjectId | Auto-generated | Unique token record ID. |
| `email` | String | Required, Indexed | Destination address. |
| `otp` | String | Required | Hashed 6-digit passcode (bcrypt). |
| `purpose` | String | Required, Enum: `register`, `forgot_password` | Limits token scope/context. |
| `attempts` | Number | Default: `0` | Lockout counter (Invalidated on 5). |
| `createdAt` | Date | Default: `Date.now` | Expiry clock trigger (300s TTL). |

### Task Collection (`tasks`)
Operational workspace tasks rendered on the main dashboard page.

| Field Name | Type | Constraints | Description |
|---|---|---|---|
| `_id` | ObjectId | Auto-generated | Unique task record ID. |
| `userId` | ObjectId | Required, Indexed, Ref: `User` | Links task to active owner. |
| `title` | String | Required, Trimmed | Task title. |
| `description` | String | Required, Trimmed | Detailed descriptions logs. |
| `priority` | String | Required, Enum: `low`, `medium`, `high` | Task priority. |
| `status` | String | Required, Enum: `pending`, `in_progress`, `completed` | Operational status. |
| `dueDate` | Date | Required | Due date. |
| `dueTime` | String | Required, Trimmed | Due hour window. |
| `attachmentUrl` | String | Default: `""` | File url on Cloudinary. |
| `attachmentPublicId` | String | Default: `""` | File asset public ID on Cloudinary. |

---

## 2. Document Relationships (Entity-Relationship)

```
       ┌───────────────┐
       │     users     │
       └───────┬───────┘
               │ 1
               │
               │ Has Many
               ▼ N
       ┌───────────────┐
       │     tasks     │
       └───────────────┘
```
* **Tasks cascade cleanup:** When a user triggers task deletions, the backend extracts the associated file public ID and makes a clean deletion request to Cloudinary, ensuring storage sanity.
