import transporter from '../config/mailer';
import { logger } from '../utils/logger';
import { ENV } from '../config/env';

const getConfiguredFromAddress = (): string => {
  const fromAddress = ENV.SMTP_FROM || ENV.SMTP_USER;
  if (!fromAddress) {
    throw new Error('SMTP_FROM or SMTP_USER must be configured to send email.');
  }
  return `"EUMP Security" <${fromAddress}>`;
};

const getMailErrorMetadata = (error: unknown): Record<string, string | number> => {
  const metadata: Record<string, string | number> = {
    errorName: error instanceof Error ? error.name : 'UnknownError',
  };

  if (typeof error === 'object' && error !== null) {
    if ('code' in error && typeof error.code === 'string') metadata.code = error.code;
    if ('responseCode' in error && typeof error.responseCode === 'number') {
      metadata.responseCode = error.responseCode;
    }
    if ('command' in error && typeof error.command === 'string') metadata.command = error.command;
  }

  return metadata;
};

const wrapHtmlTemplate = (title: string, content: string): string => {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background-color: #f8fafc;
      margin: 0;
      padding: 0;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      background-color: #f8fafc;
      padding: 40px 0;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.025);
      border: 1px solid #e2e8f0;
    }
    .header {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
      padding: 32px;
      text-align: center;
    }
    .header h1 {
      color: #ffffff;
      margin: 0;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.025em;
    }
    .content {
      padding: 32px;
    }
    .footer {
      background-color: #f1f5f9;
      padding: 24px;
      text-align: center;
      border-top: 1px solid #e2e8f0;
    }
    .footer p {
      margin: 0;
      font-size: 12px;
      color: #64748b;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <h1>${title}</h1>
      </div>
      <div class="content">
        ${content}
      </div>
      <div class="footer">
        <p>&copy; ${new Date().getFullYear()} Enterprise User Management Portal (EUMP). All rights reserved.</p>
        <p>This is an automated security message. Please do not reply directly to this email.</p>
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();
};

export const sendOTPEmail = async (email: string, otp: string, purpose: 'register' | 'forgot_password'): Promise<void> => {
  const subject = purpose === 'register'
    ? 'Email Verification - EUMP'
    : 'Reset Password Verification - EUMP';

  const actionText = purpose === 'register'
    ? 'complete your account registration'
    : 'reset your account password';

  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">One-Time Verification Passcode</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      Please use the 6-digit passcode below to ${actionText}:
    </p>
    <div align="center" style="margin: 28px 0;">
      <div style="display: inline-block; background-color: #f1f5f9; border: 2px dashed #2563eb; color: #1e3a8a; font-size: 32px; font-weight: 800; letter-spacing: 8px; padding: 16px 36px; border-radius: 16px; font-family: monospace;">
        ${otp}
      </div>
    </div>
    <p style="margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #dc2626; font-weight: 600;">
      Please note that this passcode is valid for 60 seconds only.
    </p>
    <p style="margin: 0; font-size: 12px; color: #64748b;">
      If you did not request this verification code, please ignore this email.
    </p>
  `;

  try {
    await transporter.sendMail({
      from: getConfiguredFromAddress(),
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`OTP email successfully sent to ${email} for purpose: ${purpose}`);
  } catch (error) {
    logger.error(`Failed to send OTP email to ${email}:`, error);
    throw error;
  }
};

export const sendWelcomeEmail = async (email: string, name: string): Promise<void> => {
  const subject = 'Welcome to the EUMP Portal!';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">Welcome aboard, ${name}!</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Thank you for completing your registration on the Enterprise User Management Portal. Your account is now fully verified and activated.
    </p>
    <div align="center" style="margin: 32px 0;">
      <a href="${ENV.FRONTEND_URL}/login" style="display: inline-block; background-color: #2563eb; color: #ffffff; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 14px; box-shadow: 0 4px 6px -1px rgba(37,99,235,0.2);">Go to Dashboard</a>
    </div>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Welcome email successfully sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send welcome email to ${email}:`, error);
  }
};

export const sendPhoneVerifiedConfirmationEmail = async (email: string, phone: string): Promise<void> => {
  const subject = 'Phone Verification Successful - EUMP';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #16a34a;">Phone Verification Completed</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      Your phone number <strong>${phone}</strong> has been successfully verified on your EUMP profile.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Phone verification confirmation email sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send phone verification confirmation email to ${email}:`, error);
  }
};

export const sendPasswordChangedEmail = async (email: string): Promise<void> => {
  const subject = 'Security Alert: Password Changed';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #dc2626;">Password Updated</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      This is a security alert to confirm that the password for your EUMP account has been changed successfully.
    </p>
    <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #dc2626; font-weight: 600;">
      If you did not authorize this change, please contact the administrator immediately.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Password changed email successfully sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send password changed email to ${email}:`, error);
  }
};

export const sendEmployeeInvitationEmail = async (email: string, tempPassword: string): Promise<void> => {
  const subject = 'Invitation to join EUMP Portal';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">You have been invited!</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      An administrator has created an account for you on the Enterprise User Management Portal (EUMP).
    </p>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Here are your temporary login credentials:
    </p>
    <div style="background-color: #f1f5f9; padding: 16px; border-radius: 8px; margin-bottom: 20px; font-family: monospace; font-size: 14px; color: #334155;">
      <strong>Email:</strong> ${email}<br>
      <strong>Temporary Password:</strong> ${tempPassword}
    </div>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #dc2626; font-weight: bold;">
      Note: You will be required to change this temporary password upon your first login.
    </p>
    <div align="center" style="margin: 32px 0;">
      <a href="${ENV.FRONTEND_URL}/login" style="display: inline-block; background-color: #2563eb; color: #ffffff; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 14px; box-shadow: 0 4px 6px -1px rgba(37,99,235,0.2);">Login & Complete Setup</a>
    </div>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Employee invitation email sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send employee invitation email to ${email}:`, error);
  }
};

export const sendEmailChangedNotification = async (oldEmail: string, newEmail: string): Promise<void> => {
  const subject = 'Security Alert: Email Address Changed';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #dc2626;">Email Address Updated</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      The registered email address for your EUMP account has been changed from <strong>${oldEmail}</strong> to <strong>${newEmail}</strong>.
    </p>
    <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #dc2626; font-weight: 600;">
      If you did not authorize this change, please contact the administrator immediately.
    </p>
  `;
  try {
    const sendPromises = [oldEmail, newEmail].map(toEmail =>
      transporter.sendMail({
        from: '"EUMP Security" <noreply@eump.com>',
        to: toEmail,
        subject,
        html: wrapHtmlTemplate(subject, bodyContent),
      })
    );
    await Promise.all(sendPromises);
    logger.info(`Email change notifications sent to ${oldEmail} and ${newEmail}`);
  } catch (error) {
    logger.error(`Failed to send email change notification:`, error);
  }
};

export const sendPhoneChangedNotification = async (email: string, newPhone: string): Promise<void> => {
  const subject = 'Security Alert: Phone Number Changed';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #dc2626;">Phone Number Updated</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      The registered phone number for your EUMP account has been updated to <strong>${newPhone}</strong>.
    </p>
    <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #dc2626; font-weight: 600;">
      If you did not authorize this change, please contact the administrator immediately.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Phone change notification email sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send phone change notification email to ${email}:`, error);
  }
};

export const sendAccountBlockedEmail = async (
  email: string,
  isPermanent: boolean,
  adminContactEmail: string = 'admin@eump.com',
  adminContactPhone: string = '+91 99999 99999'
): Promise<void> => {
  const blockType = isPermanent ? 'Permanently' : 'Temporarily';
  const subject = `Security Alert: Account ${blockType} Blocked`;
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #dc2626;">Account Blocked</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      Your EUMP portal access has been <strong>${blockType.toLowerCase()} blocked</strong> by an administrator.
    </p>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      To request an unblock or for any queries, please contact the administrator:
    </p>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 8px; font-size: 13px; color: #334155; line-height: 1.6;">
      <strong>Email:</strong> ${adminContactEmail}<br>
      <strong>Phone:</strong> ${adminContactPhone}
    </div>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Account blocked email successfully sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send account blocked email to ${email}:`, error);
  }
};

export const sendAccountUnblockedEmail = async (email: string): Promise<void> => {
  const subject = 'Account Restored - EUMP';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #16a34a;">Account Access Restored</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      Your EUMP portal account access has been successfully restored. You can now log in normally.
    </p>
    <div align="center" style="margin: 32px 0;">
      <a href="${ENV.FRONTEND_URL}/login" style="display: inline-block; background-color: #16a34a; color: #ffffff; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 14px; box-shadow: 0 4px 6px -1px rgba(22,163,74,0.2);">Log In Now</a>
    </div>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Security" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Account unblocked email successfully sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send account unblocked email to ${email}:`, error);
  }
};

export const sendPasswordResetLinkEmail = async (email: string, resetLink: string): Promise<void> => {
  const subject = 'Reset Password Request';
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">Reset Your Password</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      A password reset was requested for your EUMP account. If you made this request, use the button below to choose a new password.
    </p>
    <div align="center" style="margin: 32px 0;">
      <a href="${resetLink}" style="display: inline-block; background-color: #2563eb; color: #ffffff; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 14px; box-shadow: 0 4px 6px -1px rgba(37,99,235,0.2);">Reset Password</a>
    </div>
    <p style="margin: 0; font-size: 12px; color: #64748b;">
      Note: This link will expire in 15 minutes.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: getConfiguredFromAddress(),
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info('Password reset link email accepted by the configured mail transport.');
  } catch (error) {
    logger.error('Failed to send password reset link email.', getMailErrorMetadata(error));
    throw error;
  }
};

export const sendEmployeeProjectNotificationEmail = async (
  email: string,
  projectName: string,
  action: 'added' | 'removed'
): Promise<void> => {
  const subject = `Project Update: You have been ${action === 'added' ? 'assigned to' : 'removed from'} project "${projectName}"`;
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">Project Update</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      You have been <strong>${action === 'added' ? 'added to' : 'removed from'}</strong> the project <strong>"${projectName}"</strong> by an administrator.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Portal" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Project notification email successfully sent to ${email} for action: ${action}`);
  } catch (error) {
    logger.error(`Failed to send project notification email to ${email}:`, error);
  }
};

export const sendEmployeeRoleChangeNotificationEmail = async (
  email: string,
  newRole: string
): Promise<void> => {
  const subject = `Account Role Update`;
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">Role Changed</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      Your account role on the EUMP Portal has been updated to <strong>"${newRole}"</strong>.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Portal" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Role change notification email successfully sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send role change notification email to ${email}:`, error);
  }
};

export const sendEmployeeTaskNotificationEmail = async (
  email: string,
  taskTitle: string,
  action: 'assigned' | 'reassigned' | 'removed' | 'updated'
): Promise<void> => {
  const subject = `Task Update: Task "${taskTitle}" ${action}`;
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">Task Assignment Update</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      The task <strong>"${taskTitle}"</strong> has been <strong>${action}</strong> ${action === 'assigned' || action === 'reassigned' ? 'to' : 'from'} you by an administrator.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Portal" <noreply@eump.com>',
      to: email,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Task assignment notification email successfully sent to ${email} for action: ${action}`);
  } catch (error) {
    logger.error(`Failed to send task assignment notification email to ${email}:`, error);
  }
};

export const sendAdminTaskStatusNotificationEmail = async (
  adminEmail: string,
  employeeName: string,
  taskTitle: string,
  newStatus: string
): Promise<void> => {
  const subject = `Task Status Update: "${taskTitle}" by ${employeeName}`;
  const bodyContent = `
    <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #0f172a;">Task Status Updated</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
      Hello,<br><br>
      Employee <strong>${employeeName}</strong> has updated the status of task <strong>"${taskTitle}"</strong> to <strong>"${newStatus}"</strong>.
    </p>
  `;
  try {
    await transporter.sendMail({
      from: '"EUMP Portal" <noreply@eump.com>',
      to: adminEmail,
      subject,
      html: wrapHtmlTemplate(subject, bodyContent),
    });
    logger.info(`Admin notification email successfully sent to ${adminEmail}`);
  } catch (error) {
    logger.error(`Failed to send task update email to admin ${adminEmail}:`, error);
  }
};
