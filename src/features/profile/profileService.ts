import { supabase } from '@/lib/supabase';
import { createAppError, createAppErrorFromSupabaseError } from '@/src/features/supabase/appError';

export type Profile = {
  id: string;
  display_name: string;
  timezone: string;
  created_at: string;
  updated_at: string;
};

export async function getOwnProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, timezone, created_at, updated_at')
    .eq('id', userId)
    .single();

  if (error) {
    throw createAppErrorFromSupabaseError(error, 'profiles.selectOwn');
  }

  if (!data) {
    throw createAppError({
      code: 'UNKNOWN_ERROR',
      kind: 'rpc',
      message: 'プロフィールを取得できませんでした。',
      developerMessage: 'profiles.selectOwn returned no row',
    });
  }

  return data;
}
