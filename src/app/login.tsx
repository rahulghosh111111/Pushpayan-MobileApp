// Log in / create an account (opens as a modal). Same rules as the website.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { BrandMark } from '@/components/BrandMark';
import { Button, Card, Input, Screen, Segmented, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { EMAIL_RE } from '@/lib/format';
import { space } from '@/lib/theme';

type Mode = 'login' | 'register';

export default function LoginScreen() {
  const { reason, mode: initialMode } = useLocalSearchParams<{ reason?: string; mode?: Mode }>();
  const { colors } = useTheme();
  const { login, register } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode]         = useState<Mode>(initialMode === 'register' ? 'register' : 'login');
  const [username, setUsername] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const [busy, setBusy]         = useState(false);
  const [apiError, setApiError] = useState('');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const validate = () => {
    const e: Record<string, string> = {};
    if (mode === 'register' && username.trim().length < 3) e.username = 'At least 3 characters';
    if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email';
    if (mode === 'login' && !password) e.password = 'Password is required';
    if (mode === 'register' && password.length < 6) e.password = 'At least 6 characters';
    if (mode === 'register' && confirm !== password) e.confirm = 'Passwords do not match';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    setApiError('');
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        showToast('Welcome back! 🌸');
      } else {
        await register(username.trim(), email.trim(), password);
        showToast('Account created! Welcome to Pushpayan 🌸');
      }
      close();
    } catch (err) {
      setApiError(errorMessage(err, 'Something went wrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <BrandMark size={72} style={{ marginBottom: 4 }} />
          <Txt variant="title" bold color={colors.heading} style={{ letterSpacing: 2.5 }}>PUSHPAYAN</Txt>
          <Txt variant="small" style={{ letterSpacing: 5, marginTop: -4 }}>NURSERY</Txt>
          <Txt variant="muted" style={{ textAlign: 'center' }}>{reason || 'Log in to shop, bid and track your orders.'}</Txt>
        </View>

        <Segmented<Mode>
          options={[{ value: 'login', label: 'Log in' }, { value: 'register', label: 'Register' }]}
          value={mode}
          onChange={m => { setMode(m); setErrors({}); setApiError(''); }}
        />

        <Card style={{ gap: space.md }}>
          {mode === 'register' && (
            <Input label="Username" value={username} onChangeText={setUsername} error={errors.username}
              placeholder="plant_lover" autoCapitalize="none" autoComplete="username" textContentType="username" />
          )}
          <Input label="Email" value={email} onChangeText={setEmail} error={errors.email}
            placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
          <Input label="Password" value={password} onChangeText={setPassword} error={errors.password}
            placeholder="••••••••" secureTextEntry autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            textContentType={mode === 'login' ? 'password' : 'newPassword'} onSubmitEditing={mode === 'login' ? submit : undefined} />
          {mode === 'register' && (
            <Input label="Confirm password" value={confirm} onChangeText={setConfirm} error={errors.confirm}
              placeholder="••••••••" secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
          )}
          {apiError ? <Txt variant="small" color={colors.danger}>{apiError}</Txt> : null}
          <Button title={mode === 'login' ? 'Log in' : 'Create account'} size="lg" loading={busy} onPress={submit} />
        </Card>

        <Button title="Not now" variant="ghost" onPress={close} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
