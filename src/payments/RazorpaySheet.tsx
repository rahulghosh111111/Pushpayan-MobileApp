// Razorpay Checkout on a PHONE.
// The official react-native-razorpay SDK is not available in Expo Go, so this
// opens Razorpay's own web checkout (checkout.js) inside a WebView. Card numbers
// and UPI PINs are typed into Razorpay's page and never reach CactusMart's code.
// The browser preview uses RazorpaySheet.web.tsx instead.
import { useMemo } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/context/ThemeContext';
import { fonts } from '@/lib/theme';
import { CHECKOUT_SCRIPT, checkoutOptions, type RazorpaySheetProps } from './types';

function checkoutHtml(options: object) {
  // Escape "<" so nothing in the data can close the <script> tag
  const json = JSON.stringify(options).replace(/</g, '\\u003c');
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#1a2e1a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center}</style>
</head><body><p>Opening secure payment…</p><script>
function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
var s=document.createElement('script');s.src=${JSON.stringify(CHECKOUT_SCRIPT)};
s.onerror=function(){send({type:'error',message:'Could not load the payment window. Check your internet connection and try again.'});};
s.onload=function(){try{
  var o=${json};var paid=false;
  o.handler=function(r){paid=true;send({type:'success',data:r});};
  o.modal={ondismiss:function(){if(!paid)send({type:'dismiss'});}};
  var rzp=new Razorpay(o);
  rzp.on('payment.failed',function(){/* Razorpay shows the reason and lets the customer retry */});
  rzp.open();
}catch(e){send({type:'error',message:String((e&&e.message)||e)});}};
document.head.appendChild(s);
</script></body></html>`;
}

export function RazorpaySheet({ params, verifying, onSuccess, onDismiss, onError }: RazorpaySheetProps) {
  const { colors } = useTheme();
  const html = useMemo(() => checkoutHtml(checkoutOptions(params, colors.primary)), [params, colors.primary]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'success') onSuccess(msg.data);
      else if (msg.type === 'dismiss') onDismiss();
      else if (msg.type === 'error') onError(msg.message ?? 'Payment window error');
    } catch { /* ignore unrelated messages */ }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={() => { if (!verifying) onDismiss(); }}>
      <SafeAreaView style={[styles.fill, { backgroundColor: colors.brandDark }]}>
        <View style={styles.bar}>
          <Text style={styles.barTitle}>🔒 Secure payment · Razorpay</Text>
          {!verifying && (
            <Pressable onPress={onDismiss} hitSlop={10} accessibilityRole="button">
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
          )}
        </View>
        <WebView
          style={styles.fill}
          originWhitelist={['*']}
          source={{ html }}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          // UPI apps (Google Pay, PhonePe, Paytm…) open through upi:// or intent:// links:
          // hand those to the phone instead of the WebView.
          onShouldStartLoadWithRequest={req => {
            if (/^(https?|about|data|blob):/i.test(req.url)) return true;
            Linking.openURL(req.url).catch(() => {});
            return false;
          }}
          onError={() => onError('Could not open the payment window. Check your internet connection.')}
        />
        {verifying && (
          <View style={styles.overlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.overlayText}>Confirming your payment…</Text>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill:        { flex: 1 },
  bar:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  barTitle:    { color: '#fff', fontFamily: fonts.semibold, fontSize: 15 },
  cancel:      { color: '#bce1b6', fontFamily: fonts.semibold, fontSize: 15 },
  overlay:     { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', gap: 12 },
  overlayText: { color: '#fff', fontFamily: fonts.medium, fontSize: 15 },
});
