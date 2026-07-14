# EUMP Authentication Sequence Diagrams

Below are the transaction sequence charts for registration, login, and password resetting processes.

---

## 1. Registration and Verification Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client as User Client
    participant API as Express API Server
    participant Mail as Nodemailer (Gmail)
    participant DB as MongoDB

    Client->>API: POST /api/auth/register (Form Data with picture)
    Note over API: Multer: Checks picture size (<2MB) and MIME type
    Note over API: Zod: Validates name, phone format, and terms.
    API->>API: Upload picture directly to Cloudinary
    API->>DB: Check if email exists (blocked if yes)
    API->>DB: Hash password & Save unverified user (isVerified=false)
    Note over API: Generate 6-digit verification OTP
    API->>DB: Save OTP in 'otps' collection (5m TTL)
    API->>Mail: Dispatch SMTP mail containing OTP
    API-->>Client: 201 Created (Polite check-email message)
    
    Client->>API: POST /api/auth/verify-otp (email, code, purpose='register')
    API->>DB: Fetch and verify OTP matching email and purpose
    Note over API: Attempt check: block if incorrect >= 5 times
    API->>DB: Update user profile 'isVerified=true'
    API->>DB: Generate & Store Refresh Token on user
    API-->>Client: 200 OK (Set accessToken & refreshToken httpOnly cookies)
```

---

## 2. Login Flow (Handling verification block)

```mermaid
sequenceDiagram
    autonumber
    actor Client as User Client
    participant API as Express API Server
    participant DB as MongoDB

    Client->>API: POST /api/auth/login (email, password)
    API->>DB: Fetch user profile by email (include password)
    alt User not found or password incorrect
        API-->>Client: 401 Unauthorized (Invalid credentials error)
    else User found but isVerified = false
        API-->>Client: 401 Unauthorized (Unverified email error - redirect to OTP)
    else User found & verified
        Note over API: Compare password hashes (bcrypt)
        API->>DB: Generate and save long-lived Refresh Token
        API-->>Client: 200 OK (Set Access & Refresh httpOnly cookies, return user info)
    end
```

---

## 3. Forgot Password and Reset Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client as User Client
    participant API as Express API Server
    participant Mail as Nodemailer (Gmail)
    participant DB as MongoDB

    Client->>API: POST /api/auth/forgot-password (email)
    API->>DB: Verify email exists & isVerified = true
    Note over API: Generate 6-digit reset OTP
    API->>DB: Save OTP in 'otps' (purpose='forgot_password')
    API->>Mail: Send SMTP mail with code
    API-->>Client: 200 OK (OTP Sent)

    Client->>API: POST /api/auth/verify-reset-otp (email, code)
    API->>DB: Verify OTP code & purpose
    Note over API: Generate temporary short-lived resetToken
    API-->>Client: 200 OK (Set resetToken in httpOnly cookie)

    Client->>API: POST /api/auth/reset-password (password)
    Note over API: Reads resetToken from cookie & verifies signature
    API->>DB: Update password hash & clear refresh tokens (forces global logout)
    API-->>Client: 200 OK (Password reset success, clear resetToken cookie)
```
