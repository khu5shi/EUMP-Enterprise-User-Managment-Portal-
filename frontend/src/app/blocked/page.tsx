'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/constants/routes';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/lib/toast';
import { useTranslation } from 'react-i18next';

export default function BlockedPage() {
  const router = useRouter();
  const { logout } = useAuthStore();
  const { t } = useTranslation();

  const handleBackToLogin = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (err) {
      // ignore
    }
    logout();
    router.replace(ROUTES.LOGIN);
  };

  return (
    <div className="min-h-screen bg-slate-55 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-8 shadow-xl text-center relative overflow-hidden">
        {/* Visual Header */}
        <div className="mb-6 flex justify-center">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center text-red-600 animate-pulse">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
        </div>

        <h1 className="text-3xl font-extrabold text-slate-850 tracking-tight bg-gradient-to-r from-red-600 to-rose-600 bg-clip-text text-transparent mb-3">
          {t('blocked.title')}
        </h1>
        
        <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-6">
          {t('blocked.message')}
        </p>

        {/* Administrator Contact Box */}
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 text-left mb-8 space-y-4 max-w-md mx-auto">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2">
            {t('blocked.adminContacts')}
          </h3>
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-slate-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <div>
              <p className="text-xs font-medium text-slate-400">{t('blocked.supportEmail')}</p>
              <a href="mailto:admin@eump.com" className="text-sm font-semibold text-blue-600 hover:underline">
                admin@eump.com
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-slate-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
            <div>
              <p className="text-xs font-medium text-slate-400">{t('blocked.supportPhone')}</p>
              <p className="text-sm font-semibold text-slate-700">
                +91 99999 99999
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={handleBackToLogin}
          className="bg-slate-800 hover:bg-slate-700 text-slate-100 px-6 py-3 rounded-xl text-sm font-bold shadow-md transition-all outline-none"
        >
          {t('blocked.returnToLogin')}
        </button>
      </div>
    </div>
  );
}
