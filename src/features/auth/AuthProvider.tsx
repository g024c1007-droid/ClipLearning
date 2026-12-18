import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  getCurrentSession,
  onAuthSessionChange,
  signInWithEmailPassword,
  signOut as signOutService,
  signUpWithEmailPassword,
} from './authService';
import { clearQuestionDraftsForUser } from '../questions/questionDraftStorage';
import { AppError, createAppErrorFromUnknown } from '../supabase/appError';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  user: User | null;
  authNotice: string | null;
  clearAuthNotice: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    getCurrentSession()
      .then((restoredSession) => {
        if (!isMounted) {
          return;
        }

        setSession(restoredSession);
        setStatus(restoredSession ? 'authenticated' : 'unauthenticated');
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        setSession(null);
        setStatus('unauthenticated');
      });

    const subscription = onAuthSessionChange((nextSession) => {
      setSession(nextSession);
      setStatus(nextSession ? 'authenticated' : 'unauthenticated');
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthNotice(null);
    const nextSession = await signInWithEmailPassword({ email, password });
    setSession(nextSession);
    setStatus('authenticated');
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    setAuthNotice(null);
    const result = await signUpWithEmailPassword({ email, password });

    if (result.status === 'email_confirmation_required') {
      setSession(null);
      setStatus('unauthenticated');
      setAuthNotice(
        '確認メールを送信しました。メール確認後にログインしてください',
      );
      return;
    }

    setSession(result.session);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    const currentUserId = session?.user.id ?? null;
    await signOutService();
    if (currentUserId) {
      clearQuestionDraftsForUser(currentUserId);
    }
    setSession(null);
    setStatus('unauthenticated');
  }, [session?.user.id]);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user: session?.user ?? null,
      authNotice,
      clearAuthNotice,
      signIn,
      signUp,
      signOut,
    }),
    [authNotice, clearAuthNotice, session, signIn, signOut, signUp, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return value;
}

export function toAuthScreenError(error: unknown): AppError {
  return createAppErrorFromUnknown(error, 'auth screen');
}
