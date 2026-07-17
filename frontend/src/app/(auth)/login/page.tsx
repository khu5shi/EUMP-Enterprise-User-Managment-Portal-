'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from '@/lib/toast';
import { loginSchema } from '@/lib/zodSchemas';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import PasswordInput from '@/components/shared/PasswordInput';
import { ROUTES } from '@/constants/routes';
import { useTranslation } from 'react-i18next';

export default function LoginPage() {
  const router = useRouter();
  const { setUser, setTempVerification, isAuthenticated } = useAuthStore();
  const [formError, setFormError] = useState<string | null>(null);
  const { t } = useTranslation();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: 'onChange', // Real-time validation on change
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  // Redirect if already logged in
  useEffect(() => {
    if (isAuthenticated) {
      router.replace(ROUTES.DASHBOARD);
    }
  }, [isAuthenticated, router]);

  const onSubmit = async (data: any) => {
    setFormError(null);
    try {
      const response = await apiClient.post('/auth/login', {
        email: data.email,
        password: data.password,
      });

      const ensurePeriod = (msg: string) => msg.trim().endsWith('.') ? msg.trim() : `${msg.trim()}.`;

      if (response.data?.data?.tempPasswordRequired) {
        toast.info("Temporary password verified. Please change your password to continue.");
        router.push(`${ROUTES.FORGOT_PASSWORD}?step=reset`);
        return;
      }

      toast.success(ensurePeriod(response.data.message || "Logged in successfully."));
      setUser(response.data.data.user);
      router.push(ROUTES.DASHBOARD);
    } catch (error: any) {
      const errData = error.response?.data;

      // Check if user is unverified using structured error code
      if (errData?.code === "USER_NOT_VERIFIED") {
        setTempVerification(data.email, 'register');

        if (errData.data?.otpExpiresAt) {
          localStorage.setItem('auth.otpExpiry', String(errData.data.otpExpiresAt));
        } else {
          localStorage.setItem('auth.otpExpiry', String(Date.now() + 30 * 1000));
        }

        router.push(ROUTES.VERIFY_OTP);
      } else {
        const errMsg = errData?.message || "Login failed. Please verify credentials.";
        setFormError(errMsg);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 shadow-md relative overflow-hidden">

        <div className="text-center mb-8 relative">
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent">
            EUMP Portal
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Please log in with your verified email credentials.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 relative">

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.emailAddress')}</label>
            <input
              type="text"
              placeholder={t('auth.emailPlaceholder')}
              className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4"
              {...register('email')}
            />
            {errors.email && <span className="text-xs text-red-500">{errors.email.message}</span>}
          </div>

          <div className="space-y-1">
            <PasswordInput
              label={t('auth.password')}
              error={errors.password?.message}
              registration={register('password')}
              placeholder={t('auth.passwordPlaceholder')}
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-slate-600 select-none">
              <input
                type="checkbox"
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 bg-white"
                {...register('rememberMe')}
              />
              <span>{t('auth.rememberMe')}</span>
            </label>
            <Link
              href={ROUTES.FORGOT_PASSWORD}
              className="text-blue-650 hover:text-blue-800 font-semibold underline transition-colors"
            >
              {t('auth.forgotPasswordLink')}
            </Link>
          </div>

          {/* Form-level Error Box (Inline) */}
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-slate-100 py-3.5 rounded-xl text-sm font-bold shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
          >
            {isSubmitting ? t('auth.authenticating') : t('auth.signIn')}
          </button>

          <div className="text-center pt-2">
            <span className="text-xs text-slate-500">
              {t('auth.dontHaveAccount')}{' '}
              <Link href={ROUTES.REGISTER} className="text-blue-600 hover:text-blue-800 font-semibold underline transition-colors">
                {t('auth.signUpLink')}
              </Link>
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
