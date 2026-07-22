# Compliance Workflows & Accessibility Standards

## DPDP Act 2023 Compliance Architecture

The Enterprise User Management Portal complies with India's **Digital Personal Data Protection (DPDP) Act 2023** regulations across data minimization, user erasure, and statutory retention.

---

### 1. Section 12(3) Right to Erasure
When a user requests account deletion via `DELETE /api/users/delete-account`:

1. **PII Anonymization:** Active user document fields are overwritten:
   - `firstName` ➔ `"Deleted"`
   - `lastName` ➔ `"User"`
   - `email` ➔ `"deleted_TIMESTAMP_email"` (Releases original email handle for re-registration)
   - `phone`, `profilePicture` ➔ Cleared / Removed from Cloudinary.
   - `isDeleted` ➔ `true`
2. **Partial Unique Index Release:** `userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } })` ensures former users can re-register with their original email without triggering MongoDB duplicate key errors.
3. **Session Revocation:** Access/Refresh JWT cookies are cleared, and active WebSocket connections are forcefully terminated via `disconnectUserSockets(userId)`.

---

### 2. Section 8(7) Statutory Audit Retention
- To fulfill statutory audit obligations, a complete PII snapshot is stored in the `ArchivedUser` collection with legal consent metadata (`dpdpConsentWithdrawn: true`).
- **Automated Purge:** `archivedUserSchema.index({ archivedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 })` automatically hard-deletes archived snapshots from MongoDB 90 days after creation.

---

## WCAG 2.1 Level AA Accessibility Standards

EUMP achieves a **91 / 100 Lighthouse Accessibility Rating**:

- **Keyboard Navigation:** Forms, modals, tabs, and interactive dropdowns support full `Tab`, `Space`, and `Enter` key triggers.
- **Color Contrast:** Text and UI elements maintain contrast ratios exceeding 4.5:1 for standard text.
- **Form Labels & ARIA:** All inputs feature explicit `<label>` bindings and live error feedback.
- **Initials Fallback Avatar:** Users without profile pictures render high-contrast initials circles (`getInitials()`).
