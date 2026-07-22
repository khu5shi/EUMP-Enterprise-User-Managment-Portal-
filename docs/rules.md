# Coding Rules & AI Guardrails

## 1. Coding Style & Conventions
* **TypeScript Strictness:** Always enable strict type checks. Explicitly type all function signatures, parameters, and return types. `any` is forbidden unless strictly unavoidable and justified with an inline comment.
* **Layered Architecture Pattern:** Enforce strict separation of concerns:
  `Route Definition -> Zod Validation -> Controller -> Service Layer -> Mongoose Model`
  Business logic must reside inside **Services**, never directly in Controllers.
* **Centralized Constants:** Never hardcode strings, route paths, HTTP status codes, or error messages in code. Import them from `src/constants/` (`statusCodes.ts`, `messages.ts`, `routes.ts`).
* **Async Error Handling:** Wrap all controller route handlers with standard `asyncHandler` or centralized try-catch blocks delegating to the global error middleware (`ApiError`).

---

## 2. Strict AI Agent Guardrails

### MUST DO
* Verify existing codebase files before adding or editing any imports or signatures.
* Ensure all user-facing strings end with proper punctuation (period `.`) and use polite tone.
* Use `memoryStorage()` for file handling and upload buffers directly to Cloudinary.
* Pass credentials via httpOnly cookies (`credentials: true` in Axios and CORS).

### MUST NOT DO (Forbidden Patterns)
* **NEVER store JWTs in local Client Storage:** Do not use `localStorage` or `sessionStorage` for tokens under any circumstances.
* **NEVER hardcode secrets:** Do not write passwords, DB URIs, JWT keys, or SMTP passwords into source code. Always reference `process.env`.
* **NEVER store uploaded files on local server disk:** Do not save uploaded files to local disk paths or server temporary directories (`/tmp`, `./uploads`).
* **NEVER mutate global states directly:** Keep transient UI states inside local components or Zustand stores.
* **NEVER bypass sanitization middleware:** Do not bypass XSS or Mongo Sanitization on incoming request payloads.

---

## 3. Pre-Commit / Pre-PR Checklist
- [ ] Code compiles without TypeScript errors (`npm run build` in both frontend and backend).
- [ ] No `any` types introduced without documented justification.
- [ ] No hardcoded user-facing strings or secret keys present in code changes.
- [ ] All new backend routes are protected with appropriate security and validation middleware.
- [ ] All new files have proper naming conventions (`kebab-case` routes, `camelCase` modules, `PascalCase` React components).
- [ ] Documentation updated if new endpoints or models were introduced.
