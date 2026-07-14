'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown } from 'lucide-react';

interface CountryCode {
  code: string;
  dial: string;
  flag: string;
  name: string;
}

const COUNTRY_CODES: CountryCode[] = [
  { code: 'IN', dial: '+91', flag: '🇮🇳', name: 'India' },
  { code: 'US', dial: '+1', flag: '🇺🇸', name: 'United States' },
  { code: 'GB', dial: '+44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: 'CA', dial: '+1', flag: '🇨🇦', name: 'Canada' },
  { code: 'AU', dial: '+61', flag: '🇦🇺', name: 'Australia' },
  { code: 'SG', dial: '+65', flag: '🇸🇬', name: 'Singapore' },
  { code: 'DE', dial: '+49', flag: '🇩🇪', name: 'Germany' },
  { code: 'FR', dial: '+33', flag: '🇫🇷', name: 'France' },
  { code: 'AE', dial: '+971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: 'SA', dial: '+966', flag: '🇸🇦', name: 'Saudi Arabia' },
  { code: 'JP', dial: '+81', flag: '🇯🇵', name: 'Japan' },
  { code: 'NZ', dial: '+64', flag: '🇳🇿', name: 'New Zealand' },
];

interface PhoneInputProps {
  label?: string;
  error?: string;
  phoneRegister: any; // react-hook-form bindings for phone
  countryCodeRegister: any; // react-hook-form bindings for countryCode
  setValue: any; // react-hook-form setValue to update values programmatically
  watchedCode?: string; // watched countryCode from form state
}

export default function PhoneInput({
  label,
  error,
  phoneRegister,
  countryCodeRegister,
  setValue,
  watchedCode = '+91',
}: PhoneInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeCountry = COUNTRY_CODES.find((c) => c.dial === watchedCode) || COUNTRY_CODES[0];

  const filteredCountries = COUNTRY_CODES.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.dial.includes(search) ||
      c.code.toLowerCase().includes(search.toLowerCase())
  );

  const selectCountry = (dial: string) => {
    setValue(countryCodeRegister.name, dial, { shouldValidate: true });
    setIsOpen(false);
    setSearch('');
  };

  return (
    <div className="w-full flex flex-col gap-1.5" ref={dropdownRef}>
      {label && (
        <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="flex gap-2 relative">
        {/* Hidden input for country code react-hook-form registration */}
        <input type="hidden" {...countryCodeRegister} />

        {/* Flag Selector Trigger Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-1.5 bg-white border border-slate-300 hover:border-slate-400 transition-colors rounded-xl px-3 text-slate-800 text-sm outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://flagcdn.com/w20/${activeCountry.code.toLowerCase()}.png`}
            alt={activeCountry.code}
            className="w-5 h-3.5 object-cover rounded-sm shrink-0"
          />
          <span className="font-medium">{activeCountry.dial}</span>
          <ChevronDown className="w-4 h-4 text-slate-500" />
        </button>

        {/* Searchable Flag Dropdown Overlay */}
        {isOpen && (
          <div className="absolute top-full mt-2 left-0 w-64 bg-white border border-slate-250 rounded-xl shadow-2xl z-50 flex flex-col max-h-60 overflow-hidden">
            <div className="flex items-center border-b border-slate-200 px-3 py-2 gap-2 bg-slate-50">
              <Search className="w-4 h-4 text-slate-440 shrink-0" />
              <input
                type="text"
                placeholder="Search country..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent outline-none text-slate-800 text-xs placeholder-slate-400"
              />
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {filteredCountries.length > 0 ? (
                filteredCountries.map((c) => (
                  <button
                    key={`${c.code}-${c.dial}`}
                    type="button"
                    onClick={() => selectCountry(c.dial)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-slate-50 transition-colors text-slate-800 text-xs text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://flagcdn.com/w20/${c.code.toLowerCase()}.png`}
                        alt={c.code}
                        className="w-5 h-3.5 object-cover rounded-sm shrink-0"
                      />
                      <span className="font-medium">{c.name}</span>
                    </div>
                    <span className="text-slate-500 font-semibold">{c.dial}</span>
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-slate-500">
                  No countries found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* 10-Digit Phone Number Input */}
        <input
          type="text"
          placeholder="Phone Number (10 digits)"
          maxLength={10}
          onKeyDown={(e) => {
            const allowedKeys = ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
            if (allowedKeys.includes(e.key)) return;
            if (!/^\d$/.test(e.key)) {
              e.preventDefault();
            }
          }}
          className={`flex-1 bg-white border ${
            error ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:ring-blue-500/20'
          } rounded-xl px-4 py-3 text-slate-800 text-sm placeholder-slate-400 outline-none transition-all focus:border-blue-600 focus:ring-4`}
          {...phoneRegister}
        />
      </div>
      {error && <span className="text-xs text-red-500 mt-0.5">{error}</span>}
    </div>
  );
}
