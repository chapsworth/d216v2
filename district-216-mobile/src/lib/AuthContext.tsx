import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { GOOGLE_WEB_CLIENT_ID, GOOGLE_IOS_CLIENT_ID } from '../config';

// Dismisses the web browser popup if left open
WebBrowser.maybeCompleteAuthSession();

/** Hardcoded super-admin emails that should always have admin role */
const SUPER_ADMINS = ['chapsworth@gmail.com'];

interface AuthContextType {
  user: any | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  authError: { type: string; message: string } | null;
  logout: () => void;
  login: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendMagicLink: (email: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  checkAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState<{ type: string; message: string } | null>(null);
  const queryClient = useQueryClient();

  // Configure Google Sign-In once
  useEffect(() => {
    if (GOOGLE_WEB_CLIENT_ID) {
      GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        iosClientId: GOOGLE_IOS_CLIENT_ID || undefined,
        offlineAccess: false,
      });
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    // Safety: never hang more than 8s on initial load
    const timeout = setTimeout(() => {
      console.warn('[Auth] Safety timeout — forcing isLoadingAuth=false');
      if (!isMounted) return;
      setIsLoadingAuth(false);
    }, 8000);

    const bootstrapAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('[Auth] getSession error:', error.message);
        }

        if (!isMounted) return;

        if (session?.user) {
          await loadProfile(session.user);
          if (!isMounted) return;
          // Defer cache invalidation so the splash dismisses immediately;
          // queries will refetch in the background as the user navigates.
          setTimeout(() => queryClient.invalidateQueries(), 0);
        } else {
          setUser(null);
          setIsAuthenticated(false);
          queryClient.clear();
        }
      } catch (err: any) {
        console.warn('[Auth] bootstrapAuth error:', err?.message);
        if (!isMounted) return;
        setUser(null);
        setIsAuthenticated(false);
      } finally {
        if (!isMounted) return;
        setIsLoadingAuth(false);
        clearTimeout(timeout);
      }
    };

    // Bootstrap immediately so app is not blocked waiting on INITIAL_SESSION.
    bootstrapAuth();

    // Keep subscription for subsequent auth events (single app-lifetime listener).
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return;
        console.log('[Auth] onAuthStateChange:', event, session?.user?.email ?? 'no-user');

        if (session?.user) {
          await loadProfile(session.user);
          if (!isMounted) return;
          setTimeout(() => queryClient.invalidateQueries(), 0);
        } else {
          setUser(null);
          setIsAuthenticated(false);
          queryClient.clear();
        }

        setIsLoadingAuth(false);
        clearTimeout(timeout);
      },
    );

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = async (authUser: any) => {
    console.log('[Auth] loadProfile for:', authUser.email);
    // Hard wall-clock budget so a slow query can't pin the splash screen.
    const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
      Promise.race([
        p,
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error('loadProfile timeout')), ms),
        ),
      ]);
    try {
      // Fetch profile + member record in parallel, capped at 4s total.
      const [profileRes, memberRes] = await withTimeout(
        Promise.all([
          supabase.from('users').select('*').eq('id', authUser.id).maybeSingle(),
          supabase.from('members').select('role, membership_tier, name').eq('email', authUser.email).maybeSingle(),
        ]),
        4000,
      );
      const { data: profile, error } = profileRes;
      const { data: memberProfile } = memberRes;

      if (error) {
        console.warn('[Auth] users table query error:', error.message);
      }

      const merged = {
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email,
        role: 'member',
        ...(profile ?? {}),
        // Members table role takes priority
        ...(memberProfile?.role ? { role: memberProfile.role } : {}),
      };

      // Ensure super-admin promotion — fire and forget so a slow/blocked
      // RLS update never delays the splash screen dismissing.
      if (
        merged.email &&
        SUPER_ADMINS.includes(merged.email.toLowerCase()) &&
        merged.role !== 'admin'
      ) {
        merged.role = 'admin';
        supabase
          .from('users')
          .update({ role: 'admin' })
          .eq('id', merged.id)
          .then(({ error: upErr }: any) => {
            if (upErr) console.warn('[Auth] super-admin promotion failed:', upErr.message);
          });
      }

      console.log('[Auth] Authenticated as:', merged.email, 'role:', merged.role);
      setUser(merged);
      setIsAuthenticated(true);
      setAuthError(null);
    } catch (err: any) {
      console.warn('[Auth] loadProfile fast-path:', err?.message);
      // Still let the user into the app with basic info — admin role is
      // confirmed on next refetch via the users-roles query.
      setUser({
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email,
        role: SUPER_ADMINS.includes((authUser.email || '').toLowerCase()) ? 'admin' : 'member',
      });
      setIsAuthenticated(true);
    }
  };

  const checkAuth = async () => {
    try {
      setIsLoadingAuth(true);
      const { data: { user: authUser }, error } = await supabase.auth.getUser();
      if (error || !authUser) {
        setUser(null);
        setIsAuthenticated(false);
        setAuthError({ type: 'auth_required', message: 'Authentication required' });
        return;
      }
      await loadProfile(authUser);
    } catch {
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const login = async (email: string, password: string) => {
    console.log('[Auth] login attempt:', email);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      console.error('[Auth] signInWithPassword error:', error.message);
      throw error;
    }
    console.log('[Auth] signInWithPassword success:', data.user?.email);
    // onAuthStateChange handles loadProfile — single source of truth
  };

  const signUp = async (email: string, password: string, fullName?: string) => {
    console.log('[Auth] signUp attempt:', email);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName || '' } },
    });
    if (error) {
      console.error('[Auth] signUp error:', error.message);
      throw error;
    }
    console.log('[Auth] signUp success, session?', !!data.session);
    // onAuthStateChange handles loadProfile when session is created
  };

  /** Extract auth tokens/code from a callback URL and set the session */
  const handleAuthUrl = async (url: string): Promise<boolean> => {
    try {
      // PKCE flow — code in query params
      const urlObj = new URL(url);
      const code = urlObj.searchParams.get('code');
      if (code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeErr) throw exchangeErr;
        return true;
      }
      // Implicit flow fallback — tokens in hash fragment
      const hashParams = new URLSearchParams(url.split('#')[1] || '');
      const access_token = hashParams.get('access_token');
      const refresh_token = hashParams.get('refresh_token');
      if (access_token && refresh_token) {
        const { error: sessionErr } = await supabase.auth.setSession({ access_token, refresh_token });
        if (sessionErr) throw sessionErr;
        return true;
      }
    } catch (e) {
      console.error('handleAuthUrl error:', e);
    }
    return false;
  };

  // Listen for deep-link auth callbacks (handles redirect from browser)
  useEffect(() => {
    const handleUrl = ({ url }: { url: string }) => {
      if (url && url.includes('auth/callback')) {
        handleAuthUrl(url);
      }
    };

    // Check if the app was opened via a deep link
    Linking.getInitialURL().then((url) => {
      if (url && url.includes('auth/callback')) {
        handleAuthUrl(url);
      }
    });

    // Listen for incoming deep links while app is running
    const sub = Linking.addEventListener('url', handleUrl);
    return () => sub.remove();
  }, []);

  /** Google Sign-In — native ID token passed to Supabase (no browser redirect) */
  const signInWithGoogle = async () => {
    setIsLoadingAuth(true);
    // Re-arm a safety timeout; the initial-mount one was cleared after
    // first session restore, so a stalled sign-in could otherwise pin the
    // splash screen forever.
    const safety = setTimeout(() => {
      console.warn('[Auth] Google sign-in safety timeout — clearing splash');
      setIsLoadingAuth(false);
    }, 12_000);
    try {
      // Step 1: Get ID token from native Google Sign-In
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();

      if (isErrorWithCode(response) && (response as any).code === statusCodes.SIGN_IN_CANCELLED) {
        clearTimeout(safety);
        setIsLoadingAuth(false);
        throw new Error('Sign in was cancelled');
      }

      const idToken = response.data?.idToken;
      if (!idToken) {
        clearTimeout(safety);
        setIsLoadingAuth(false);
        throw new Error('No ID token received from Google');
      }

      // Step 2: Exchange native ID token with Supabase.
      // iOS sometimes drops network briefly after the Google Sign-In sheet
      // dismisses, so retry up to 3 times with a short delay.
      let lastError: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, attempt * 800));
        }
        try {
          const { error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: idToken,
          });
          if (!error) {
            console.log('[Auth] Google sign-in with ID token succeeded');
            // onAuthStateChange will fire SIGNED_IN → loadProfile → setIsLoadingAuth(false)
            // Do NOT clear isLoadingAuth here or the UI flashes back to login screen
            lastError = null;
            break;
          }
          lastError = error;
        } catch (fetchErr: any) {
          console.log(`[Auth] signInWithIdToken attempt ${attempt + 1} threw: ${fetchErr.message}`);
          lastError = fetchErr;
        }
      }
      if (lastError) {
        clearTimeout(safety);
        setIsLoadingAuth(false);
        throw lastError;
      }
      // Success — onAuthStateChange owns setIsLoadingAuth(false) from here.
      // Clear our local safety net; the global one in onAuthStateChange takes over.
      clearTimeout(safety);
    } catch (err: any) {
      clearTimeout(safety);
      if (isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED) {
        // Already cleared above
        throw new Error('Sign in was cancelled');
      }
      console.warn('[Auth] Google sign-in error:', err.message);
      setIsLoadingAuth(false);
      throw err;
    }
  };

  /** Send magic link (passwordless) sign-in email */
  const sendMagicLink = async (email: string) => {
    const redirectUri = Linking.createURL('auth/callback');
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectUri },
    });
    if (error) throw error;
  };

  /** Send password reset email */
  const resetPassword = async (email: string) => {
    const redirectUri = Linking.createURL('auth/callback');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUri,
    });
    if (error) throw error;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAuthenticated(false);
    // Clear all cached queries so the next user doesn't see stale data
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated, isLoadingAuth, authError, logout, login, signUp, signInWithGoogle, sendMagicLink, resetPassword, checkAuth }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
