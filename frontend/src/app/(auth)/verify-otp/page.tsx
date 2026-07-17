'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import { ROUTES } from '@/constants/routes';

const ensurePeriod = (msg: string) => {
  if (!msg) return '';
  const trimmed = msg.trim();
  return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
};

export default function VerifyOtpPage() {
  const router = useRouter();
  const { 
    tempEmailForVerification, 
    tempPurposeForVerification, 
    setTempVerification,
    clearTempVerification,
    setUser,
    isAuthenticated
  } = useAuthStore();

  const [otp, setOtp] = useState<string[]>(new Array(6).fill(''));
  const [timer, setTimer] = useState(60); // 60 seconds
  const [canResend, setCanResend] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  // Restore verification context and sync timer from localStorage on mount
  useEffect(() => {
    const localEmail = localStorage.getItem('auth.tempEmail');
    const localPurpose = localStorage.getItem('auth.tempPurpose') as any;
    if (localEmail && localPurpose) {
      setTempVerification(localEmail, localPurpose);
    }

    const localExpiry = localStorage.getItem('auth.otpExpiry');
    let expiryTime = localExpiry ? parseInt(localExpiry, 10) : 0;
    const now = Date.now();

    if (!expiryTime || expiryTime <= now) {
      expiryTime = now + 60 * 1000;
      localStorage.setItem('auth.otpExpiry', String(expiryTime));
    }

    const remainingSeconds = Math.max(0, Math.floor((expiryTime - now) / 1000));
    setTimer(remainingSeconds);
    if (remainingSeconds <= 0) {
      setCanResend(true);
    }
    setIsMounted(true);
  }, [setTempVerification]);

  // Redirect if authenticated or if no verification context exists
  useEffect(() => {
    if (!isMounted) return;

    if (isAuthenticated) {
      router.replace(ROUTES.DASHBOARD);
      return;
    }
    if (!tempEmailForVerification) {
      toast.error(ensurePeriod("No verification context found. Redirecting to login."));
      router.replace(ROUTES.LOGIN);
    }
  }, [isAuthenticated, tempEmailForVerification, isMounted, router]);

  // Countdown timer effect
  useEffect(() => {
    if (!isMounted) return;
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer, isMounted]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleChange = (val: string, index: number) => {
    if (val && !/^\d$/.test(val)) return;

    const newOtp = [...otp];
    newOtp[index] = val;
    setOtp(newOtp);
    setFormError(null);

    // Auto advance focus
    if (val && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      setFormError(null);
      if (!otp[index] && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
        inputsRef.current[index - 1]?.focus();
      } else {
        const newOtp = [...otp];
        newOtp[index] = '';
        setOtp(newOtp);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text');
    if (!/^\d{6}$/.test(pastedData)) {
      setFormError("Please paste a valid 6-digit numeric OTP.");
      return;
    }

    const newOtp = pastedData.split('');
    setOtp(newOtp);
    setFormError(null);
    inputsRef.current[5]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      setFormError("Please enter a valid 6-digit code.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (tempPurposeForVerification === 'register') {
        const response = await apiClient.post('/auth/verify-otp', {
          email: tempEmailForVerification,
          otp: otpCode,
          purpose: 'register',
        });
        
        toast.success(ensurePeriod(response.data.message || "Email verified successfully."));
        setUser(response.data.data.user);
        clearTempVerification();
        localStorage.removeItem('auth.registrationDetails'); // Success! Clear the cached input fields
        router.push(ROUTES.DASHBOARD);
      } else if (tempPurposeForVerification === 'forgot_password') {
        const response = await apiClient.post('/auth/verify-reset-otp', {
          email: tempEmailForVerification,
          otp: otpCode,
          purpose: 'forgot_password',
        });
        
        toast.success(ensurePeriod(response.data.message || "OTP verified. Please reset your password."));
        router.push(ROUTES.FORGOT_PASSWORD + '?step=reset');
      }
    } catch (error: any) {
      const errMsg = ensurePeriod(error.response?.data?.message || "Verification failed. Please try again.");
      setFormError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    setFormError(null);
    try {
      const response = await apiClient.post('/auth/resend-otp', {
        email: tempEmailForVerification,
        purpose: tempPurposeForVerification,
      });
      
      toast.success(ensurePeriod(response.data.message || "A new OTP code has been sent."));
      
      const newExpiry = response.data.data?.otpExpiresAt || (Date.now() + 60 * 1000);
      localStorage.setItem('auth.otpExpiry', String(newExpiry));
      const remaining = Math.max(0, Math.floor((newExpiry - Date.now()) / 1000));
      
      setTimer(remaining);
      setCanResend(false);
      setOtp(new Array(6).fill(''));
      inputsRef.current[0]?.focus();
    } catch (error: any) {
      const errMsg = ensurePeriod(error.response?.data?.message || "Resend failed. Please try again.");
      setFormError(errMsg);
    }
  };

  if (!isMounted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-8 shadow-md relative overflow-hidden">
        
        <div className="text-center mb-8 relative">
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent">
            Verify Your Email
          </h2>
          <p className="mt-3 text-sm text-slate-500 leading-relaxed">
            We have sent a security verification code to <span className="text-slate-800 font-semibold">{tempEmailForVerification}</span>.
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-6 relative">
          {/* 6 Digit Input Group */}
          <div className="flex justify-between gap-2.5">
            {otp.map((digit, idx) => (
              <input
                key={idx}
                type="text"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(e.target.value, idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                onPaste={idx === 0 ? handlePaste : undefined}
                ref={(el) => {
                  inputsRef.current[idx] = el;
                }}
                className="w-12 h-14 text-center bg-white border border-slate-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/20 text-slate-800 text-xl font-bold rounded-xl outline-none transition-all"
              />
            ))}
          </div>

          {/* Expiry Timer */}
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span className="flex items-center gap-1.5 font-semibold text-slate-500">
              Code expires in:{' '}
              <span className={`font-bold ${timer < 60 ? 'text-red-600 animate-pulse' : 'text-slate-700'}`}>
                {formatTime(timer)}
              </span>
            </span>
            <button
              type="button"
              disabled={!canResend}
              onClick={handleResend}
              className="text-blue-600 hover:text-blue-800 font-bold underline transition-colors disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
            >
              Resend OTP
            </button>
          </div>

          {/* Form-level Error Box (Inline) */}
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || otp.some((d) => !d)}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-slate-100 py-3.5 rounded-xl text-sm font-bold shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
          >
            {isSubmitting ? 'Authenticating...' : 'Verify Passcode'}
          </button>

          <div className="flex flex-col gap-2.5 text-center pt-2 font-semibold">
            {tempPurposeForVerification === 'register' && (
              <button
                type="button"
                onClick={() => router.push(ROUTES.REGISTER)}
                className="text-xs text-blue-600 hover:text-blue-800 underline transition-colors"
              >
                Back to Registration Form
              </button>
            )}
            <Link
              href={ROUTES.LOGIN}
              onClick={() => {
                clearTempVerification();
                localStorage.removeItem('auth.registrationDetails');
              }}
              className="text-xs text-slate-600 hover:text-slate-800 underline transition-colors"
            >
              Back to Sign In
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
