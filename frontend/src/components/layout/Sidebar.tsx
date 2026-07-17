'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutGrid,
  UserPlus,
  LineChart,
  FolderPlus,
  CheckSquare,
  BarChart3,
  Settings,
  ClipboardList
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuthStore } from '@/store/authStore';
import { useTranslation } from 'react-i18next';

export default function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams?.get('tab') || 'dashboard';
  const { user } = useAuthStore();
  const { t } = useTranslation();

  const getLinks = () => {
    if (!user) return [];

    if (user.role === 'admin') {
      return [
        { name: t('sidebar.dashboard'), id: 'dashboard', href: ROUTES.DASHBOARD, icon: LayoutGrid },
        { name: t('sidebar.addEmployee'), id: 'add-employee', href: `${ROUTES.DASHBOARD}?tab=add-employee`, icon: UserPlus },
        { name: t('sidebar.employeeAnalytics'), id: 'employee-analytics', href: `${ROUTES.DASHBOARD}?tab=employee-analytics`, icon: LineChart },
        { name: t('sidebar.addProject'), id: 'add-project', href: `${ROUTES.DASHBOARD}?tab=add-project`, icon: FolderPlus },
        { name: t('sidebar.taskManagement'), id: 'task-management', href: `${ROUTES.DASHBOARD}?tab=task-management`, icon: CheckSquare },
        { name: t('sidebar.analytics'), id: 'analytics', href: `${ROUTES.DASHBOARD}?tab=analytics`, icon: BarChart3 },
        { name: t('sidebar.settings'), id: 'settings', href: `${ROUTES.DASHBOARD}?tab=settings`, icon: Settings },
      ];
    } else {
      return [
        { name: t('sidebar.dashboard'), id: 'dashboard', href: ROUTES.DASHBOARD, icon: LayoutGrid },
        { name: t('sidebar.myTasks'), id: 'my-tasks', href: `${ROUTES.DASHBOARD}?tab=my-tasks`, icon: ClipboardList },
        { name: t('sidebar.settings'), id: 'settings', href: `${ROUTES.DASHBOARD}?tab=settings`, icon: Settings },
      ];
    }
  };

  const links = getLinks();

  return (
    <aside className="w-16 sm:w-64 bg-white border-r border-slate-200 flex flex-col justify-between py-6 px-3 sm:px-4 z-30 shrink-0" aria-label="Sidebar Navigation">
      <div className="space-y-2 text-left">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href || (pathname === ROUTES.DASHBOARD && currentTab === link.id);

          return (
            <Link
              key={link.id}
              href={link.href}
              className={`flex items-center gap-3.5 px-3 py-3 rounded-xl transition-all font-semibold text-xs outline-none focus:ring-2 focus:ring-blue-500 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="hidden sm:inline">{link.name}</span>
            </Link>
          );
        })}
      </div>
      <div className="hidden sm:block p-4 border border-slate-200 rounded-xl bg-slate-50 text-center">
        <p className="text-[10px] text-slate-450 font-bold tracking-wider uppercase">{t('dashboard.portalVersion')}</p>
        <p className="text-xs text-slate-600 font-semibold mt-1">v1.0.0-enterprise</p>
      </div>
    </aside>
  );
}
