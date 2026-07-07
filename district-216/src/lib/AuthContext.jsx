import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import { supabase } from '@/api/supabaseClient';
import { ensureSuperAdmin } from '@/lib/roles';

/** Return the default dashboard path for a given role */
export function getRoleDashboard(role) {
  if (role === 'admin' || role === 'manager') return '/StaffDashboard';
  if (role === 'volunteer') return '/StaffCheckIn';
  return '/Home';
}

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null);
  // Set to a path string after a fresh sign-in so App.jsx can navigate once
  const [postLoginRedirect, setPostLoginRedirect] = useState(null);

  useEffect(() => {
    // Check current session on mount
    checkSession();

    // Safety timeout: if auth takes more than 5 seconds, stop loading
    const timeout = setTimeout(() => {
      setIsLoadingAuth(false);
    }, 5000);

    // Listen for auth state changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          const mergedUser = await loadUserProfile(session.user);
          // After OAuth redirect or any fresh sign-in, navigate to role dashboard
          if (mergedUser) {
            setPostLoginRedirect(getRoleDashboard(mergedUser.role));
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setIsAuthenticated(false);
        }
      }
    );

    return () => {
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  const checkSession = async () => {
    try {
      setIsLoadingAuth(true);
      setAuthError(null);

      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Session check failed:', error);
        setAuthError({ type: 'unknown', message: error.message });
        setIsLoadingAuth(false);
        return;
      }

      if (session?.user) {
        await loadUserProfile(session.user);
      } else {
        setIsLoadingAuth(false);
      }
    } catch (error) {
      console.error('Unexpected auth error:', error);
      setAuthError({ type: 'unknown', message: error.message });
      setIsLoadingAuth(false);
    }
  };

  const loadUserProfile = async (authUser) => {
    try {
      // Fetch profile from users table — this is the source of truth for RLS,
      // since `is_admin()` / `is_staff()` read `public.users.role`.
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      // Also pull membership tier + display name from members.
      const { data: memberProfile } = await supabase
        .from('members')
        .select('role, membership_tier, name')
        .eq('created_by', authUser.email)
        .maybeSingle();

      // Effective role = whichever of users.role / members.role grants the
      // higher privilege. This prevents an admin who was promoted in one
      // table but not the other from being silently demoted in the UI.
      const ROLE_RANK = { admin: 3, manager: 2, volunteer: 1, member: 0 };
      const usersRole = profile?.role || 'member';
      const membersRole = memberProfile?.role || 'member';
      const effectiveRole =
        (ROLE_RANK[usersRole] ?? 0) >= (ROLE_RANK[membersRole] ?? 0)
          ? usersRole
          : membersRole;

      const mergedUser = {
        id: authUser.id,
        email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email,
        ...(profile || {}),
        ...(memberProfile?.membership_tier ? { membership_tier: memberProfile.membership_tier } : {}),
        role: effectiveRole,
        // Surface the underlying values for debugging / self-heal flows.
        _users_role: usersRole,
        _members_role: membersRole,
      };

      // Ensure super-admin promotion (writes to users.role if missing).
      await ensureSuperAdmin(supabase, mergedUser);

      setUser(mergedUser);
      setIsAuthenticated(true);
      return mergedUser;
    } catch (err) {
      console.error('Failed to load user profile:', err);
      // Still set basic auth info even if profile fetch fails
      const fallback = { id: authUser.id, email: authUser.email, role: 'member' };
      setUser(fallback);
      setIsAuthenticated(true);
      return fallback;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) await loadUserProfile(data.user);
  };

  const signUp = async (email, password, fullName) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName || '' } },
    });
    if (error) throw error;
    if (data.user && data.session) await loadUserProfile(data.user);
  };

  const signInWithGoogle = async (redirectTo = '/') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + redirectTo },
    });
    if (error) throw error;
  };

  const sendMagicLink = async (email, redirectTo = '/') => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + redirectTo },
    });
    if (error) throw error;
  };

  const resetPassword = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/Login',
    });
    if (error) throw error;
  };

  const logout = async (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    await supabase.auth.signOut();
    if (shouldRedirect) {
      window.location.href = '/';
    }
  };

  const navigateToLogin = () => {
    window.location.href = `/Login?redirect=${encodeURIComponent(window.location.pathname)}`;
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      postLoginRedirect,
      clearPostLoginRedirect: () => setPostLoginRedirect(null),
      logout,
      login,
      signUp,
      signInWithGoogle,
      sendMagicLink,
      resetPassword,
      navigateToLogin,
      checkAppState: checkSession,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
