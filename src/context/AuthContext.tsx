import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/apiClient';
import { authService } from '../services/authService';
import type {
  AuthResponse,
  CreateOrganizationPayload,
  JoinOrganizationPayload,
  LoginPayload,
  Organization,
  User,
} from '../types/auth';

export interface ToastNotification {
  id: number;
  type: 'success' | 'error';
  message: string;
}

interface AuthContextValue {
  user: User | null;
  organization: Organization | null;
  isInitializing: boolean;
  isAuthenticated: boolean;
  toast: ToastNotification | null;
  login: (payload: LoginPayload) => Promise<AuthResponse>;
  signupCreateOrganization: (payload: CreateOrganizationPayload) => Promise<AuthResponse>;
  signupJoinOrganization: (payload: JoinOrganizationPayload) => Promise<AuthResponse>;
  logout: () => void;
  refreshSession: () => Promise<void>;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  dismissToast: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const dismissToast = useCallback(() => setToast(null), []);

  const notifySuccess = useCallback((message: string) => {
    setToast({ id: Date.now(), type: 'success', message });
  }, []);

  const notifyError = useCallback((message: string) => {
    setToast({ id: Date.now(), type: 'error', message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const applyAuthSession = useCallback(
    (auth: AuthResponse, rememberMe: boolean) => {
      setStoredToken(auth.access_token, rememberMe);
      setUser(auth.user);
      setOrganization(auth.organization);
    },
    []
  );

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setOrganization(null);
      setIsInitializing(false);
      return;
    }

    try {
      const me = await authService.fetchCurrentUser();
      setUser(me.user);
      setOrganization(me.organization);
    } catch {
      clearStoredToken();
      setUser(null);
      setOrganization(null);
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthResponse> => {
      const response = await authService.login(payload);
      applyAuthSession(response, payload.remember_me);
      notifySuccess(`Welcome back, ${response.user.full_name}.`);
      return response;
    },
    [applyAuthSession, notifySuccess]
  );

  const signupCreateOrganization = useCallback(
    async (payload: CreateOrganizationPayload): Promise<AuthResponse> => {
      const response = await authService.signupCreateOrganization(payload);
      applyAuthSession(response, false);
      notifySuccess(
        `${response.organization.name} created! You are signed in as Organization Admin.`
      );
      return response;
    },
    [applyAuthSession, notifySuccess]
  );

  const signupJoinOrganization = useCallback(
    async (payload: JoinOrganizationPayload): Promise<AuthResponse> => {
      const response = await authService.signupJoinOrganization(payload);
      applyAuthSession(response, false);
      notifySuccess(`Joined ${response.organization.name} successfully.`);
      return response;
    },
    [applyAuthSession, notifySuccess]
  );

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setOrganization(null);
    notifySuccess('You have been signed out.');
  }, [notifySuccess]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      organization,
      isInitializing,
      isAuthenticated: Boolean(user && organization),
      toast,
      login,
      signupCreateOrganization,
      signupJoinOrganization,
      logout,
      refreshSession,
      notifySuccess,
      notifyError,
      dismissToast,
    }),
    [
      user,
      organization,
      isInitializing,
      toast,
      login,
      signupCreateOrganization,
      signupJoinOrganization,
      logout,
      refreshSession,
      notifySuccess,
      notifyError,
      dismissToast,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
