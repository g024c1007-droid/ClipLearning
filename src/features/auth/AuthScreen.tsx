import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppError } from '../supabase/appError';
import { toAuthScreenError, useAuth } from './AuthProvider';

type AuthMode = 'signIn' | 'signUp';

export function AuthScreen() {
  const { authNotice, clearAuthNotice, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const title = mode === 'signIn' ? 'ログイン' : '新規登録';
  const submitLabel = mode === 'signIn' ? 'ログインする' : '登録する';
  const switchLabel =
    mode === 'signIn'
      ? 'アカウントを作成する'
      : 'すでにアカウントをお持ちの方';

  async function handleSubmit() {
    setIsSubmitting(true);
    setError(null);
    clearAuthNotice();

    try {
      if (mode === 'signIn') {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password);
      }
    } catch (caughtError) {
      setError(toAuthScreenError(caughtError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.appName}>ClipLearning</Text>
        <Text style={styles.title}>{title}</Text>
      </View>

      <View style={styles.form}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isSubmitting}
          inputMode="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="メールアドレス"
          style={styles.input}
          textContentType="emailAddress"
          value={email}
        />
        <TextInput
          editable={!isSubmitting}
          onChangeText={setPassword}
          placeholder="パスワード"
          secureTextEntry
          style={styles.input}
          textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
          value={password}
        />

        {authNotice && <Text style={styles.notice}>{authNotice}</Text>}
        {error && <Text style={styles.error}>{error.message}</Text>}

        <Pressable
          disabled={isSubmitting}
          onPress={handleSubmit}
          style={({ pressed }) => [
            styles.primaryButton,
            (pressed || isSubmitting) && styles.pressed,
          ]}>
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>{submitLabel}</Text>
          )}
        </Pressable>

        <Pressable
          disabled={isSubmitting}
          onPress={() => {
            setMode((current) =>
              current === 'signIn' ? 'signUp' : 'signIn',
            );
            setError(null);
            clearAuthNotice();
          }}
          style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{switchLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#f8fafc',
  },
  header: {
    marginBottom: 28,
  },
  appName: {
    color: '#2563eb',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0,
  },
  title: {
    marginTop: 8,
    color: '#0f172a',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0,
  },
  form: {
    gap: 14,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 14,
    backgroundColor: '#fff',
    color: '#0f172a',
    fontSize: 16,
  },
  notice: {
    color: '#166534',
    fontSize: 14,
    lineHeight: 20,
  },
  error: {
    color: '#b91c1c',
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#2563eb',
  },
  pressed: {
    opacity: 0.72,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#2563eb',
    fontSize: 15,
    fontWeight: '700',
  },
});
