'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
  registration: any; // React Hook Form register bindings
}

export default function PasswordInput({
  error,
  label,
  registration,
  className = '',
  ...props
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="relative w-full">
        <input
          type={showPassword ? 'text' : 'password'}
          className={`w-full bg-white border ${
            error ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:ring-blue-500/20'
          } rounded-xl px-4 py-3 text-slate-800 text-sm placeholder-slate-400 outline-none transition-all focus:border-blue-600 focus:ring-4 pr-11 ${className}`}
          {...registration}
          {...props}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={togglePasswordVisibility}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? (
            <Eye className="w-5 h-5" />
          ) : (
            <EyeOff className="w-5 h-5" />
          )}
        </button>
      </div>
      {error && <span className="text-xs text-red-500 mt-0.5">{error}</span>}
    </div>
  );
}
