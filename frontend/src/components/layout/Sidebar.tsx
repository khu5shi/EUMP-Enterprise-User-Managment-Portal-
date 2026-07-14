'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function Sidebar() {
  const pathname = usePathname();

  const links = [
    { name: 'Dashboard', href: ROUTES.DASHBOARD, icon: LayoutGrid },
  ];

  return (
    <aside className="w-16 sm:w-64 bg-white border-r border-slate-200 flex flex-col justify-between py-6 px-3 sm:px-4 z-30 shrink-0">
      <div className="space-y-2 text-left">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href;

          return (
            <Link
              key={link.name}
              href={link.href}
              className={`flex items-center gap-3.5 px-3 py-3 rounded-xl transition-all font-semibold text-xs outline-none ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="hidden sm:inline">{link.name}</span>
            </Link>
          );
        })}
      </div>
      <div className="hidden sm:block p-4 border border-slate-200 rounded-xl bg-slate-50 text-center">
        <p className="text-[10px] text-slate-450 font-bold tracking-wider uppercase">Portal Version</p>
        <p className="text-xs text-slate-600 font-semibold mt-1">v1.0.0-enterprise</p>
      </div>
    </aside>
  );
}
