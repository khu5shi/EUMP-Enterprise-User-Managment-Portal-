'use client';

import React, { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global UI crash caught by Boundary:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center p-6 flex-col text-center">
      <div className="p-4 bg-red-500/10 text-red-600 rounded-2xl mb-6">
        <AlertCircle className="w-12 h-12 text-red-600" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Portal Interface Interrupted</h1>
      <p className="text-sm text-slate-600 mt-2 max-w-sm leading-relaxed">
        An unexpected client-side exception occurred in the web runtime environment.
      </p>
      <div className="flex gap-4 mt-8">
        <button
          onClick={() => reset()}
          className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl text-xs font-bold shadow-md transition-all outline-none"
        >
          Attempt Recovery
        </button>
        <button
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.href = '/dashboard';
            }
          }}
          className="bg-white border border-slate-300 text-slate-600 hover:text-slate-800 hover:bg-slate-50 px-6 py-3 rounded-xl text-xs font-bold transition-all outline-none"
        >
          Return Home
        </button>
      </div>
    </div>
  );
}
