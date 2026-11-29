import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { api } from '../services/api';
import { AppUser } from '../types';

export interface RegisterResult {
  requiresEmailVerification: boolean;
  requiresAdminApproval?: boolean;
  email: string;
  message: string;
  accessToken?: string;
  user?: AppUser;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    confirmAdult?: boolean,
  ) => Promise<RegisterResult>;
  loginWithGoogle: (credential: string) => Promise<void>;
  verifyEmail: (token: string) => Promise<{ message: string }>;
  resendVerification: (email: string) => Promise<{ message: string }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AppUser | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    // Limpa eventual token legado do localStorage (sessão agora usa cookie HttpOnly)
    localStorage.removeItem('qm_token');

    try {
      const { data } = await api.get<AppUser>('/auth/me');
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const { data } = await api.post<{ user: AppUser }>('/auth/login', {
      email,
      password,
    });
    localStorage.removeItem('qm_token');
    setUser(data.user);
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    confirmAdult?: boolean,
  ): Promise<RegisterResult> => {
    const { data } = await api.post<RegisterResult>('/auth/register', {
      name,
      email,
      password,
      ...(confirmAdult !== undefined ? { confirmAdult } : {}),
    });
    if (!data.requiresEmailVerification && data.user) {
      localStorage.removeItem('qm_token');
      setUser(data.user);
    }
    return data;
  };

  const loginWithGoogle = async (credential: string) => {
    const { data } = await api.post<{ user: AppUser }>('/auth/google', {
      credential,
    });
    localStorage.removeItem('qm_token');
    setUser(data.user);
  };

  const verifyEmail = async (token: string) => {
    const { data } = await api.post<{
      verified: boolean;
      user: AppUser;
      message: string;
    }>('/auth/verify-email', { token });
    localStorage.removeItem('qm_token');
    setUser(data.user);
    return { message: data.message };
  };

  const resendVerification = async (email: string) => {
    const { data } = await api.post<{ message: string }>(
      '/auth/resend-verification',
      { email },
    );
    return data;
  };

  const logout = () => {
    localStorage.removeItem('qm_token');
    setUser(null);
    api.post('/auth/logout').catch(() => undefined);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        loginWithGoogle,
        verifyEmail,
        resendVerification,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
