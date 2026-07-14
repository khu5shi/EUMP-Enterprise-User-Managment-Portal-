'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Country, State, City } from 'country-state-city';
import { toast } from 'sonner';
import { Trash2, Upload, Shield, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import { updateProfileSchema } from '@/lib/zodSchemas';
import PhoneInput from '@/components/shared/PhoneInput';
import ImageUpload from '@/components/shared/ImageUpload';
import SearchableSelect from '@/components/shared/SearchableSelect';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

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

export default function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user, setUser } = useAuthStore();
  const [profilePic, setProfilePic] = useState<File | null>(null);
  const [uploadingPic, setUploadingPic] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Cascading dropdowns states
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
    resolver: zodResolver(updateProfileSchema),
    mode: 'onChange',
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      countryCode: '+91',
      gender: 'male',
      dateOfBirth: '',
      preferredContactTime: '09:00 AM',
      country: '',
      state: '',
      city: '',
      newsletterSubscribed: false,
    },
  });

  const watchedCountryCode = watch('countryCode');
  const watchedFirstName = watch('firstName');

  useEffect(() => {
    if (watchedFirstName && watchedFirstName.includes(' ')) {
      const parts = watchedFirstName.split(' ');
      const first = parts[0];
      const rest = parts.slice(1).join(' ').trim();

      setValue('firstName', first, { shouldValidate: true });
      if (rest) {
        const currentLastName = watch('lastName') || '';
        const newLastName = currentLastName ? `${rest} ${currentLastName}` : rest;
        setValue('lastName', newLastName, { shouldValidate: true });
      }
    }
  }, [watchedFirstName, setValue]);

  // Hydrate form on mount or when user changes
  useEffect(() => {
    if (user && isOpen) {
      // 1. Set simple fields
      reset({
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        countryCode: user.countryCode,
        gender: user.gender,
        dateOfBirth: user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().split('T')[0] : '',
        preferredContactTime: user.preferredContactTime,
        country: user.country,
        state: user.state,
        city: user.city,
        newsletterSubscribed: user.newsletterSubscribed,
      });

      // 2. Hydrate country/state/city lists and selected ISOs
      const countryObj = countriesList.find((c) => c.name === user.country);
      if (countryObj) {
        setSelectedCountryIso(countryObj.isoCode);
        const states = State.getStatesOfCountry(countryObj.isoCode);
        setStatesList(states);

        const stateObj = states.find((s) => s.name === user.state);
        if (stateObj) {
          setSelectedStateIso(stateObj.isoCode);
          setCitiesList(City.getCitiesOfState(countryObj.isoCode, stateObj.isoCode));
        }
      }
    }
  }, [user, reset, countriesList, isOpen]);

  // Handle cascading dropdown selectors
  const handleCountryChange = (isoCode: string) => {
    const countryObj = countriesList.find((c) => c.isoCode === isoCode);

    setSelectedCountryIso(isoCode);
    setValue('country', countryObj?.name || '', { shouldValidate: true });

    // Reset state & city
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

    // Reset city
    setCitiesList(isoCode && selectedCountryIso ? City.getCitiesOfState(selectedCountryIso, isoCode) : []);
    setValue('city', '', { shouldValidate: true });
  };

  const handleCityChange = (cityName: string) => {
    setValue('city', cityName, { shouldValidate: true });
  };

  const onProfileSubmit = async (data: any) => {
    setFormError(null);
    try {
      const response = await apiClient.put('/users/profile', data);
      toast.success(ensurePeriod(response.data.message || "Profile updated successfully."));
      setUser(response.data.data);
      onClose();
    } catch (error: any) {
      const errMsg = ensurePeriod(error.response?.data?.message || "Failed to update profile details.");
      setFormError(errMsg);
    }
  };

  const handleUploadPic = async () => {
    setFormError(null);
    if (!profilePic) return;
    setUploadingPic(true);

    try {
      const formData = new FormData();
      formData.append('profilePicture', profilePic);

      const response = await apiClient.put('/users/profile-picture', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(ensurePeriod(response.data.message || "Profile picture updated."));
      setUser(response.data.data);
      setProfilePic(null);
    } catch (error: any) {
      const errMsg = ensurePeriod(error.response?.data?.message || "Failed to upload profile picture.");
      setFormError(errMsg);
    } finally {
      setUploadingPic(false);
    }
  };

  const handleDeletePic = async () => {
    setFormError(null);
    try {
      const response = await apiClient.delete('/users/profile-picture');
      toast.success(ensurePeriod(response.data.message || "Profile picture removed."));
      setUser(response.data.data);
    } catch (error: any) {
      const errMsg = ensurePeriod(error.response?.data?.message || "Failed to delete profile picture.");
      setFormError(errMsg);
    }
  };

  const getInitials = () => {
    if (!user) return 'U';
    return ((user.firstName?.charAt(0) || '') + (user.lastName?.charAt(0) || '')).toUpperCase();
  };

  // --- Contact Change Flow States ---
  const [emailChangeStep, setEmailChangeStep] = useState<
    null | 'verify-phone-otp' | 'enter-new-email' | 'verify-new-email'
  >(null);
  const [newEmail, setNewEmail] = useState('');
  const [emailChangeOtp, setEmailChangeOtp] = useState<string[]>(new Array(6).fill(''));

  const [phoneChangeStep, setPhoneChangeStep] = useState<
    null | 'verify-email-otp' | 'enter-new-phone' | 'verify-new-phone'
  >(null);
  const [newPhone, setNewPhone] = useState('');
  const [newPhoneCountryCode, setNewPhoneCountryCode] = useState('+91');
  const [phoneChangeOtp, setPhoneChangeOtp] = useState<string[]>(new Array(6).fill(''));

  const [contactFlowError, setContactFlowError] = useState<string | null>(null);
  const [contactFlowSubmitting, setContactFlowSubmitting] = useState(false);

  const startEmailChange = async () => {
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-email/send-phone-otp');
      setEmailChangeStep('verify-phone-otp');
      setEmailChangeOtp(new Array(6).fill(''));
      toast.success("Verification code sent to your registered phone.");
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "Failed to send phone verification code.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const verifyPhoneOTPForEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-email/verify-phone-otp', { otp: emailChangeOtp.join('') });
      setEmailChangeStep('enter-new-email');
      toast.success("Phone verified. Please enter your new email.");
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "OTP verification failed.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const submitNewEmailRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-email/request', { email: newEmail });
      setEmailChangeStep('verify-new-email');
      setEmailChangeOtp(new Array(6).fill(''));
      toast.success("Verification OTP sent to new email address.");
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "Failed to submit email change request.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const confirmEmailChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-email/confirm', { email: newEmail, otp: emailChangeOtp.join('') });
      toast.success("Email address updated successfully!");
      if (user) {
        setUser({ ...user, email: newEmail });
      }
      setEmailChangeStep(null);
      setNewEmail('');
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "Failed to confirm email change.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const startPhoneChange = async () => {
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-phone/send-email-otp');
      setPhoneChangeStep('verify-email-otp');
      setPhoneChangeOtp(new Array(6).fill(''));
      toast.success("Verification code sent to your registered email.");
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "Failed to send email verification code.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const verifyEmailOTPForPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-phone/verify-email-otp', { otp: phoneChangeOtp.join('') });
      setPhoneChangeStep('enter-new-phone');
      toast.success("Email verified. Please enter your new phone number.");
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "OTP verification failed.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const submitNewPhoneRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-phone/request', { phone: newPhone });
      setPhoneChangeStep('verify-new-phone');
      setPhoneChangeOtp(new Array(6).fill(''));
      toast.success("Verification OTP sent to new phone number.");
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "Failed to submit phone change request.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const confirmPhoneChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFlowError(null);
    setContactFlowSubmitting(true);
    try {
      await apiClient.post('/users/change-phone/confirm', { 
        phone: newPhone, 
        countryCode: newPhoneCountryCode, 
        otp: phoneChangeOtp.join('') 
      });
      toast.success("Phone number updated successfully!");
      if (user) {
        setUser({ ...user, phone: newPhone, countryCode: newPhoneCountryCode, isPhoneVerified: true });
      }
      setPhoneChangeStep(null);
      setNewPhone('');
    } catch (err: any) {
      setContactFlowError(err.response?.data?.message || "Failed to confirm phone change.");
    } finally {
      setContactFlowSubmitting(false);
    }
  };

  const todayString = new Date().toISOString().split('T')[0];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop overlay */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
      />

      {/* Modal Card container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-4xl bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl overflow-hidden z-10 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="text-left">
            <h3 className="text-lg font-bold text-slate-850">Profile Management</h3>
            <p className="text-xs text-slate-500 mt-0.5">Edit your enterprise registry profile details.</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 outline-none"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">

          {/* Left Side: Avatar Panel */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center flex flex-col items-center relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-blue-600 to-indigo-600" />

              {user?.profilePicture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.profilePicture}
                  alt="Profile"
                  className="w-24 h-24 rounded-full object-cover border border-slate-200 shadow-sm mb-4"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-2xl flex items-center justify-center border border-slate-200 shadow-sm mb-4">
                  {getInitials()}
                </div>
              )}

              <h3 className="text-sm font-bold text-slate-800">{user?.firstName} {user?.lastName}</h3>
              <p className="text-[10px] text-slate-450 font-mono mt-1 select-all">{user?.email}</p>

              <div className="w-full mt-6 space-y-3 pt-6 border-t border-slate-200">
                <ImageUpload
                  onChange={setProfilePic}
                  value={profilePic}
                  maxSizeMB={2}
                />

                {profilePic && (
                  <button
                    type="button"
                    disabled={uploadingPic}
                    onClick={handleUploadPic}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white py-2 rounded-xl text-xs font-bold transition-all outline-none"
                  >
                    <Upload className="w-4 h-4" />
                    {uploadingPic ? 'Uploading...' : 'Save Photo'}
                  </button>
                )}

                {user?.profilePicture && (
                  <button
                    type="button"
                    onClick={handleDeletePic}
                    className="w-full flex items-center justify-center gap-2 bg-white border border-slate-200 hover:bg-slate-100 text-red-600 py-2 rounded-xl text-xs font-bold transition-all outline-none"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove Photo
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Side: Details Form */}
          <div className="lg:col-span-2">
            {emailChangeStep !== null ? (
              <div className="space-y-6 text-left">
                <div className="border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">Email Address Shift Flow</h3>
                  <p className="text-[10px] text-slate-500 mt-0.5">Secure multi-factor email verification sequence.</p>
                </div>
                
                {emailChangeStep === 'verify-phone-otp' && (
                  <form onSubmit={verifyPhoneOTPForEmail} className="space-y-5">
                    <p className="text-xs text-slate-600">Enter the 6-digit OTP code sent to your phone <strong>{user?.phone}</strong>.</p>
                    <div className="flex gap-2.5 justify-start">
                      {emailChangeOtp.map((digit, idx) => (
                        <input
                          key={idx}
                          type="text"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => {
                            if (e.target.value && !/^\d$/.test(e.target.value)) return;
                            const newOtp = [...emailChangeOtp];
                            newOtp[idx] = e.target.value;
                            setEmailChangeOtp(newOtp);
                            if (e.target.value && idx < 5) {
                              const next = document.getElementById(`email-otp-${idx + 1}`);
                              next?.focus();
                            }
                          }}
                          id={`email-otp-${idx}`}
                          className="w-10 h-12 text-center bg-white border border-slate-350 text-slate-800 text-lg font-bold rounded-xl outline-none"
                        />
                      ))}
                    </div>
                    {contactFlowError && <p className="text-xs text-red-500">{contactFlowError}</p>}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setEmailChangeStep(null)}
                        className="px-4 py-2 border border-slate-350 rounded-xl text-xs font-semibold hover:bg-slate-50 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={contactFlowSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md"
                      >
                        {contactFlowSubmitting ? 'Verifying...' : 'Verify Phone'}
                      </button>
                    </div>
                  </form>
                )}

                {emailChangeStep === 'enter-new-email' && (
                  <form onSubmit={submitNewEmailRequest} className="space-y-5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">New Email Address</label>
                      <input
                        type="email"
                        required
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="new.email@company.com"
                        className="bg-white border border-slate-350 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-500"
                      />
                    </div>
                    {contactFlowError && <p className="text-xs text-red-500">{contactFlowError}</p>}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setEmailChangeStep(null)}
                        className="px-4 py-2 border border-slate-350 rounded-xl text-xs font-semibold hover:bg-slate-50 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={contactFlowSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md"
                      >
                        {contactFlowSubmitting ? 'Sending OTP...' : 'Send Verification OTP'}
                      </button>
                    </div>
                  </form>
                )}

                {emailChangeStep === 'verify-new-email' && (
                  <form onSubmit={confirmEmailChangeRequest} className="space-y-5">
                    <p className="text-xs text-slate-600">Enter the 6-digit verification code sent to your new email: <strong>{newEmail}</strong>.</p>
                    <div className="flex gap-2.5 justify-start">
                      {emailChangeOtp.map((digit, idx) => (
                        <input
                          key={idx}
                          type="text"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => {
                            if (e.target.value && !/^\d$/.test(e.target.value)) return;
                            const newOtp = [...emailChangeOtp];
                            newOtp[idx] = e.target.value;
                            setEmailChangeOtp(newOtp);
                            if (e.target.value && idx < 5) {
                              const next = document.getElementById(`email-otp-new-${idx + 1}`);
                              next?.focus();
                            }
                          }}
                          id={`email-otp-new-${idx}`}
                          className="w-10 h-12 text-center bg-white border border-slate-350 text-slate-800 text-lg font-bold rounded-xl outline-none"
                        />
                      ))}
                    </div>
                    {contactFlowError && <p className="text-xs text-red-500">{contactFlowError}</p>}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setEmailChangeStep(null)}
                        className="px-4 py-2 border border-slate-350 rounded-xl text-xs font-semibold hover:bg-slate-50 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={contactFlowSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md"
                      >
                        {contactFlowSubmitting ? 'Confirming...' : 'Verify & Confirm'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : phoneChangeStep !== null ? (
              <div className="space-y-6 text-left">
                <div className="border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">Phone Contact Shift Flow</h3>
                  <p className="text-[10px] text-slate-500 mt-0.5">Secure multi-factor phone verification sequence.</p>
                </div>

                {phoneChangeStep === 'verify-email-otp' && (
                  <form onSubmit={verifyEmailOTPForPhone} className="space-y-5">
                    <p className="text-xs text-slate-600">Enter the 6-digit verification code sent to your email <strong>{user?.email}</strong>.</p>
                    <div className="flex gap-2.5 justify-start">
                      {phoneChangeOtp.map((digit, idx) => (
                        <input
                          key={idx}
                          type="text"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => {
                            if (e.target.value && !/^\d$/.test(e.target.value)) return;
                            const newOtp = [...phoneChangeOtp];
                            newOtp[idx] = e.target.value;
                            setPhoneChangeOtp(newOtp);
                            if (e.target.value && idx < 5) {
                              const next = document.getElementById(`phone-otp-${idx + 1}`);
                              next?.focus();
                            }
                          }}
                          id={`phone-otp-${idx}`}
                          className="w-10 h-12 text-center bg-white border border-slate-350 text-slate-800 text-lg font-bold rounded-xl outline-none"
                        />
                      ))}
                    </div>
                    {contactFlowError && <p className="text-xs text-red-500">{contactFlowError}</p>}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setPhoneChangeStep(null)}
                        className="px-4 py-2 border border-slate-350 rounded-xl text-xs font-semibold hover:bg-slate-50 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={contactFlowSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md"
                      >
                        {contactFlowSubmitting ? 'Verifying...' : 'Verify Email'}
                      </button>
                    </div>
                  </form>
                )}

                {phoneChangeStep === 'enter-new-phone' && (
                  <form onSubmit={submitNewPhoneRequest} className="space-y-5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">New Country Code</label>
                      <input
                        type="text"
                        required
                        value={newPhoneCountryCode}
                        onChange={(e) => setNewPhoneCountryCode(e.target.value)}
                        placeholder="+91"
                        className="bg-white border border-slate-350 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">New Phone Number</label>
                      <input
                        type="text"
                        required
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="9999999999"
                        className="bg-white border border-slate-350 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-500"
                      />
                    </div>
                    {contactFlowError && <p className="text-xs text-red-500">{contactFlowError}</p>}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setPhoneChangeStep(null)}
                        className="px-4 py-2 border border-slate-350 rounded-xl text-xs font-semibold hover:bg-slate-50 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={contactFlowSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md"
                      >
                        {contactFlowSubmitting ? 'Sending OTP...' : 'Send Verification OTP'}
                      </button>
                    </div>
                  </form>
                )}

                {phoneChangeStep === 'verify-new-phone' && (
                  <form onSubmit={confirmPhoneChangeRequest} className="space-y-5">
                    <p className="text-xs text-slate-600">Enter the 6-digit 2Factor SMS verification code sent to: <strong>{newPhoneCountryCode} {newPhone}</strong>.</p>
                    <div className="flex gap-2.5 justify-start">
                      {phoneChangeOtp.map((digit, idx) => (
                        <input
                          key={idx}
                          type="text"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => {
                            if (e.target.value && !/^\d$/.test(e.target.value)) return;
                            const newOtp = [...phoneChangeOtp];
                            newOtp[idx] = e.target.value;
                            setPhoneChangeOtp(newOtp);
                            if (e.target.value && idx < 5) {
                              const next = document.getElementById(`phone-otp-new-${idx + 1}`);
                              next?.focus();
                            }
                          }}
                          id={`phone-otp-new-${idx}`}
                          className="w-10 h-12 text-center bg-white border border-slate-350 text-slate-800 text-lg font-bold rounded-xl outline-none"
                        />
                      ))}
                    </div>
                    {contactFlowError && <p className="text-xs text-red-500">{contactFlowError}</p>}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setPhoneChangeStep(null)}
                        className="px-4 py-2 border border-slate-350 rounded-xl text-xs font-semibold hover:bg-slate-50 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={contactFlowSubmitting}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md"
                      >
                        {contactFlowSubmitting ? 'Confirming...' : 'Verify & Confirm'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit(onProfileSubmit)} className="space-y-6 text-left">

                {/* Identity details (Not Editable email) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">First Name</label>
                    <input
                      type="text"
                      onKeyDown={(e) => {
                        if (e.key === ' ' && e.currentTarget.selectionStart === 0) {
                          e.preventDefault();
                        }
                      }}
                      className="bg-white border border-slate-350 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4"
                      {...register('firstName')}
                    />
                    {errors.firstName && <span className="text-xs text-red-500">{errors.firstName.message}</span>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Last Name</label>
                    <input
                      type="text"
                      onKeyDown={(e) => {
                        if (e.key === ' ' && e.currentTarget.selectionStart === 0) {
                          e.preventDefault();
                        }
                      }}
                      className="bg-white border border-slate-355 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4"
                      {...register('lastName')}
                    />
                    {errors.lastName && <span className="text-xs text-red-500">{errors.lastName.message}</span>}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    Verified Identity Email <Shield className="w-3.5 h-3.5 text-emerald-600" />
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      disabled
                      value={user?.email}
                      className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-500 text-xs outline-none cursor-not-allowed flex-1"
                    />
                    {user?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={startEmailChange}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all"
                      >
                        Change Email
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-450 font-semibold">
                    {user?.role === 'employee'
                      ? 'Assigned by your administrator — contact them to change this.'
                      : 'Your email is verified and cannot be changed directly.'}
                  </span>
                </div>

                <hr className="border-slate-200" />

                {/* Contact & Personal details (STACKED rows as per C6 / C7 instructions) */}
                <div className="flex flex-col gap-4">
                  {user?.isPhoneVerified ? (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        Verified Phone Number <Shield className="w-3.5 h-3.5 text-emerald-600" />
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          disabled
                          value={`${user.countryCode} ${user.phone}`}
                          className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-500 text-xs outline-none cursor-not-allowed flex-1"
                        />
                        {(user?.role === 'admin' || user?.role === 'employee') && (
                          <button
                            type="button"
                            onClick={startPhoneChange}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all"
                          >
                            Change Phone
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <PhoneInput
                      label="Phone Number"
                      error={errors.phone?.message}
                      phoneRegister={register('phone')}
                      countryCodeRegister={register('countryCode')}
                      setValue={setValue}
                      watchedCode={watchedCountryCode}
                    />
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Gender</label>
                    <div className="flex gap-4 items-center h-10 px-2">
                      {['male', 'female', 'other'].map((g) => (
                        <label key={g} className="flex items-center gap-2 cursor-pointer text-slate-600 text-xs capitalize select-none font-semibold">
                          <input
                            type="radio"
                            value={g}
                            className="w-4 h-4 text-blue-600 bg-white border-slate-300 focus:ring-blue-500/20 focus:ring-2"
                            {...register('gender')}
                          />
                          {g}
                        </label>
                      ))}
                    </div>
                    {errors.gender && <span className="text-xs text-red-500">{errors.gender.message}</span>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Date of Birth</label>
                    <input
                      type="date"
                      max={todayString}
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-white border border-slate-350 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4 cursor-pointer"
                      {...register('dateOfBirth')}
                    />
                    {errors.dateOfBirth && <span className="text-xs text-red-500">{errors.dateOfBirth.message}</span>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Preferred Contact Time (IST)</label>
                    <input
                      type="time"
                      value={convert12to24(watch('preferredContactTime'))}
                      onChange={(e) => {
                        const val12 = convert24to12(e.target.value);
                        setValue('preferredContactTime', val12, { shouldValidate: true });
                      }}
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-white border border-slate-350 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4 cursor-pointer"
                    />
                    <input type="hidden" {...register('preferredContactTime')} />
                    {errors.preferredContactTime && <span className="text-xs text-red-500">{errors.preferredContactTime.message}</span>}
                  </div>
                </div>

                <hr className="border-slate-200" />

                {/* Cascading location SearchableSelect inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <SearchableSelect
                      label="Country"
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
                      label="State"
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
                      label="City"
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

                <div className="pt-2">
                  <label className="flex items-center gap-3 cursor-pointer text-slate-600 text-xs leading-normal select-none font-semibold">
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 bg-white"
                      {...register('newsletterSubscribed')}
                    />
                    <span>Subscribe to the corporate monthly newsletter.</span>
                  </label>
                </div>

                {/* Form-level Error Box (Inline) */}
                {formError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal animate-pulse">
                    {formError}
                  </div>
                )}

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 mt-6">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-850 hover:bg-slate-50 text-xs font-semibold transition-all outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-slate-100 px-8 py-3 rounded-xl text-xs font-bold shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed outline-none"
                  >
                    {isSubmitting ? 'Updating Settings...' : 'Save Profile Settings'}
                  </button>
                </div>

              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
