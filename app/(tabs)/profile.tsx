import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ErrorState, LoadingState } from '@/src/components/learning/ScreenState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { getOwnProfile, Profile } from '@/src/features/profile/profileService';
import { AppError, createAppErrorFromUnknown } from '@/src/features/supabase/appError';

export default function ProfileScreen() {
  const { signOut, user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!user?.id) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      setProfile(await getOwnProfile(user.id));
    } catch (caughtError) {
      setError(createAppErrorFromUnknown(caughtError, 'profile.getOwnProfile'));
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSignOut() {
    setIsSigningOut(true);
    setError(null);

    try {
      await signOut();
    } catch (caughtError) {
      setError(createAppErrorFromUnknown(caughtError, 'profile.signOut'));
      setIsSigningOut(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>プロフィール</Text>
        <Text style={styles.subtitle}>基本アカウント情報</Text>
      </View>

      {isLoading && !profile ? <LoadingState message="プロフィールを読み込んでいます..." /> : null}

      {error ? (
        <ErrorState
          title="プロフィールを取得できませんでした"
          message={error.message}
          actionLabel="再読み込み"
          onAction={loadProfile}
        />
      ) : null}

      <View style={styles.panel}>
        <ProfileRow label="メールアドレス" value={user?.email ?? '未取得'} />
        <ProfileRow label="表示名" value={profile?.display_name ?? '読み込み中'} />
        <ProfileRow label="タイムゾーン" value={profile?.timezone ?? '読み込み中'} />
      </View>

      <Pressable
        disabled={isSigningOut}
        onPress={handleSignOut}
        style={({ pressed }) => [
          styles.signOutButton,
          (pressed || isSigningOut) && styles.pressed,
        ]}>
        <Text style={styles.signOutText}>
          {isSigningOut ? 'ログアウト中...' : 'ログアウト'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    gap: 18,
    paddingHorizontal: 18,
    paddingTop: 64,
    paddingBottom: 28,
    backgroundColor: '#f8fafc',
  },
  header: {
    gap: 6,
  },
  title: {
    color: '#0f172a',
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    color: '#64748b',
    fontSize: 14,
  },
  panel: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  row: {
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    padding: 16,
  },
  rowLabel: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '700',
  },
  rowValue: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
  },
  signOutButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1d4ed8',
  },
  signOutText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.72,
  },
});
