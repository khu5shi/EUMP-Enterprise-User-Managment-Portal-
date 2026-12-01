'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { toast } from '@/lib/toast';
import { forgotPasswordSchema, resetPasswordSchema } from '@/lib/zodSchemas';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import PasswordInput from '@/components/shared/PasswordInput';
import { ROUTES } from '@/constants/routes';

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
};

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const step = searchParams.get('step'); // null or 'reset'
  
  const { tempEmailForVerification, isAuthenticated } = useAuthStore();
  const [linkResetToken, setLinkResetToken] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (token) {
      setLinkResetToken(token);
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  // Redirect if logged in
  useEffect(() => {
    const hasLinkToken = new URLSearchParams(window.location.hash.slice(1)).has('token');
    if (isAuthenticated && !hasLinkToken && !linkResetToken) {
      router.replace(ROUTES.DASHBOARD);
    }
  }, [isAuthenticated, linkResetToken, router]);

  // Form for phase 1: Email entry
  const {
    register: registerEmail,
    handleSubmit: handleEmailSubmit,
    formState: { errors: emailErrors, isSubmitting: isEmailSubmitting },
  } = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onChange', // Real-time validation
    defaultValues: { email: '' },
  });

  // Form for phase 2: Reset Password
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    watch,
    formState: { errors: passwordErrors, isSubmitting: isPasswordSubmitting },
  } = useForm<{ password: string; confirmPassword: string }>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onChange', // Real-time validation
    defaultValues: { password: '', confirmPassword: '' },
  });

  const watchedPassword = watch('password') || '';

  // Password strength checker helper
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, text: 'None', color: 'bg-slate-200' };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[a-z]/.test(pass)) score++;
    if (/\d/.test(pass)) score++;
    if (/[!@#$%^&*()_+\-={}\[\]|\\:;"'<>,.?/~`]/.test(pass)) score++;

    if (score <= 2) return { score, text: 'Weak', color: 'bg-red-500' };
    if (score <= 4) return { score, text: 'Moderate', color: 'bg-amber-500' };
    return { score, text: 'Strong', color: 'bg-emerald-500' };
  };

  const strength = getPasswordStrength(watchedPassword);

  const ensurePeriod = (msg: string) => msg.trim().endsWith('.') ? msg.trim() : `${msg.trim()}.`;

  const onEmailSubmit = async (data: { email: string }) => {
    setFormError(null);
    try {
      const response = await apiClient.post('/auth/forgot-password', {
        email: data.email,
      });

      toast.success(ensurePeriod(response.data.message || "If an account exists, reset instructions will be sent."));
    } catch (error: unknown) {
      const errMsg = ensurePeriod(getApiErrorMessage(error, "Failed to initiate password reset. Please try again."));
      setFormError(errMsg);
    }
  };

  const onPasswordSubmit = async (data: { password: string; confirmPassword: string }) => {
    setFormError(null);
    try {
      const response = await apiClient.post('/auth/reset-password', {
        ...(linkResetToken ? { token: linkResetToken } : {}),
        password: data.password,
        confirmPassword: data.confirmPassword,
      });

      toast.success(ensurePeriod(response.data.message || "Password updated successfully. Please login."));
      router.push(ROUTES.LOGIN);
    } catch (error: unknown) {
      const errMsg = ensurePeriod(getApiErrorMessage(error, "Failed to update password. Please try again."));
      setFormError(errMsg);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 shadow-md relative overflow-hidden">
        
        {step !== 'reset' ? (
          /* Phase 1 Form: Email Request */
          <div>
            <div className="text-center mb-8">
              <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent">
                {t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'पासवर्ड रीसेट करें' : 'Reset Password'}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'अपना ईमेल दर्ज करें, यदि खाता मौजूद है तो रीसेट लिंक भेजा जाएगा।' : 'Enter your email. If an account exists, a reset link will be sent.'}
              </p>
            </div>

            <form onSubmit={handleEmailSubmit(onEmailSubmit)} className="space-y-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.emailAddress')}</label>
                <input
                  type="text"
                  placeholder={t('auth.emailPlaceholder')}
                  className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4"
                  {...registerEmail('email')}
                />
                {emailErrors.email && <span className="text-xs text-red-500">{t(emailErrors.email.message || '')}</span>}
              </div>

              {/* Form-level Error Box (Inline) */}
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={isEmailSubmitting}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-slate-100 py-3.5 rounded-xl text-sm font-bold shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
              >
                {isEmailSubmitting
                  ? (t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'लिंक का अनुरोध किया जा रहा है...' : 'Requesting Link...')
                  : (t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'रीसेट लिंक भेजें' : 'Send Reset Link')}
              </button>

              <div className="text-center pt-2">
                <Link href={ROUTES.LOGIN} className="text-xs text-slate-650 hover:text-slate-800 underline transition-colors">
                  {t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'साइन इन पर वापस जाएं' : 'Back to Sign In'}
                </Link>
              </div>
            </form>
          </div>
        ) : (
          /* Phase 2 Form: Reset Password Setup */
          <div>
            <div className="text-center mb-8">
              <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent">
                {t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'नया पासवर्ड' : 'New Password'}
              </h2>
              <p className="mt-2 text-sm text-slate-500 font-medium">
                {t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ'
                  ? `अपने खाते के लिए एक मजबूत पासवर्ड सेट करें${tempEmailForVerification && !linkResetToken ? `: ${tempEmailForVerification}` : '.'}`
                  : `Set a strong password for ${tempEmailForVerification && !linkResetToken ? tempEmailForVerification : 'your account'}.`}
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit(onPasswordSubmit)} className="space-y-5">
              <div className="space-y-1.5">
                <PasswordInput
                  label={t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'नया पासवर्ड' : 'New Password'}
                  error={passwordErrors.password?.message ? t(passwordErrors.password.message) : undefined}
                  registration={registerPassword('password')}
                  placeholder="••••••••"
                />

                {/* Password Strength meter */}
                {watchedPassword.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                      <span>Strength: {strength.text}</span>
                      <span>{strength.score} / 5</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${strength.color}`}
                        style={{ width: `${(strength.score / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <PasswordInput
                label={t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'नए पासवर्ड की पुष्टि करें' : 'Confirm New Password'}
                error={passwordErrors.confirmPassword?.message ? t(passwordErrors.confirmPassword.message) : undefined}
                registration={registerPassword('confirmPassword')}
                placeholder="••••••••"
              />

              {/* Form-level Error Box (Inline) */}
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={isPasswordSubmitting}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-slate-100 py-3.5 rounded-xl text-sm font-bold shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
              >
                {isPasswordSubmitting
                  ? (t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'पासवर्ड अपडेट किया जा रहा है...' : 'Updating Passcode...')
                  : (t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'पासवर्ड रीसेट करें' : 'Reset Password')}
              </button>

              <div className="text-center pt-2">
                <Link href={ROUTES.LOGIN} className="text-xs text-slate-650 hover:text-slate-800 underline transition-colors">
                  {t('modals.deleteProjectConfirm') === 'परियोजना हटाएँ' ? 'रद्द करें और साइन इन करें' : 'Cancel and Sign In'}
                </Link>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
