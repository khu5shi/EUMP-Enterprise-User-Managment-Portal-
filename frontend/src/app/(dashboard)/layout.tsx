'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { ROUTES } from '@/constants/routes';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import apiClient from '@/lib/axios';
import { toast } from '@/lib/toast';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5001';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, setTempVerification, logout } = useAuthStore();

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace(ROUTES.LOGIN);
    }
  }, [isAuthenticated, isInitialized, router]);

  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['polling', 'websocket'],
    });

    socket.on('connect', () => {
      console.log('Socket.io connected successfully');
    });

    socket.on('force-logout', (data: { reason: string; adminEmail?: string; adminPhone?: string }) => {
      const formattedReason = data.reason.replace('_', ' ');
      toast.error(`Your account has been ${formattedReason}.`);
      
      // Clear local auth states
      logout();
      
      const params = new URLSearchParams();
      if (data.adminEmail) params.set('adminEmail', data.adminEmail);
      if (data.adminPhone) params.set('adminPhone', data.adminPhone);
      params.set('reason', data.reason);
      
      socket.disconnect();
      window.location.href = `/blocked?${params.toString()}`;
    });

    socket.on('unblocked', () => {
      toast.success("Your account has been unblocked by an administrator. Please log in again.");
    });

    socket.on('connect_error', (err: any) => {
      console.error('Socket connection error:', err);
      if (
        err.message?.includes('Access denied') || 
        err.message?.includes('blocked') || 
        err.message?.includes('Invalid session')
      ) {
        logout();
        window.location.href = '/blocked?reason=blocked';
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, user, logout]);

  if (!isAuthenticated) {
    return null; // Avoid UI flash of protected screen elements
  }

  // Determine restricted mode banner message and actions
  let bannerMessage = '';
  let bannerActionText = '';
  let bannerAction: (() => void) | null = null;

  if (user) {
    if (user.role === 'employee') {
      if (!user.profileCompleted && user.employeeStatus === 'pending_profile') {
        bannerMessage = 'Restricted Mode: Please complete your profile details to unlock full access.';
        bannerActionText = 'Complete Profile';
        bannerAction = () => {
          router.push(`${ROUTES.DASHBOARD}?openProfile=true`);
        };
      }
    } else {
      if (!user.isVerified) {
        bannerMessage = 'Restricted Mode: Please verify your email address to continue.';
        bannerActionText = 'Verify Email';
        bannerAction = async () => {
          try {
            const response = await apiClient.post('/auth/resend-otp', {
              email: user.email,
              purpose: 'register',
            });
            toast.success("Verification code sent to your email.");
            setTempVerification(user.email, 'register');
            if (response.data.data?.otpExpiresAt) {
              localStorage.setItem('auth.otpExpiry', String(response.data.data.otpExpiresAt));
            } else {
              localStorage.setItem('auth.otpExpiry', String(Date.now() + 60 * 1000));
            }
            router.push(ROUTES.VERIFY_OTP);
          } catch (err: any) {
            toast.error(err.response?.data?.message || "Failed to trigger email verification.");
          }
        };
      } else if (!user.isPhoneVerified) {
        bannerMessage = 'Restricted Mode: Please verify your phone number to continue.';
        bannerActionText = 'Verify Phone';
        bannerAction = async () => {
          try {
            const response = await apiClient.post('/auth/resend-phone-otp');
            toast.success("Verification code sent to your phone via SMS.");
            if (response.data.data?.otpExpiresAt) {
              localStorage.setItem('auth.phoneOtpExpiry', String(response.data.data.otpExpiresAt));
            } else {
              localStorage.setItem('auth.phoneOtpExpiry', String(Date.now() + 60 * 1000));
            }
            router.push(ROUTES.VERIFY_PHONE);
          } catch (err: any) {
            toast.error(err.response?.data?.message || "Failed to trigger phone verification.");
          }
        };
      }
    }
  }

  return (
    <div className="h-screen overflow-hidden bg-[#f4f5f7] text-slate-800 flex flex-col">
      <Navbar />
      {bannerMessage && (
        <div className="bg-amber-500 text-slate-900 px-6 py-3 flex items-center justify-between text-xs font-bold shadow-md select-none border-b border-amber-600">
          <span className="flex items-center gap-2">
            <svg className="w-5 h-5 text-slate-900 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {bannerMessage}
          </span>
          {bannerAction && (
            <button
              onClick={bannerAction}
              className="bg-slate-900 hover:bg-slate-800 text-amber-500 px-4 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide transition-all shadow-sm shrink-0"
            >
              {bannerActionText}
            </button>
          )}
        </div>
      )}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#f4f5f7]">
          {children}
        </main>
      </div>
    </div>
  );
}
