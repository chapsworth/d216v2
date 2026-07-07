import { useRef, useState, useCallback, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  BackHandler,
  Platform,
  ActivityIndicator,
  View,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import Constants from 'expo-constants';

// Keep splash visible until WebView loads
SplashScreen.preventAutoHideAsync();

// Dev server or production URL
const DEV_URL = 'http://localhost:5173';
const PROD_URL = 'https://staff.district216.com';
const WEB_APP_URL = __DEV__ ? DEV_URL : PROD_URL;

const SUPABASE_URL = 'https://vvzbaiqhbdolarshknuo.supabase.co';

// URLs that indicate an OAuth flow (must open in system browser)
function isOAuthUrl(url) {
  return (
    url.includes('accounts.google.com') ||
    url.includes('/auth/v1/authorize') ||
    url.includes('googleapis.com/identitytoolkit')
  );
}

export default function App() {
  const webViewRef = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Handle Android hardware back button
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const handler = () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    };
    BackHandler.addEventListener('hardwareBackPress', handler);
    return () => BackHandler.removeEventListener('hardwareBackPress', handler);
  }, [canGoBack]);

  // Listen for deep link redirects (OAuth callback)
  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleOAuthRedirect(url);
    });
    // Check if app was opened via a deep link
    Linking.getInitialURL().then((url) => {
      if (url) handleOAuthRedirect(url);
    });
    return () => subscription.remove();
  }, []);

  function handleOAuthRedirect(url) {
    if (!url) return;
    // Supabase redirects back with tokens in the hash fragment
    // e.g. district216://auth-callback#access_token=...&refresh_token=...
    const hashIndex = url.indexOf('#');
    if (hashIndex === -1) return;

    const fragment = url.substring(hashIndex + 1);
    const params = new URLSearchParams(fragment);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');

    if (accessToken && refreshToken) {
      // Inject the session into the WebView's Supabase client
      const js = `
        (function() {
          if (window.__supabaseClient) {
            window.__supabaseClient.auth.setSession({
              access_token: '${accessToken}',
              refresh_token: '${refreshToken}',
            }).then(() => {
              window.location.href = '/';
            });
          } else {
            // Fallback: store tokens and reload
            localStorage.setItem('supabase-auth-token', JSON.stringify({
              access_token: '${accessToken}',
              refresh_token: '${refreshToken}',
            }));
            window.location.href = '/';
          }
        })();
        true;
      `;
      webViewRef.current?.injectJavaScript(js);
    }
  }

  // Intercept navigation to OAuth URLs → open in system browser
  const onShouldStartLoadWithRequest = useCallback((request) => {
    if (isOAuthUrl(request.url)) {
      // Build the OAuth URL with redirect back to our app scheme
      const redirectUrl = Linking.createURL('auth-callback');
      let authUrl = request.url;

      // If this is a Supabase authorize URL, append redirect_to for our app
      if (request.url.includes('/auth/v1/authorize')) {
        const separator = request.url.includes('?') ? '&' : '?';
        authUrl = `${request.url}${separator}redirect_to=${encodeURIComponent(redirectUrl)}`;
      }

      WebBrowser.openAuthSessionAsync(authUrl, redirectUrl).then((result) => {
        if (result.type === 'success' && result.url) {
          handleOAuthRedirect(result.url);
        }
        WebBrowser.dismissBrowser();
      });
      return false; // Prevent WebView from loading this URL
    }
    return true;
  }, []);

  const onLoadEnd = useCallback(() => {
    setIsLoading(false);
    SplashScreen.hideAsync();
  }, []);

  const onNavigationStateChange = useCallback((navState) => {
    setCanGoBack(navState.canGoBack);
  }, []);

  // Inject CSS to handle iOS safe area and expose native flag
  const INJECTED_JS = `
    (function() {
      window.__EXPO_NATIVE__ = true;

      const style = document.createElement('style');
      style.textContent = \`
        :root {
          --safe-area-top: ${Constants.statusBarHeight}px;
        }
        body {
          -webkit-overflow-scrolling: touch;
          overscroll-behavior: none;
        }
        ::-webkit-scrollbar { display: none; }
      \`;
      document.head.appendChild(style);
    })();
    true;
  `;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar style="light" backgroundColor="#0f0a2e" />
        <WebView
          ref={webViewRef}
          source={{ uri: WEB_APP_URL }}
          style={styles.webview}
          onLoadEnd={onLoadEnd}
          onNavigationStateChange={onNavigationStateChange}
          onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
          injectedJavaScript={INJECTED_JS}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={false}
          allowsBackForwardNavigationGestures={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          sharedCookiesEnabled={true}
          originWhitelist={['*']}
          pullToRefreshEnabled={true}
          overScrollMode="never"
          decelerationRate="normal"
          contentMode="mobile"
        />
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#3210FC" />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0a2e',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0f0a2e',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0f0a2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
