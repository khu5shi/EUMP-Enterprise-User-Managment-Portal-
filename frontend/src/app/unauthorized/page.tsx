'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center p-6 flex-col text-center">
      <div className="p-4 bg-red-500/10 text-red-600 rounded-2xl mb-6 animate-bounce">
        <ShieldAlert className="w-12 h-12 text-red-600" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Access Denied</h1>
      <p className="text-sm text-slate-600 mt-2 max-w-sm leading-relaxed">
        You do not have active permission to view this resource. Please sign in with an authorized corporate account.
      </p>
      <Link
        href={ROUTES.LOGIN}
        className="mt-8 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl text-xs font-bold shadow-md transition-all outline-none"
      >
        Return to Login
      </Link>
    </div>
  );
}
