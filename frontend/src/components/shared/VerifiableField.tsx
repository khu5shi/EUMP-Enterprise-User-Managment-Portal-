'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Loader2, Search, ChevronDown } from 'lucide-react';
import apiClient from '@/lib/axios';
import { toast } from '@/lib/toast';

interface CountryCode {
  code: string;
  dial: string;
  name: string;
  minLength: number;
  maxLength: number;
}

const COUNTRY_CODES: CountryCode[] = [
  { code: 'IN', dial: '+91', name: 'India', minLength: 10, maxLength: 10 },
  { code: 'US', dial: '+1', name: 'United States', minLength: 10, maxLength: 10 },
  { code: 'CA', dial: '+1', name: 'Canada', minLength: 10, maxLength: 10 },
  { code: 'GB', dial: '+44', name: 'United Kingdom', minLength: 9, maxLength: 10 },
  { code: 'AU', dial: '+61', name: 'Australia', minLength: 9, maxLength: 9 },
  { code: 'SG', dial: '+65', name: 'Singapore', minLength: 8, maxLength: 8 },
  { code: 'DE', dial: '+49', name: 'Germany', minLength: 10, maxLength: 11 },
  { code: 'FR', dial: '+33', name: 'France', minLength: 9, maxLength: 9 },
  { code: 'AE', dial: '+971', name: 'United Arab Emirates', minLength: 9, maxLength: 9 },
  { code: 'SA', dial: '+966', name: 'Saudi Arabia', minLength: 9, maxLength: 9 },
  { code: 'JP', dial: '+81', name: 'Japan', minLength: 9, maxLength: 10 },
  { code: 'NZ', dial: '+64', name: 'New Zealand', minLength: 8, maxLength: 10 },
  { code: 'ZA', dial: '+27', name: 'South Africa', minLength: 9, maxLength: 9 },
  { code: 'BR', dial: '+55', name: 'Brazil', minLength: 10, maxLength: 11 },
  { code: 'MX', dial: '+52', name: 'Mexico', minLength: 10, maxLength: 10 },
  { code: 'RU', dial: '+7', name: 'Russia', minLength: 10, maxLength: 10 },
  { code: 'CN', dial: '+86', name: 'China', minLength: 11, maxLength: 11 },
  { code: 'HK', dial: '+852', name: 'Hong Kong', minLength: 8, maxLength: 8 },
  { code: 'MY', dial: '+60', name: 'Malaysia', minLength: 9, maxLength: 10 },
  { code: 'PH', dial: '+63', name: 'Philippines', minLength: 10, maxLength: 10 },
  { code: 'TH', dial: '+66', name: 'Thailand', minLength: 9, maxLength: 9 },
  { code: 'ID', dial: '+62', name: 'Indonesia', minLength: 9, maxLength: 12 },
  { code: 'PK', dial: '+92', name: 'Pakistan', minLength: 10, maxLength: 10 },
  { code: 'BD', dial: '+880', name: 'Bangladesh', minLength: 10, maxLength: 10 },
  { code: 'LK', dial: '+94', name: 'Sri Lanka', minLength: 9, maxLength: 9 },
  { code: 'NP', dial: '+977', name: 'Nepal', minLength: 10, maxLength: 10 },
  { code: 'KR', dial: '+82', name: 'South Korea', minLength: 9, maxLength: 10 },
  { code: 'CH', dial: '+41', name: 'Switzerland', minLength: 9, maxLength: 9 },
  { code: 'NL', dial: '+31', name: 'Netherlands', minLength: 9, maxLength: 9 },
  { code: 'BE', dial: '+32', name: 'Belgium', minLength: 9, maxLength: 9 },
  { code: 'ES', dial: '+34', name: 'Spain', minLength: 9, maxLength: 9 },
  { code: 'IT', dial: '+39', name: 'Italy', minLength: 9, maxLength: 10 },
  { code: 'SE', dial: '+46', name: 'Sweden', minLength: 9, maxLength: 9 },
  { code: 'NO', dial: '+47', name: 'Norway', minLength: 8, maxLength: 8 },
  { code: 'DK', dial: '+45', name: 'Denmark', minLength: 8, maxLength: 8 },
  { code: 'FI', dial: '+358', name: 'Finland', minLength: 5, maxLength: 10 },
  { code: 'IE', dial: '+353', name: 'Ireland', minLength: 9, maxLength: 9 },
  { code: 'PT', dial: '+351', name: 'Portugal', minLength: 9, maxLength: 9 },
  { code: 'AT', dial: '+43', name: 'Austria', minLength: 10, maxLength: 10 },
  { code: 'TR', dial: '+90', name: 'Turkey', minLength: 10, maxLength: 10 },
  { code: 'IL', dial: '+972', name: 'Israel', minLength: 9, maxLength: 9 },
  { code: 'EG', dial: '+20', name: 'Egypt', minLength: 10, maxLength: 10 },
  { code: 'NG', dial: '+234', name: 'Nigeria', minLength: 10, maxLength: 10 },
  { code: 'KE', dial: '+254', name: 'Kenya', minLength: 9, maxLength: 10 },
  { code: 'UA', dial: '+380', name: 'Ukraine', minLength: 9, maxLength: 9 },
  { code: 'PL', dial: '+48', name: 'Poland', minLength: 9, maxLength: 9 },
  { code: 'RO', dial: '+40', name: 'Romania', minLength: 9, maxLength: 9 },
  { code: 'GR', dial: '+30', name: 'Greece', minLength: 10, maxLength: 10 },
  { code: 'VN', dial: '+84', name: 'Vietnam', minLength: 9, maxLength: 10 },
  { code: 'AR', dial: '+54', name: 'Argentina', minLength: 10, maxLength: 11 },
  { code: 'CL', dial: '+56', name: 'Chile', minLength: 9, maxLength: 9 },
  { code: 'CO', dial: '+57', name: 'Colombia', minLength: 10, maxLength: 10 },
  { code: 'PE', dial: '+51', name: 'Peru', minLength: 9, maxLength: 9 },
];

interface VerifiableFieldProps {
  label: string;
  type: 'email' | 'phone';
  value: string;
  placeholder?: string;
  error?: string;
  onChange: (val: string) => void;
  countryCode?: string;
  onChangeCountryCode?: (val: string) => void;
  onVerifiedStateChange: (isVerified: boolean) => void;
  sendOtpEndpoint: string;
  verifyOtpEndpoint: string;
  sendOtpExtraParams?: any;
  disabled?: boolean;
  onSendOtp?: () => void;
}

const isValidEmailFormat = (val: string): boolean => {
  if (!val || val.length > 254) return false;
  const parts = val.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || val.includes('..')) return false;
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) return false;
  const domainParts = domain.split('.');
  const tld = domainParts[domainParts.length - 1];
  if (!/^[a-zA-Z]{2,}$/.test(tld)) return false;
  const domainNameBeforeTld = domainParts.slice(0, -1).join('');
  if (/^\d+$/.test(domainNameBeforeTld) || /[^a-zA-Z0-9\-]/.test(domainNameBeforeTld)) return false;
  return true;
};

export default function VerifiableField({
  label,
  type,
  value,
  placeholder,
  error,
  onChange,
  countryCode = '+91',
  onChangeCountryCode,
  onVerifiedStateChange,
  sendOtpEndpoint,
  verifyOtpEndpoint,
  sendOtpExtraParams = {},
  disabled = false,
  onSendOtp,
}: VerifiableFieldProps) {
  const [isVerified, setIsVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(new Array(6).fill(''));
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Searchable Country Code Dropdown states
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownSearch, setDropdownSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: any;
    if (cooldown > 0) {
      timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Click outside listener for dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeCountry = COUNTRY_CODES.find((c) => c.dial === countryCode) || COUNTRY_CODES[0];

  const filteredCountries = COUNTRY_CODES.filter(
    (c) =>
      c.name.toLowerCase().includes(dropdownSearch.toLowerCase()) ||
      c.dial.includes(dropdownSearch) ||
      c.code.toLowerCase().includes(dropdownSearch.toLowerCase())
  );

  const handleSendOtp = async () => {
    if (!value.trim()) {
      setErrorMsg(`Please enter a valid ${type}.`);
      return;
    }

    if (type === 'email' && !isValidEmailFormat(value)) {
      setErrorMsg("Please enter a valid RFC-compliant email address.");
      return;
    }

    if (type === 'phone') {
      const cleaned = value.replace(/\D/g, '');
      if (cleaned.length < activeCountry.minLength || cleaned.length > activeCountry.maxLength) {
        if (activeCountry.minLength === activeCountry.maxLength) {
          setErrorMsg(`Please enter exactly ${activeCountry.minLength} digits for ${activeCountry.name}.`);
        } else {
          setErrorMsg(`Please enter between ${activeCountry.minLength} and ${activeCountry.maxLength} digits for ${activeCountry.name}.`);
        }
        return;
      }
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      const payload: any = { ...sendOtpExtraParams };
      if (type === 'email') {
        payload.email = value;
      } else {
        payload.phone = value;
        payload.countryCode = countryCode;
      }
      
      const response = await apiClient.post(sendOtpEndpoint, payload);
      setOtpSent(true);
      setOtpDigits(new Array(6).fill(''));
      
      const expiry = response.data?.data?.otpExpiresAt;
      if (expiry) {
        const remaining = Math.max(0, Math.round((new Date(expiry).getTime() - Date.now()) / 1000));
        setCooldown(remaining > 0 ? remaining : 60);
      } else {
        setCooldown(60);
      }

      if (onSendOtp) {
        onSendOtp();
      }

      toast.success(`Please check your ${type}, a verification code has been sent.`);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || `Please check details, failed to send verification code to ${type}.`);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (otpCode: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const payload: any = { ...sendOtpExtraParams };
      if (type === 'email') {
        payload.email = value;
      } else {
        payload.phone = value;
      }
      payload.otp = otpCode;

      await apiClient.post(verifyOtpEndpoint, payload);
      setIsVerified(true);
      onVerifiedStateChange(true);
      setOtpSent(false);
      toast.success(`Please note your ${type === 'email' ? 'email' : 'phone'} has been successfully verified.`);
    } catch (err: any) {
      const message = err.response?.data?.message || "Please enter a valid verification code.";
      setErrorMsg(message);
      
      if (message.toLowerCase().includes("maximum verification attempts exceeded") || message.toLowerCase().includes("lockout")) {
        setOtpSent(false);
        setIsVerified(false);
        onVerifiedStateChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (val: string, index: number) => {
    if (val && !/^\d$/.test(val)) return;
    const newDigits = [...otpDigits];
    newDigits[index] = val;
    setOtpDigits(newDigits);

    if (val && index < 5) {
      const next = document.getElementById(`ver-otp-${type}-${index + 1}`);
      next?.focus();
    }

    const completedCode = newDigits.join('');
    if (completedCode.length === 6) {
      handleVerifyOtp(completedCode);
    }
  };

  const handleSelectCountry = (dial: string) => {
    if (onChangeCountryCode) {
      onChangeCountryCode(dial);
    }
    setIsDropdownOpen(false);
    setDropdownSearch('');
    if (isVerified) {
      setIsVerified(false);
      onVerifiedStateChange(false);
    }
    if (otpSent) {
      setOtpSent(false);
    }
  };

  const dynamicPlaceholder = placeholder || (type === 'phone' ? `Enter ${activeCountry.minLength}-digit mobile number` : 'Enter email address');
  const isInputValidForOtp = type === 'email' ? isValidEmailFormat(value) : value.trim().length >= activeCountry.minLength;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 select-none">
        {label}
        {isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
      </label>

      <div className="flex gap-2 relative">
        {type === 'phone' && onChangeCountryCode && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              disabled={disabled || isVerified}
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center gap-1.5 bg-white border border-slate-350 hover:border-slate-400 transition-colors rounded-xl px-3 py-3 text-slate-800 text-sm outline-none disabled:opacity-75 disabled:cursor-not-allowed"
              aria-label="Select Country Code"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://flagcdn.com/w20/${activeCountry.code.toLowerCase()}.png`}
                alt={activeCountry.code}
                className="w-5 h-3.5 object-cover rounded-sm shrink-0"
              />
              <span className="font-semibold text-xs text-slate-800">{activeCountry.dial}</span>
              <ChevronDown className="w-3 h-3 text-slate-500" />
            </button>

            {isDropdownOpen && (
              <div className="absolute top-full mt-2 left-0 w-64 bg-white border border-slate-250 rounded-xl shadow-2xl z-50 flex flex-col max-h-60 overflow-hidden">
                <div className="flex items-center border-b border-slate-200 px-3 py-2 gap-2 bg-slate-50">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Search country..."
                    value={dropdownSearch}
                    onChange={(e) => setDropdownSearch(e.target.value)}
                    className="w-full bg-transparent outline-none text-slate-800 text-xs placeholder-slate-400 font-medium"
                    aria-label="Search Country"
                  />
                </div>
                <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
                  {filteredCountries.length > 0 ? (
                    filteredCountries.map((c) => (
                      <button
                        key={`${c.code}-${c.dial}`}
                        type="button"
                        onClick={() => handleSelectCountry(c.dial)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-slate-50 transition-colors text-slate-800 text-xs text-left"
                      >
                        <div className="flex items-center gap-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://flagcdn.com/w20/${c.code.toLowerCase()}.png`}
                            alt={c.code}
                            className="w-5 h-3.5 object-cover rounded-sm shrink-0"
                          />
                          <span className="font-semibold">{c.name}</span>
                        </div>
                        <span className="text-slate-500 font-semibold">{c.dial}</span>
                      </button>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500 font-semibold">
                      Please note no countries were found.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        <input
          type={type === 'email' ? 'email' : 'text'}
          value={value}
          maxLength={type === 'email' ? 254 : activeCountry.maxLength}
          onChange={(e) => {
            onChange(e.target.value);
            if (isVerified) {
              setIsVerified(false);
              onVerifiedStateChange(false);
            }
            if (otpSent) {
              setOtpSent(false);
            }
          }}
          placeholder={dynamicPlaceholder}
          disabled={disabled || isVerified}
          autoComplete={type === 'email' ? 'email' : 'tel-national'}
          className={`flex-1 bg-white border ${
            error || errorMsg ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:ring-blue-500/20'
          } rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-50 font-medium`}
        />

        {!isVerified && (
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={disabled || loading || cooldown > 0 || !isInputValidForOtp}
            className="px-4 py-3 bg-blue-600 hover:bg-blue-550 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 border border-transparent disabled:cursor-not-allowed text-white rounded-xl text-sm font-bold transition-all shrink-0 flex items-center justify-center gap-1.5 shadow-sm min-w-[85px]"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : cooldown > 0 ? (
              `${cooldown}s`
            ) : (
              'Verify'
            )}
          </button>
        )}
      </div>

      {otpSent && !isVerified && (
        <div className="mt-2.5 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-left">
          <p className="text-[11px] text-slate-650 font-semibold mb-2">
            Please enter the 6-digit code sent to your registered {type === 'email' ? 'email' : 'phone number'}:
          </p>
          <div className="flex gap-2 items-center">
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                type="text"
                maxLength={1}
                value={digit}
                id={`ver-otp-${type}-${idx}`}
                onChange={(e) => handleOtpChange(e.target.value, idx)}
                className="w-10 h-11 text-center bg-white border border-slate-350 text-slate-800 text-base font-bold rounded-xl outline-none focus:border-blue-600"
              />
            ))}

            {cooldown === 0 ? (
              <button
                type="button"
                onClick={handleSendOtp}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-700 hover:underline outline-none ml-4"
              >
                Resend Code
              </button>
            ) : (
              <span className="text-[10px] font-semibold text-slate-500 ml-4">
                Resend in {cooldown}s
              </span>
            )}
          </div>
        </div>
      )}

      {(error || errorMsg) && (
        <span className="text-xs text-red-500 font-medium text-left leading-relaxed mt-0.5">{error || errorMsg}</span>
      )}
    </div>
  );
}
