import { create } from 'zustand';

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode: string;
  gender: 'male' | 'female' | 'other';
  dateOfBirth: string;
  preferredContactTime: string;
  country: string;
  state: string;
  city: string;
  profilePicture: string;
  profilePicturePublicId: string;
  isVerified: boolean;
  isPhoneVerified: boolean;
  phoneVerified?: boolean;
  profileCompleted?: boolean;
  role: 'admin' | 'employee';
  employeeStatus: 'invited' | 'pending_profile' | 'pending_verification' | 'active' | 'temporary_blocked' | 'permanent_blocked';
  employeeId?: string;
  tempPasswordChanged: boolean;
  newsletterSubscribed: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  tempEmailForVerification: string | null;
  tempPurposeForVerification: 'register' | 'forgot_password' | null;
  searchQuery: string;
  setUser: (user: User | null) => void;
  setTempVerification: (email: string, purpose: 'register' | 'forgot_password') => void;
  clearTempVerification: () => void;
  setSearchQuery: (query: string) => void;
  initialize: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  tempEmailForVerification: null,
  tempPurposeForVerification: null,
  searchQuery: '',
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setTempVerification: (email, purpose) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth.tempEmail', email);
      localStorage.setItem('auth.tempPurpose', purpose);
    }
    set({ tempEmailForVerification: email, tempPurposeForVerification: purpose });
  },
  clearTempVerification: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth.tempEmail');
      localStorage.removeItem('auth.tempPurpose');
      localStorage.removeItem('auth.otpExpiry');
    }
    set({ tempEmailForVerification: null, tempPurposeForVerification: null });
  },
  setSearchQuery: (query) => set({ searchQuery: query }),
  initialize: (user) => set({ user, isAuthenticated: !!user, isInitialized: true }),
  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth.tempEmail');
      localStorage.removeItem('auth.tempPurpose');
      localStorage.removeItem('auth.otpExpiry');
    }
    set({ user: null, isAuthenticated: false, tempEmailForVerification: null, tempPurposeForVerification: null, searchQuery: '' });
  },
}));
export default useAuthStore;
