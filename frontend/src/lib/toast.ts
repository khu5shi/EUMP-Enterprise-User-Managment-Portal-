import { toast as sonnerToast } from 'sonner';
import i18n from '@/lib/i18n';

const getTranslation = (message: any): any => {
  if (typeof message !== 'string') return message;
  
  const cleanMsg = message.trim().replace(/\.$/, "");
  
  const map: Record<string, string> = {
    // VerifiableField.tsx
    "Verification code sent to your email": "toast.otpSentEmail",
    "Verification code sent to your phone": "toast.otpSentPhone",
    "Email verified successfully": "toast.emailVerified",
    "Phone verified successfully": "toast.phoneVerified",
    
    // ProfileModal.tsx
    "Profile updated successfully": "toast.profileUpdated",
    "Profile picture updated": "toast.profilePicUpdated",
    "Profile picture removed": "toast.profilePicRemoved",
    "Personal data exported successfully": "toast.dataExported",
    "Failed to export personal data": "toast.dataExportFailed",
    "Account successfully deleted": "toast.accountDeleted",
    "Failed to delete account. Please try again": "toast.accountDeleteFailed",
    "Verification code sent to your registered phone": "toast.otpSentRegisteredPhone",
    "Phone verified. Please enter your new email": "toast.phoneVerifiedEnterEmail",
    "Verification OTP sent to new email address": "toast.otpSentNewEmail",
    "Email address updated successfully!": "toast.emailUpdated",
    "Verification code sent to your registered email": "toast.otpSentRegisteredEmail",
    "Email verified. Please enter your new phone number": "toast.emailVerifiedEnterPhone",
    "Verification OTP sent to new phone number": "toast.otpSentNewPhone",
    "Phone number updated successfully!": "toast.phoneUpdated",
    
    // ImageUpload.tsx
    "Please choose a smaller file, maximum size allowed is 2MB": "toast.imageSizeError",
    
    // Navbar.tsx
    "Successfully logged out": "toast.loggedOut",
    
    // layout.tsx
    "Your account has been blocked": "toast.accountBlocked",
    "Your account has been temporary_blocked": "toast.accountTempBlocked",
    "Your account has been unblocked by an administrator. Please log in again": "toast.accountUnblocked",
    "Failed to trigger email verification": "toast.verificationEmailFailed",
    "Verification code sent to your phone via SMS": "toast.verificationPhoneSent",
    "Failed to trigger phone verification": "toast.verificationPhoneFailed",
    
    // dashboard/page.tsx
    "Task created successfully": "toast.taskCreated",
    "Task updated successfully": "toast.taskUpdated",
    "Failed to update task": "toast.taskUpdateFailed",
    "Task deleted successfully": "toast.taskDeleted",
    "Failed to delete task": "toast.taskDeleteFailed",
    "Project created successfully": "toast.projectCreated",
    "Failed to create project": "toast.projectCreateFailed",
    "Project deleted successfully": "toast.projectDeleted",
    "Failed to delete project": "toast.projectDeleteFailed",
    "Employee invited successfully": "toast.employeeInvited",
    "Employee status updated": "toast.employeeStatusUpdated",
    "Failed to update employee status": "toast.employeeStatusUpdateFailed",
    "Employee record removed": "toast.employeeDeleted",
    "Failed to delete employee": "toast.employeeDeleteFailed",
    "Password reset link sent to employee": "toast.passwordResetSent",
    "Failed to trigger password recovery": "toast.passwordResetFailed",
    "Please enter a project name": "toast.projectNameRequired",
    
    // forgot-password/page.tsx
    "Reset password code sent": "toast.resetCodeSent",
    "Password updated successfully. Please login": "toast.passwordUpdatedLogin",
    
    // verify-otp/page.tsx
    "No verification context found. Redirecting to login": "toast.noVerificationContext",
    "OTP verified. Please reset your password": "toast.otpVerifiedResetPassword",
    "A new OTP code has been sent": "toast.otpResent",
    
    // verify-phone/page.tsx
    "Please log in to verify your phone number": "toast.loginToVerifyPhone"
  };

  const matchedKey = map[cleanMsg];
  if (matchedKey && i18n.exists(matchedKey)) {
    return i18n.t(matchedKey);
  }
  
  return message;
};

const ensurePoliteFormat = (msg: any): any => {
  if (typeof msg !== 'string') return msg;
  let trimmed = msg.trim().replace(/[!]+$/, '');
  if (!trimmed) return msg;

  if (!/^please\b/i.test(trimmed)) {
    const firstCharLower = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
    trimmed = `Please ${firstCharLower}`;
  } else {
    trimmed = trimmed.replace(/^please\b/i, 'Please');
  }

  if (!trimmed.endsWith('.')) {
    trimmed = `${trimmed}.`;
  }
  return trimmed;
};

export const toast = {
  success: (message: any, options?: any) => sonnerToast.success(ensurePoliteFormat(getTranslation(message)), options),
  error: (message: any, options?: any) => sonnerToast.error(ensurePoliteFormat(getTranslation(message)), options),
  info: (message: any, options?: any) => sonnerToast.info(ensurePoliteFormat(getTranslation(message)), options),
  warning: (message: any, options?: any) => sonnerToast.warning(ensurePoliteFormat(getTranslation(message)), options),
  message: (message: any, options?: any) => sonnerToast.message(ensurePoliteFormat(getTranslation(message)), options),
};
