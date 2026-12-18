import type { Session } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import {
  createAppError,
  createAppErrorFromSupabaseError,
} from '@/src/features/supabase/appError';

export type SignUpResult =
  | {
      status: 'signed_in';
      session: Session;
    }
  | {
      status: 'email_confirmation_required';
    };

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw createAppErrorFromSupabaseError(error, 'auth.getSession');
  }

  return data.session;
}

export function onAuthSessionChange(
  listener: (session: Session | null) => void,
) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    listener(session);
  });

  return data.subscription;
}

export async function signUpWithEmailPassword(params: {
  email: string;
  password: string;
}): Promise<SignUpResult> {
  validateEmailPassword(params.email, params.password);

  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
  });

  if (error) {
    throw createAppError({
      code: 'SIGN_UP_FAILED',
      kind: 'auth',
      message: '登録できませんでした。入力内容を確認してもう一度お試しください。',
      developerMessage: `auth.signUp: ${error.message}${
        error.code ? ` (${error.code})` : ''
      }`,
    });
  }

  if (!data.session) {
    return { status: 'email_confirmation_required' };
  }

  return { status: 'signed_in', session: data.session };
}

export async function signInWithEmailPassword(params: {
  email: string;
  password: string;
}) {
  validateEmailPassword(params.email, params.password);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email,
    password: params.password,
  });

  if (error) {
    throw createAppError({
      code: 'SIGN_IN_FAILED',
      kind: 'auth',
      message: 'ログインできませんでした。メールアドレスとパスワードを確認してください。',
      developerMessage: `auth.signInWithPassword: ${error.message}${
        error.code ? ` (${error.code})` : ''
      }`,
    });
  }

  if (!data.session) {
    throw createAppError({
      code: 'SIGN_IN_FAILED',
      kind: 'auth',
      message: 'ログインできませんでした。メールアドレスとパスワードを確認してください。',
      developerMessage: 'auth.signInWithPassword returned no session',
    });
  }

  return data.session;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw createAppErrorFromSupabaseError(error, 'auth.signOut');
  }
}

function validateEmailPassword(email: string, password: string) {
  if (!email.trim() || !password) {
    throw createAppError({
      code: 'EMAIL_PASSWORD_REQUIRED',
      kind: 'validation',
      message: 'メールアドレスとパスワードを入力してください。',
      developerMessage: 'email or password is empty',
    });
  }
}
