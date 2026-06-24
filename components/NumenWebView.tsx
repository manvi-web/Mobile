/**
 * NumenWebView — renders the real Numen web app (numenrefactor) inside the
 * mobile shell, so the app IS the website in mobile view: every page, the
 * docked chatbot, and the existing auth all work exactly as on the web.
 *
 * The target URL is configured in app.json → expo.extra.numenUrl so it can
 * point at a deployed build of the refactor (or a LAN dev server during
 * development) without touching code.
 */
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewNavigation } from 'react-native-webview';

import { Numen } from '@/constants/theme';

const NUMEN_URL: string =
  (Constants.expoConfig?.extra as any)?.numenUrl || 'https://numen.clovertex.net';

// Force the web app to lay out at device width (the responsive / Ctrl+Shift+I
// view) even if a page ships a wider viewport tag.
const VIEWPORT_FIX = `
  (function() {
    var v = document.querySelector('meta[name=viewport]');
    if (!v) { v = document.createElement('meta'); v.name = 'viewport'; document.head.appendChild(v); }
    v.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
  })();
  true;
`;

function hostOf(url: string): string {
  const m = url.match(/^[a-z]+:\/\/([^/]+)/i);
  return m ? m[1] : '';
}

export default function NumenWebView() {
  const webRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const canGoBackRef = useRef(false);

  // Android hardware back → navigate the web history before exiting.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (canGoBackRef.current) {
          webRef.current?.goBack();
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [])
  );

  const onNavChange = (nav: WebViewNavigation) => {
    canGoBackRef.current = nav.canGoBack;
  };

  // Keep navigation that stays on the Numen host inside the WebView; open truly
  // external links (other domains, mailto, tel) in the system browser.
  const onShouldStart = (req: { url: string }) => {
    const url = req.url;
    if (/^(mailto:|tel:|sms:)/i.test(url)) {
      WebBrowser.openBrowserAsync(url).catch(() => {});
      return false;
    }
    const target = hostOf(url);
    const home = hostOf(NUMEN_URL);
    // Allow same-host + Okta auth redirects (login lives on *.okta.com).
    if (!target || target === home || /okta\.com$/i.test(target) || /amazonaws\.com$/i.test(target)) {
      return true;
    }
    WebBrowser.openBrowserAsync(url).catch(() => {});
    return false;
  };

  const reload = () => {
    setError(false);
    setLoading(true);
    webRef.current?.reload();
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {error ? (
        <View style={styles.center}>
          <Text style={styles.errTitle}>Can’t reach Numen</Text>
          <Text style={styles.errText}>{NUMEN_URL}</Text>
          <TouchableOpacity style={styles.retry} onPress={reload} activeOpacity={0.85}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <WebView
            ref={webRef}
            source={{ uri: NUMEN_URL }}
            originWhitelist={['*']}
            // Auth persistence (cookies + localStorage) so login survives.
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            domStorageEnabled
            javaScriptEnabled
            // UX
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled
            decelerationRate="normal"
            injectedJavaScript={VIEWPORT_FIX}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => setLoading(false)}
            onNavigationStateChange={onNavChange}
            onShouldStartLoadWithRequest={onShouldStart}
            onError={() => {
              setLoading(false);
              setError(true);
            }}
            onHttpError={() => setLoading(false)}
            style={styles.web}
            // Let the chatbot file uploads / media work on Android.
            allowFileAccess
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
          />
          {loading ? (
            <View style={styles.loader} pointerEvents="none">
              <ActivityIndicator size="large" color={Numen.color.primary} />
            </View>
          ) : null}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Numen.color.surface },
  web: { flex: 1, backgroundColor: Numen.color.surface },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffffcc',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  errTitle: { fontSize: 18, fontWeight: '800', color: Numen.color.heading },
  errText: { fontSize: 13, color: Numen.color.textFaint, textAlign: 'center' },
  retry: {
    marginTop: 8,
    backgroundColor: Numen.color.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
  },
  retryText: { color: '#fff', fontWeight: '800' },
});
