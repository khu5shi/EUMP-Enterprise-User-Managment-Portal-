'use client';

import React from 'react';
import Link from 'next/link';
import { HelpCircle } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center p-6 flex-col text-center">
      <div className="p-4 bg-white border border-slate-200 text-slate-500 rounded-2xl mb-6 shadow-sm">
        <HelpCircle className="w-12 h-12" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Page Not Found</h1>
      <p className="text-sm text-slate-600 mt-2 max-w-sm leading-relaxed">
        The resource you are looking for does not exist or has been relocated to another secure server registry.
      </p>
      <Link
        href={ROUTES.DASHBOARD}
        className="mt-8 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl text-xs font-bold shadow-md transition-all outline-none"
      >
        Go to Dashboard
      </Link>
    </div>
  );
}
