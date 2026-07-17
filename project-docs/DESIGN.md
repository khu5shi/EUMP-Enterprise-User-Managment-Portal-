# DESIGN SYSTEM

## Color Palette
The theme is built using CSS variables mapping to Tailwind v4 colors:
- **Background:** `--background` (`#f8fafc` - Slate 50) — Main body background.
- **Foreground:** `--foreground` (`#0f172a` - Slate 900) — Main body text.
- **Primary / Actions:** `from-blue-600 to-indigo-600` — Used for main action buttons, gradients, links, and high-priority focuses.
- **Success:** `text-green-600` / `bg-green-50` — Success status, successful OTP indicators.
- **Error:** `text-red-500` / `bg-red-50` — Validations, error messages, warning boundaries.
- **Borders / Dividers:** `border-slate-300` — Input fields, container division lines.
- **Card Background:** `#ffffff` (White) — Card grids, modals, form wrappers.

## Typography
- **Font Family:** Inherits system default sans-serif font stack (Inter, system-ui, sans-serif) configured at the root.
- **Scale:**
  - H1: `text-2xl` / `text-3xl` for page headers.
  - Body: `text-sm` / `text-base` for standard readability.
  - Small / Captions: `text-xs` for helpers, labels, and status badges.
- **Font Weights:** `font-semibold` or `font-bold` for headings, `font-medium` or `font-normal` for body content.

## Spacing & Layout
- **Spacing Scale:** Built on a standard 4px/8px grid system via Tailwind padding/margin utilities (e.g., `p-2` (8px), `p-4` (16px), `p-6` (24px)).
- **Grid Layout:** standard responsive grid layout with `grid-cols-1 sm:grid-cols-2 md:grid-cols-3` configurations.
- **Breakpoints:** Responsive rules follow standard mobile (`sm`), tablet (`md`), and desktop (`lg`/`xl`) breakpoints.

## Reusable Components
These components are located in the [frontend/src/components/shared](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared) directory:

### ConfirmModal
- **Path:** [ConfirmModal.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/ConfirmModal.tsx)
- **Props:** `isOpen`, `title`, `message`, `onConfirm`, `onCancel`, `isSubmitting`
- **Use case:** Guarantees confirmation safeguards on critical actions (like Logout, block status, etc.).

### ImageUpload
- **Path:** [ImageUpload.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/ImageUpload.tsx)
- **Props:** `value`, `onChange`, `onDelete`, `maxSizeMB`
- **Use case:** Profile picture upload using Drag-and-Drop file uploads (Multer fail-fast checked).

### PasswordInput
- **Path:** [PasswordInput.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/PasswordInput.tsx)
- **Props:** `label`, `error`, `registration`, `placeholder`
- **Use case:** Input field with show/hide eye icon toggle.

### PhoneInput
- **Path:** [PhoneInput.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/PhoneInput.tsx)
- **Props:** `value`, `onChange`, `error`, `placeholder`, `disabled`
- **Use case:** Phone input selection combined with country flag code picker.

### ProfileModal
- **Path:** [ProfileModal.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/ProfileModal.tsx)
- **Props:** `isOpen`, `onClose`, `user`
- **Use case:** Dialog modal to show user profiles and execute updates.

### SearchableSelect
- **Path:** [SearchableSelect.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/SearchableSelect.tsx)
- **Props:** `label`, `placeholder`, `options`, `value`, `onChange`, `error`, `disabled`
- **Use case:** Dropdown select equipped with list search. Used for Country, State, and City cascading selections.

### VerifiableField
- **Path:** [VerifiableField.tsx](file:///c:/Users/Admin/Desktop/Project/frontend/src/components/shared/VerifiableField.tsx)
- **Props:** `label`, `type`, `value`, `onChange`, `onVerifiedStateChange`, `sendOtpEndpoint`, `verifyOtpEndpoint`, `placeholder`, `sendOtpExtraParams`, `disabled`, `onSendOtp`
- **Use case:** Input fields requiring OTP confirmation (e.g. Email and Phone during pre-registration step). Includes custom verification status.

## Icons
- **Icon Library:** Lucide React (`lucide-react`) is used across the entire dashboard, navigation bar, and settings.
