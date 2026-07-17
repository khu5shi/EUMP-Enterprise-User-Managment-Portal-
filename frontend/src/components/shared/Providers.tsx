'use client';

import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import '@/lib/i18n';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: false,
          },
        },
      })
  );

  const { initialize, isInitialized } = useAuthStore();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await apiClient.get('/users/profile');
        initialize(response.data.data);
      } catch (error) {
        initialize(null);
      }
    };
    checkAuth();
  }, [initialize]);

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center flex-col">
        {/* Premium premium glassmorphic loader */}
        <div className="relative flex items-center justify-center">
          <div className="w-16 h-16 border-4 border-t-blue-500 border-r-transparent border-b-indigo-500 border-l-transparent rounded-full animate-spin"></div>
          <div className="absolute w-8 h-8 border-4 border-t-purple-500 border-r-transparent border-b-pink-500 border-l-transparent rounded-full animate-spin duration-1000 direction-reverse"></div>
        </div>
        <p className="mt-6 text-sm text-slate-400 font-medium tracking-wide animate-pulse">
          Initializing secure portal session...
        </p>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster richColors position="top-right" theme="light" closeButton />
    </QueryClientProvider>
  );
}
