// Log in / create an account (opens as a modal). Same rules as the website:
//  • "Continue with Google" (when the server has Google sign-in set up)
//  • Register with a Gmail address + strong password → 6-digit code by email
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { BrandMark } from '@/components/BrandMark';
import { Button, Card, Input, Screen, Segmented, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { EMAIL_RE } from '@/lib/format';
import { fonts, radius, space } from '@/lib/theme';

type Mode = 'login' | 'register';

const GMAIL_RE = /^[a-z0-9](?:[a-z0-9.+_-]{0,62}[a-z0-9])?@(gmail|googlemail)\.com$/i;
const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: '8+ characters',        test: p => p.length >= 8 },
  { label: 'Upper & lower case',   test: p => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: 'A number',             test: p => /\d/.test(p) },
  { label: 'A symbol (! @ # $ …)', test: p => /[^A-Za-z0-9]/.test(p) },
];

export default function LoginScreen() {
  const { reason, mode: initialMode } = useLocalSearchParams<{ reason?: string; mode?: Mode }>();
  const { colors } = useTheme();
  const { login, register, verifyCode, resendCode, googleSignIn } = useAuth();
  const { config } = useStoreConfig();
  const { showToast } = useToast();

  const [mode, setMode]         = useState<Mode>(initialMode === 'register' ? 'register' : 'login');
  const [username, setUsername] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const [busy, setBusy]         = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [apiError, setApiError] = useState('');
  // Code step
  const [codeFor, setCodeFor]   = useState<string | null>(null);
  const [code, setCode]         = useState('');
  const [waitSecs, setWaitSecs] = useState(0);

  useEffect(() => {
    if (waitSecs <= 0) return;
    const t = setTimeout(() => setWaitSecs(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [waitSecs]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const validate = () => {
    const e: Record<string, string> = {};
    if (mode === 'register' && !/^[A-Za-z0-9_.-]{3,30}$/.test(username.trim())) e.username = '3–30 letters, numbers, . _ or -';
    if (mode === 'login' && !EMAIL_RE.test(email.trim())) e.email = 'Enter your email';
    if (mode === 'register' && !GMAIL_RE.test(email.trim())) e.email = 'Use your Gmail address (…@gmail.com)';
    if (mode === 'login' && !password) e.password = 'Password is required';
    if (mode === 'register' && !PASSWORD_RULES.every(r => r.test(password))) e.password = 'Password does not meet all the rules below';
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
        close();
      } else {
        const sent = await register(username.trim(), email.trim().toLowerCase(), password);
        setCodeFor(sent.email); setCode(''); setWaitSecs(sent.resendInSeconds);
      }
    } catch (err) {
      setApiError(errorMessage(err, 'Something went wrong'));
    } finally {
      setBusy(false);
    }
  };

  const confirmCode = async () => {
    if (!codeFor) return;
    if (!/^\d{6}$/.test(code)) { setApiError('Enter the 6-digit code from the email'); return; }
    setBusy(true); setApiError('');
    try {
      await verifyCode(codeFor, code);
      showToast('Account created! Welcome to Pushpayan 🌸');
      close();
    } catch (err) {
      setApiError(errorMessage(err, 'Could not check the code'));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!codeFor || waitSecs > 0) return;
    setApiError('');
    try { const s = await resendCode(codeFor); setWaitSecs(s.resendInSeconds); showToast('A new code is on its way 📧', 'info'); }
    catch (err) { setApiError(errorMessage(err, 'Could not send a new code')); }
  };

  const withGoogle = async () => {
    if (!config.googleStartUrl) return;
    setGoogleBusy(true); setApiError('');
    try {
      if (await googleSignIn(config.googleStartUrl)) { showToast('Welcome! 🌸'); close(); }
    } catch (err) {
      setApiError(errorMessage(err, 'Google sign-in failed'));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <BrandMark size={72} style={{ marginBottom: 4 }} />
          <Txt variant="title" bold color={colors.heading} style={{ letterSpacing: 2.5 }}>PUSHPAYAN</Txt>
          <Txt variant="small" style={{ letterSpacing: 5, marginTop: -4 }}>NURSERY</Txt>
          {!codeFor && <Txt variant="muted" style={{ textAlign: 'center' }}>{reason || 'Log in to shop, bid and track your orders.'}</Txt>}
        </View>

        {codeFor ? (
          <Card style={{ gap: space.md }}>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Txt style={{ fontSize: 34 }}>📧</Txt>
              <Txt variant="title">Check your Gmail</Txt>
              <Txt variant="muted" style={{ textAlign: 'center' }}>We sent a 6-digit code to {codeFor}. It expires in 10 minutes.</Txt>
            </View>
            <Input label="Confirmation code" value={code} onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode"
              style={{ textAlign: 'center', fontSize: 26, letterSpacing: 10, fontFamily: fonts.bold }} onSubmitEditing={confirmCode} />
            {apiError ? <Txt variant="small" color={colors.danger}>{apiError}</Txt> : null}
            <Button title="Confirm & create account" size="lg" loading={busy} disabled={code.length !== 6} onPress={confirmCode} />
            <View style={styles.between}>
              <Button title="← Change details" variant="ghost" size="sm" onPress={() => { setCodeFor(null); setApiError(''); }} />
              <Button title={waitSecs > 0 ? `New code in ${waitSecs}s` : 'Send a new code'} variant="ghost" size="sm" disabled={waitSecs > 0} onPress={resend} />
            </View>
            <Txt variant="small" style={{ textAlign: 'center' }}>Can't find it? Check the Spam and Promotions folders.</Txt>
          </Card>
        ) : (
          <>
            {config.googleSignIn && config.googleStartUrl && (
              <>
                <Pressable onPress={withGoogle} disabled={googleBusy} accessibilityRole="button"
                  style={({ pressed }) => [styles.google, { borderColor: colors.border, backgroundColor: pressed ? colors.cardAlt : colors.card, opacity: googleBusy ? 0.6 : 1 }]}>
                  <Txt style={styles.gLogo}>G</Txt>
                  <Txt variant="label">{googleBusy ? 'Opening Google…' : 'Continue with Google'}</Txt>
                </Pressable>
                <View style={styles.orRow}>
                  <View style={[styles.line, { backgroundColor: colors.border }]} />
                  <Txt variant="small">OR</Txt>
                  <View style={[styles.line, { backgroundColor: colors.border }]} />
                </View>
              </>
            )}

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
              <Input label="Gmail address" value={email} onChangeText={setEmail} error={errors.email}
                placeholder="you@gmail.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
              <Input label="Password" value={password} onChangeText={setPassword} error={errors.password}
                placeholder={mode === 'login' ? '••••••••' : 'Create a strong password'} secureTextEntry autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                textContentType={mode === 'login' ? 'password' : 'newPassword'} onSubmitEditing={mode === 'login' ? submit : undefined} />
              {mode === 'register' && (
                <View style={styles.rules}>
                  {PASSWORD_RULES.map(r => {
                    const ok = r.test(password);
                    return <Txt key={r.label} variant="small" color={ok ? colors.primaryText : colors.textFaint} style={styles.rule}>{ok ? '✓' : '○'} {r.label}</Txt>;
                  })}
                </View>
              )}
              {mode === 'register' && (
                <Input label="Confirm password" value={confirm} onChangeText={setConfirm} error={errors.confirm}
                  placeholder="••••••••" secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
              )}
              {apiError ? <Txt variant="small" color={colors.danger}>{apiError}</Txt> : null}
              <Button title={mode === 'login' ? 'Log in' : 'Send confirmation code'} size="lg" loading={busy} onPress={submit} />
            </Card>
          </>
        )}

        <Button title="Not now" variant="ghost" onPress={close} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  google:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderRadius: radius.md, paddingVertical: 13 },
  gLogo:   { fontFamily: fonts.bold, fontSize: 18, color: '#4285F4' },
  orRow:   { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  line:    { flex: 1, height: 1 },
  rules:   { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  rule:    { width: '50%' },
});
