'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LogOut, User as UserIcon, Search, ShieldCheck } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import { ROUTES } from '@/constants/routes';
import ConfirmModal from '../shared/ConfirmModal';
import ProfileModal from '../shared/ProfileModal';
import { useTranslation } from 'react-i18next';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openProfileParam = searchParams?.get('openProfile');
  const { user, logout, searchQuery, setSearchQuery } = useAuthStore();
  const { t, i18n } = useTranslation();
  
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [fontSize, setFontSize] = useState<number>(16);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const savedSize = localStorage.getItem('eump-font-size');
    if (savedSize) {
      const size = parseInt(savedSize, 10);
      setFontSize(size);
      document.documentElement.style.fontSize = `${size}px`;
    }
  }, []);

  const changeFontSize = (delta: number) => {
    let newSize = fontSize + delta;
    if (newSize < 12) newSize = 12;
    if (newSize > 24) newSize = 24;
    setFontSize(newSize);
    document.documentElement.style.fontSize = `${newSize}px`;
    localStorage.setItem('eump-font-size', newSize.toString());
  };

  const resetFontSize = () => {
    setFontSize(16);
    document.documentElement.style.fontSize = '16px';
    localStorage.setItem('eump-font-size', '16px');
  };

  const toggleLanguage = () => {
    const currentLang = i18n.language;
    const nextLang = currentLang === 'en' ? 'hi' : 'en';
    i18n.changeLanguage(nextLang);
  };

  useEffect(() => {
    if (openProfileParam === 'true') {
      setProfileModalOpen(true);
    }
  }, [openProfileParam]);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getInitials = () => {
    if (!user) return 'U';
    const first = user.firstName?.charAt(0) || '';
    const last = user.lastName?.charAt(0) || '';
    return (first + last).toUpperCase() || 'U';
  };

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout');
      logout();
      toast.success("Successfully logged out.");
      router.push(ROUTES.LOGIN);
    } catch (error: any) {
      // Direct clean state anyway if cookies cleared
      logout();
      router.push(ROUTES.LOGIN);
    }
  };

  const showSearch = pathname === '/dashboard';

  return (
    <>
      <nav className="w-full bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between relative z-40" aria-label="Main Navigation">
        {/* Brand Logo */}
        <Link href={ROUTES.DASHBOARD} className="flex items-center gap-2" aria-label="EUMP Home">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-2 rounded-xl text-white shadow-md">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-slate-800 to-slate-950 bg-clip-text text-transparent hidden sm:inline">
            EUMP Portal
          </span>
        </Link>

        {/* Debounced Search Center */}
        {showSearch ? (
          <div className="flex-1 max-w-md mx-6 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-450" />
            <input
              type="text"
              placeholder={t('navbar.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl pl-10 pr-4 py-2.5 text-slate-800 text-xs placeholder-slate-450 outline-none transition-all"
              aria-label="Search"
            />
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Controls and Profile Trigger */}
        <div className="flex items-center gap-4">
          {mounted && (
            <div className="flex items-center gap-4">
              {/* Font resizing widget */}
              <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1" aria-label="Text Size Adjustment">
                <button
                  onClick={() => changeFontSize(-2)}
                  className="px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-white rounded transition-all focus:outline-blue-600 focus:ring-2"
                  aria-label="Decrease Font Size"
                >
                  -A
                </button>
                <button
                  onClick={resetFontSize}
                  className="px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-white rounded transition-all focus:outline-blue-600 focus:ring-2"
                  aria-label="Reset Font Size"
                >
                  A
                </button>
                <button
                  onClick={() => changeFontSize(2)}
                  className="px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-white rounded transition-all focus:outline-blue-600 focus:ring-2"
                  aria-label="Increase Font Size"
                >
                  +A
                </button>
              </div>

              {/* Language Toggle */}
              <button
                onClick={toggleLanguage}
                className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-850 rounded-lg text-xs font-semibold transition-all focus:outline-blue-600 focus:ring-2"
                aria-label={`Switch language to ${i18n.language === 'en' ? 'Hindi' : 'English'}`}
              >
                🌐 {i18n.language === 'en' ? 'Hindi' : 'English'}
              </button>
            </div>
          )}

          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 hover:opacity-95 transition-opacity outline-none"
              aria-expanded={dropdownOpen}
              aria-label="User Profile Dropdown"
            >
              {user?.profilePicture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.profilePicture}
                  alt="Profile"
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 hover:border-slate-350 transition-colors shadow-sm"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center border border-slate-200 shadow-sm">
                  {getInitials()}
                </div>
              )}
            </button>

            {/* Profile Dropdown */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-3.5 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50 flex flex-col" role="menu">
                <div className="px-3.5 py-3 border-b border-slate-100 mb-1 text-left">
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="text-[10px] text-slate-450 truncate mt-0.5">
                    {user?.email}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    setProfileModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-slate-905 text-xs transition-colors text-left font-semibold outline-none"
                  role="menuitem"
                >
                  <UserIcon className="w-4 h-4 text-slate-400" />
                  {t('sidebar.profile')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    setLogoutModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-red-50 text-red-650 text-xs transition-colors text-left font-semibold border-t border-slate-100 mt-1 outline-none font-semibold"
                  role="menuitem"
                >
                  <LogOut className="w-4 h-4 text-red-500" />
                  {t('navbar.logout')}
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Logout Confirmation */}
      <ConfirmModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleLogout}
        title="Sign Out"
        message="Are you sure you want to sign out? Your current session tokens will be invalidated."
        confirmText="Sign Out"
        isDangerous
      />

      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </>
  );
}
