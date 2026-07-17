# RULES.md — EUMP Codebase Constraints & AI Behavioral Guardrails

## 1. AI Agent Behavioral Guardrails
- **No Silent Scope Creep:** Only do what is explicitly asked in the current prompt. Nothing else. If a fix seems to require touching unrelated code, STOP and ask first.
- **No Structural Changes Without Permission:** Never rename, move, delete, or reorganize files/folders unless the user explicitly says so in that exact message. Never change project architecture (e.g. tenant model, auth flow, i18n placement, state management library) without being told to.
- **Security & Validation Protected Zones:** Never remove, weaken, or "simplify" validation logic (email, phone, name, password, schema-level Mongoose validators) unless explicitly instructed. Never remove or weaken XSS/CSRF protection, sanitization, rate limiting, or auth/session logic. Any DPDP/compliance-related code (consent flags, data export, soft-delete, archival, admin deletion guard) is protected — do not touch without explicit instruction.
- **One Task at a Time:** Do not bundle multiple unrelated fixes into a single change. After each discrete change, summarize exactly what was modified and why, in plain language, before proceeding further.
- **Show Before You Do:** For any non-trivial or destructive change, list the affected files first and wait for confirmation before editing. When unsure about intent, ask a clarifying question instead of guessing.
- **No Unrequested "Improvements":** Do not upgrade dependencies, reformat code, rename variables, or apply personal style preferences unless asked.
- **Preserve Working Features:** If a feature currently works, it must still work after your change, unless the task explicitly says to change that feature.
- **When in Doubt — Stop and Ask:** Ambiguity is not permission to improvise. Ask the user.

## 2. Codebase & Architectural Constraints

### Code Style Rules
- **Naming Conventions:** Use camelCase for variables and function names, PascalCase for React components and Mongoose models, and kebab-case for file names when naming assets.
- **Formatting:** Keep indentation consistent. Follow standard TypeScript syntax guidelines.

### Architecture Rules
- **Business Logic Separation:** Core business logic lives inside backend services (`backend/src/services/`). Controllers only parse inputs, validate them, call services, and wrap API responses.
- **No Direct DB Calls in Controllers:** Always route database requests through service layers.

### Design Rules
- **Component Reuse:** Do not create a new input, button, select, or verifiable field from scratch. Always refer to [DESIGN.md](file:///c:/Users/Admin/Desktop/Project/project-docs/DESIGN.md) and reuse shared components under `frontend/src/components/shared/`.
- **Theme Consistency:** Stick strictly to CSS theme variables and Tailwind v4 configurations. Do not introduce raw hex values in individual component classes.

### Security Rules
- **Input Sanitization:** Every endpoint must use the `xssSanitizer` middleware to prevent XSS injection. No Nosql injection should pass (handled by `mongoSanitize`).
- **Token Storage:** Authentication tokens must be stored strictly in HTTP-only, secure, sameSite: 'lax' cookies. Never write them to LocalStorage/SessionStorage.
- **CSRF:** All mutating routes (POST, PUT, DELETE) must pass CSRF validation.
