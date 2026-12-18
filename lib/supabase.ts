import 'expo-sqlite/localStorage/install';
import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error('EXPO_PUBLIC_SUPABASE_URL が設定されていません。');
}

if (!supabaseAnonKey) {
  throw new Error('EXPO_PUBLIC_SUPABASE_ANON_KEY が設定されていません。');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

declare global {
  // Keeps Expo Fast Refresh from registering multiple Supabase AppState hooks.
  // eslint-disable-next-line no-var
  var __CLIPLEARNING_SUPABASE_APP_STATE_SUBSCRIPTION__:
    | { remove: () => void }
    | undefined;
}

if (
  Platform.OS !== 'web' &&
  !globalThis.__CLIPLEARNING_SUPABASE_APP_STATE_SUBSCRIPTION__
) {
  globalThis.__CLIPLEARNING_SUPABASE_APP_STATE_SUBSCRIPTION__ =
    AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
        return;
      }

      supabase.auth.stopAutoRefresh();
    });
}
