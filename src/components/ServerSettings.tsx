// Profile → Server: choose which CactusMart backend the app talks to.
//
// The APK has a server address built in (e.g. your PC on Wi-Fi). Typing a
// public address here (a hosted backend, or a tunnel to your PC) lets the same
// app work over mobile data and anywhere else, without rebuilding.
import { useState } from 'react';
import { View } from 'react-native';
import { useConnection } from '@/context/ConnectionContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { DEFAULT_API_URL, getApiUrl, hasServerOverride, normalizeServerUrl, setServerOverride } from '@/lib/config';
import { confirmAsync } from '@/lib/dialogs';
import { space } from '@/lib/theme';
import { Button, Card, Input, Txt } from './ui';

async function canReach(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${url}/api/ping`, { signal: controller.signal, credentials: 'omit' });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function ServerSettings() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { retry, refreshAll } = useConnection();
  const [current, setCurrent] = useState(getApiUrl());
  const [custom, setCustom]   = useState(hasServerOverride());
  const [input, setInput]     = useState(hasServerOverride() ? getApiUrl() : '');
  const [error, setError]     = useState('');
  const [busy, setBusy]       = useState(false);

  const apply = async (url: string | null) => {
    await setServerOverride(url);
    setCurrent(getApiUrl());
    setCustom(hasServerOverride());
    await retry();        // update the online/offline banner
    refreshAll();         // reload every screen from the new server
  };

  const save = async () => {
    const url = normalizeServerUrl(input);
    if (!url) { setError('Enter a full address starting with http:// or https://'); return; }
    setError('');
    setBusy(true);
    try {
      const ok = await canReach(url);
      if (!ok && !(await confirmAsync('Server not reachable', `Can't reach ${url} right now. Use it anyway?`, 'Use anyway'))) return;
      await apply(url);
      showToast(ok ? 'Connected to the new server ✅' : 'Server saved (not reachable yet)', ok ? 'success' : 'info');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    try {
      await apply(null);
      setInput('');
      showToast('Using the built-in server address', 'info');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: space.sm }}>
      <Txt variant="title">Server</Txt>
      <Txt variant="small">
        Using {custom ? 'a custom address' : 'the built-in address'}:{'\n'}
        <Txt variant="label">{current}</Txt>
      </Txt>
      <Txt variant="small">
        To use the app on mobile data, enter a public address for your backend, e.g. your hosted server or a tunnel such as https://….trycloudflare.com.
      </Txt>
      <Input placeholder="https://api.your-domain.com" value={input} onChangeText={setInput} error={error}
        autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Save and test" size="sm" loading={busy} onPress={save} style={{ flex: 1 }} />
        {custom && <Button title="Use built-in" size="sm" variant="secondary" disabled={busy} onPress={reset} style={{ flex: 1 }} />}
      </View>
      {custom && <Txt variant="small" color={colors.textFaint}>Built-in address: {DEFAULT_API_URL}</Txt>}
    </Card>
  );
}
