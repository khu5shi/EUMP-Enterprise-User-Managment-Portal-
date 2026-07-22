# Zod Payload Validation Specifications

## Overview

All incoming API request payloads are strictly validated at the HTTP routing layer using **Zod schemas**. Invalid payloads trigger immediate `400 Bad Request` responses containing field-level error messages before reaching controllers.

---

## Validation Schemas & Specifications

### 1. Authentication Validations (`auth.validation.ts`)

#### Register Schema (`registerSchema`)
```typescript
{
  firstName: z.string().min(2, "First name must be at least 2 characters."),
  lastName: z.string().min(2, "Last name must be at least 2 characters."),
  email: z.string().email("Invalid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.")
            .regex(/[A-Z]/, "Must contain uppercase letter.")
            .regex(/[a-z]/, "Must contain lowercase letter.")
            .regex(/[0-9]/, "Must contain a number.")
            .regex(/[^A-Za-z0-9]/, "Must contain special character."),
  phone: z.string().min(10, "Phone number must be at least 10 digits."),
  gender: z.enum(["male", "female", "other"]),
  dateOfBirth: z.string().refine(val => new Date(val) <= new Date(), "Date of birth cannot be in future."),
  termsAccepted: z.literal(true, { errorMap: () => ({ message: "Must accept terms and conditions." }) })
}
```

#### Login Schema (`loginSchema`)
```typescript
{
  email: z.string().email("Invalid email address."),
  password: z.string().min(1, "Password is required.")
}
```

---

### 2. User Profile Validation (`user.validation.ts`)

#### Update Profile Schema (`updateProfileSchema`)
```typescript
{
  firstName: z.string().min(2).optional(),
  lastName: z.string().min(2).optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  dateOfBirth: z.string().optional(),
  preferredContactTime: z.string().optional(),
  country: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  newsletterSubscribed: z.boolean().optional()
}
```

---

### 3. Task Creation Validation (`task.validation.ts`)

#### Create Task Schema (`createTaskSchema`)
```typescript
{
  title: z.string().min(3, "Task title must be at least 3 characters."),
  description: z.string().min(5, "Task description must be at least 5 characters."),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["pending", "in_progress", "completed"]).default("pending"),
  dueDate: z.string().optional(),
  projectId: z.string().optional(),
  userId: z.string().optional()
}
```
