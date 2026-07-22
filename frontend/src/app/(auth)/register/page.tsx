'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Country, State, City } from 'country-state-city';
import { toast } from '@/lib/toast';
import { registerSchema } from '@/lib/zodSchemas';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import PasswordInput from '@/components/shared/PasswordInput';
import VerifiableField from '@/components/shared/VerifiableField';
import ImageUpload from '@/components/shared/ImageUpload';
import SearchableSelect from '@/components/shared/SearchableSelect';
import { ROUTES } from '@/constants/routes';
import { useTranslation } from 'react-i18next';

const ensurePeriod = (msg: string) => {
  if (!msg) return '';
  const trimmed = msg.trim();
  return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
};

const convert24to12 = (time24: string): string => {
  if (!time24) return '';
  const [hourStr, minuteStr] = time24.split(':');
  const hour = parseInt(hourStr, 10);
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${minuteStr} ${period}`;
};

const convert12to24 = (time12: string): string => {
  if (!time12) return '';
  const match = time12.match(/^(0[1-9]|1[0-2]):([0-5][0-9])\s(AM|PM)$/);
  if (!match) return '';
  let [_, hourStr, minuteStr, period] = match;
  let hour = parseInt(hourStr, 10);
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${minuteStr}`;
};

export default function RegisterPage() {
  const router = useRouter();
  const { setUser, isAuthenticated } = useAuthStore();
  const { t, i18n } = useTranslation();
  const [profilePic, setProfilePic] = useState<File | null>(null);
  const [savedProfilePicUrl, setSavedProfilePicUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Pre-submit verification states
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);

  // Cascading dropdowns lists
  const [countriesList] = useState(() => Country.getAllCountries());
  const [statesList, setStatesList] = useState<any[]>([]);
  const [citiesList, setCitiesList] = useState<any[]>([]);

  const [selectedCountryIso, setSelectedCountryIso] = useState('');
  const [selectedStateIso, setSelectedStateIso] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onChange',
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      countryCode: '+91',
      gender: 'male',
      dateOfBirth: '',
      preferredContactTime: '09:00 AM',
      country: '',
      state: '',
      city: '',
      password: '',
      confirmPassword: '',
      userId: '',
      termsAccepted: false,
      newsletterSubscribed: false,
    },
  });

  const watchedCountryCode = watch('countryCode');
  const watchedPassword = watch('password') || '';
  const watchedUserId = watch('userId');
  const watchedFirstName = watch('firstName');
  const watchedEmail = watch('email') || '';
  const watchedPhone = watch('phone') || '';

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.replace(ROUTES.DASHBOARD);
    }
  }, [isAuthenticated, router]);

  // Save email to localStorage to retrieve progress on refresh/reload
  useEffect(() => {
    if (watchedEmail && watchedEmail.includes('@')) {
      localStorage.setItem('auth.pendingEmail', watchedEmail);
    }
  }, [watchedEmail]);

  const saveProgress = async () => {
    const data = watch();
    try {
      await apiClient.post('/auth/pre-register/save-progress', {
        email: data.email,
        phone: data.phone,
        countryCode: data.countryCode,
        firstName: data.firstName,
        lastName: data.lastName,
        gender: data.gender,
        dateOfBirth: data.dateOfBirth,
        preferredContactTime: data.preferredContactTime,
        country: data.country,
        state: data.state,
        city: data.city,
        termsAccepted: data.termsAccepted,
        newsletterSubscribed: data.newsletterSubscribed,
        consentGranted: true,
        consentTimestamp: new Date(),
      });
    } catch (err) {
      console.error("Failed to save registration progress:", err);
    }
  };

  const [loadedEmails, setLoadedEmails] = useState<string[]>([]);

  const loadProgress = async (emailVal: string) => {
    if (!emailVal || !emailVal.includes('@')) return;
    try {
      const response = await apiClient.get('/auth/pre-register/load-progress', {
        params: { email: emailVal }
      });
      const pendingData = response.data?.data;
      if (pendingData) {
        reset({
          firstName: pendingData.firstName || '',
          lastName: pendingData.lastName || '',
          email: pendingData.email || '',
          phone: pendingData.phone || '',
          countryCode: pendingData.countryCode || '+91',
          gender: pendingData.gender || 'male',
          dateOfBirth: pendingData.dateOfBirth ? pendingData.dateOfBirth.split('T')[0] : '',
          preferredContactTime: pendingData.preferredContactTime || '09:00 AM',
          country: pendingData.country || '',
          state: pendingData.state || '',
          city: pendingData.city || '',
          password: '',
          confirmPassword: '',
          termsAccepted: pendingData.termsAccepted || false,
          newsletterSubscribed: pendingData.newsletterSubscribed || false,
        });

        if (pendingData.country) {
          const countryObj = countriesList.find((c) => c.name === pendingData.country);
          if (countryObj) {
            setSelectedCountryIso(countryObj.isoCode);
            const states = State.getStatesOfCountry(countryObj.isoCode);
            setStatesList(states);

            const stateObj = states.find((s) => s.name === pendingData.state);
            if (stateObj) {
              setSelectedStateIso(stateObj.isoCode);
              setCitiesList(City.getCitiesOfState(countryObj.isoCode, stateObj.isoCode));
            }
          }
        }
        toast.info("In-progress registration details recovered.");
      }
    } catch (err) {
      console.error("Failed to load registration progress:", err);
    }
  };

  useEffect(() => {
    const pendingEmail = localStorage.getItem('auth.pendingEmail');
    if (pendingEmail) {
      loadProgress(pendingEmail);
    }
  }, []);

  useEffect(() => {
    if (watchedEmail && watchedEmail.includes('@') && !loadedEmails.includes(watchedEmail)) {
      const timer = setTimeout(() => {
        loadProgress(watchedEmail);
        setLoadedEmails((prev) => [...prev, watchedEmail]);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [watchedEmail, loadedEmails]);

  // Handle cascading triggers
  const handleCountryChange = (isoCode: string) => {
    const countryObj = countriesList.find((c) => c.isoCode === isoCode);

    setSelectedCountryIso(isoCode);
    setValue('country', countryObj?.name || '', { shouldValidate: true });

    setSelectedStateIso('');
    setStatesList(isoCode ? State.getStatesOfCountry(isoCode) : []);
    setValue('state', '', { shouldValidate: true });

    setCitiesList([]);
    setValue('city', '', { shouldValidate: true });
  };

  const handleStateChange = (isoCode: string) => {
    const stateObj = statesList.find((s) => s.isoCode === isoCode);

    setSelectedStateIso(isoCode);
    setValue('state', stateObj?.name || '', { shouldValidate: true });

    setCitiesList(isoCode && selectedCountryIso ? City.getCitiesOfState(selectedCountryIso, isoCode) : []);
    setValue('city', '', { shouldValidate: true });
  };

  const handleCityChange = (cityName: string) => {
    setValue('city', cityName, { shouldValidate: true });
  };

  // Password Strength Meter Check
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, text: 'None', color: 'bg-slate-200' };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[a-z]/.test(pass)) score++;
    if (/\d/.test(pass)) score++;
    if (/[!@#$%^&*()_+\-={}\[\]|\\:;"'<>,.?/~`]/.test(pass)) score++;

    if (score <= 2) return { score, text: 'Weak', color: 'bg-red-500' };
    if (score <= 4) return { score, text: 'Moderate', color: 'bg-amber-500' };
    return { score, text: 'Strong', color: 'bg-emerald-500' };
  };

  const strength = getPasswordStrength(watchedPassword);

  const onSubmit = async (data: any) => {
    setFormError(null);
    if (!isEmailVerified || !isPhoneVerified) {
      setFormError("Please verify both email and phone number inline before submitting.");
      return;
    }

    try {
      const formData = new FormData();

      Object.keys(data).forEach((key) => {
        formData.append(key, data[key]);
      });

      if (profilePic) {
        formData.append('profilePicture', profilePic);
      }

      const response = await apiClient.post('/auth/register', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      toast.success("Account created successfully!");
      const returnedUser = response.data.data?.user;

      // Save details excluding password
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, confirmPassword, ...restFields } = data;
      localStorage.setItem('auth.registrationDetails', JSON.stringify({
        ...restFields,
        _id: returnedUser?._id,
        profilePicture: returnedUser?.profilePicture || savedProfilePicUrl,
      }));

      // Log user in directly
      setUser(returnedUser);
      router.push(ROUTES.DASHBOARD);
    } catch (error: any) {
      const errData = error.response?.data;
      const errMsg = ensurePeriod(errData?.message || "Registration failed. Please try again.");
      setFormError(errMsg);
    }
  };

  const todayString = new Date().toISOString().split('T')[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-3xl p-8 sm:p-10 shadow-md relative overflow-hidden">

        <div className="text-center mb-8 relative">
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent sm:text-4xl">
            {t('auth.registerTitle')}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {t('auth.registerSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 relative">

          {/* Picture Upload & Profile */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-1">
              <ImageUpload
                label={t('profile.avatarLabel')}
                value={profilePic || savedProfilePicUrl}
                onChange={setProfilePic}
                error={(errors as any).profilePicture?.message}
              />
            </div>

            {/* Main Info */}
            <div className="md:col-span-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.firstName')}</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder={t('auth.firstNamePlaceholder')}
                    onKeyDown={(e) => {
                      if (e.key === ' ') {
                        e.preventDefault();
                      }
                    }}
                    className={`bg-white border ${
                      errors.firstName ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:ring-blue-500/20'
                    } rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4`}
                    {...register('firstName')}
                  />
                  {errors.firstName && <span className="text-xs text-red-500 font-medium mt-0.5">{errors.firstName.message}</span>}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.lastName')}</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder={t('auth.lastNamePlaceholder')}
                    onKeyDown={(e) => {
                      if (e.key === ' ' && e.currentTarget.selectionStart === 0) {
                        e.preventDefault();
                      }
                    }}
                    className={`bg-white border ${
                      errors.lastName ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:ring-blue-500/20'
                    } rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4`}
                    {...register('lastName')}
                  />
                  {errors.lastName && <span className="text-xs text-red-500 font-medium mt-0.5">{errors.lastName.message}</span>}
                </div>
              </div>

              <VerifiableField
                label={t('auth.emailAddress')}
                type="email"
                value={watchedEmail}
                error={errors.email?.message}
                onChange={(val) => {
                  setValue('email', val, { shouldValidate: true });
                  setIsEmailVerified(false);
                }}
                onVerifiedStateChange={setIsEmailVerified}
                sendOtpEndpoint="/auth/pre-register/send-email-otp"
                verifyOtpEndpoint="/auth/pre-register/verify-email-otp"
                placeholder={t('auth.emailPlaceholder')}
                onSendOtp={saveProgress}
              />

              <VerifiableField
                label={t('auth.phone')}
                type="phone"
                value={watchedPhone}
                error={errors.phone?.message}
                onChange={(val) => {
                  setValue('phone', val, { shouldValidate: true });
                  setIsPhoneVerified(false);
                }}
                countryCode={watchedCountryCode}
                onChangeCountryCode={(val) => {
                  setValue('countryCode', val, { shouldValidate: true });
                  setIsPhoneVerified(false);
                }}
                onVerifiedStateChange={setIsPhoneVerified}
                sendOtpEndpoint="/auth/pre-register/send-phone-otp"
                verifyOtpEndpoint="/auth/pre-register/verify-phone-otp"
                sendOtpExtraParams={{ email: watchedEmail }}
                disabled={!isEmailVerified}
                onSendOtp={saveProgress}
              />
            </div>
          </div>

          <hr className="border-slate-200 my-6" />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.gender')}</label>
              <div className="flex gap-4 items-center h-full min-h-[46px] px-2 bg-white border border-slate-300 rounded-xl">
                {['male', 'female', 'other'].map((g) => (
                  <label key={g} className="flex items-center gap-2 cursor-pointer text-slate-600 text-xs capitalize select-none font-semibold">
                    <input
                      type="radio"
                      value={g}
                      className="w-4 h-4 text-blue-600 bg-white border-slate-300 focus:ring-blue-500/20 focus:ring-2"
                      {...register('gender')}
                    />
                    {t(`auth.${g}`)}
                  </label>
                ))}
              </div>
              {errors.gender && <span className="text-xs text-red-500">{errors.gender.message}</span>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.dateOfBirth')}</label>
              <input
                type="date"
                max={todayString}
                onClick={(e) => (e.currentTarget as any).showPicker()}
                className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4 cursor-pointer"
                {...register('dateOfBirth')}
              />
              {errors.dateOfBirth && <span className="text-xs text-red-500">{errors.dateOfBirth.message}</span>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">{t('auth.preferredContactTime')}</label>
              <input
                type="time"
                value={convert12to24(watch('preferredContactTime'))}
                onChange={(e) => {
                  const val12 = convert24to12(e.target.value);
                  setValue('preferredContactTime', val12, { shouldValidate: true });
                }}
                onClick={(e) => (e.currentTarget as any).showPicker()}
                className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-3 text-slate-800 text-sm outline-none transition-all focus:border-blue-600 focus:ring-4 cursor-pointer"
              />
              <input type="hidden" {...register('preferredContactTime')} />
              {errors.preferredContactTime && <span className="text-xs text-red-500">{errors.preferredContactTime.message}</span>}
            </div>
          </div>

          <hr className="border-slate-200 my-6" />

          {/* Cascading Searchable Selects for Country/State/City */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <SearchableSelect
                label={t('auth.country')}
                placeholder="Select Country"
                options={countriesList.map((c) => ({ value: c.isoCode, label: c.name }))}
                value={selectedCountryIso}
                onChange={handleCountryChange}
                error={errors.country?.message}
              />
              <input type="hidden" {...register('country')} />
            </div>

            <div>
              <SearchableSelect
                label={t('auth.state')}
                placeholder="Select State"
                options={statesList.map((s) => ({ value: s.isoCode, label: s.name }))}
                value={selectedStateIso}
                onChange={handleStateChange}
                error={errors.state?.message}
                disabled={!selectedCountryIso}
              />
              <input type="hidden" {...register('state')} />
            </div>

            <div>
              <SearchableSelect
                label={t('auth.city')}
                placeholder="Select City"
                options={citiesList.map((c) => ({ value: c.name, label: c.name }))}
                value={watch('city') || ''}
                onChange={handleCityChange}
                error={errors.city?.message}
                disabled={!selectedStateIso}
              />
              <input type="hidden" {...register('city')} />
            </div>
          </div>

          <hr className="border-slate-200 my-6" />

          {/* Passwords */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <PasswordInput
                label={t('auth.password')}
                error={errors.password?.message}
                registration={register('password')}
                placeholder="••••••••"
              />

              {/* Strength Indicator */}
              {watchedPassword.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                    <span>Strength: {strength.text}</span>
                    <span>{strength.score} / 5</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${strength.color}`}
                      style={{ width: `${(strength.score / 5) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <PasswordInput
              label="Confirm Password"
              error={errors.confirmPassword?.message}
              registration={register('confirmPassword')}
              placeholder="••••••••"
            />
          </div>

          {/* Hidden user ID parameter for edit submissions */}
          <input type="hidden" {...register('userId')} />

          <div className="space-y-3 mt-6">
            <label className="flex items-start gap-3 cursor-pointer text-slate-650 text-xs leading-normal select-none font-medium">
              <input
                type="checkbox"
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 focus:ring-2 bg-white"
                {...register('termsAccepted')}
              />
              <span>
                {i18n.language === 'hi' ? (
                  <>
                    मैं{' '}
                    <a
                      href="/terms-and-conditions.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-600 underline hover:text-blue-800 font-semibold"
                    >
                      नियम और शर्तों
                    </a>{' '}
                    से सहमत हूँ और स्पष्ट रूप से प्रमाणीकरण और पोर्टल सेवाओं के लिए अपने व्यक्तिगत डेटा के संग्रह, प्रसंस्करण और भंडारण के लिए सहमति देता हूँ।
                  </>
                ) : (
                  <>
                    I agree to the{' '}
                    <a
                      href="/terms-and-conditions.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-600 underline hover:text-blue-800 font-semibold"
                    >
                      Terms &amp; Conditions
                    </a>{' '}
                    and explicitly consent to the collection, processing, and storage of my personal data for authentication and portal services.
                  </>
                )}
              </span>
            </label>
            {errors.termsAccepted && <span className="text-xs text-red-500 block">{errors.termsAccepted.message}</span>}

            <label className="flex items-start gap-3 cursor-pointer text-slate-650 text-xs leading-normal select-none font-medium">
              <input
                type="checkbox"
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 focus:ring-2 bg-white"
                {...register('newsletterSubscribed')}
              />
              <span>{t('auth.newsletterSubscribe')}</span>
            </label>
          </div>

          {/* Form-level Error Box (Inline) */}
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal animate-pulse">
              {formError}
            </div>
          )}

          {/* Action Trigger */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-slate-500 font-semibold">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link href={ROUTES.LOGIN} className="text-blue-600 hover:text-blue-800 font-semibold underline transition-colors">
                {t('auth.signInLink')}
              </Link>
            </span>
            <button
              type="submit"
              disabled={isSubmitting || !isEmailVerified || !isPhoneVerified}
              className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-slate-100 px-8 py-3.5 rounded-xl text-sm font-bold shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
            >
              {isSubmitting ? t('auth.submitting') : watchedUserId ? 'Update and Submit' : t('auth.registerButton')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
