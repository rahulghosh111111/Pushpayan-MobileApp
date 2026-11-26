// Landing spot for the Google sign-in redirect (cactusmart://auth/google?code=…).
// The login screen already receives the result from the sign-in window, so
// this screen only finishes the web popup and steps out of the way.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Loading } from '@/components/ui';

if (Platform.OS === 'web') WebBrowser.maybeCompleteAuthSession();

export default function GoogleRedirect() {
  useEffect(() => {
    const t = setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/')), 50);
    return () => clearTimeout(t);
  }, []);
  return <Loading label="Signing you in…" />;
}
