import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Icon } from '../components/ui/Icon';

/**
 * Standalone sign-in gate — shown when no user session exists.
 * Users cannot access ANY other screen until they sign in.
 */
export default function LoginScreen() {
  const { isLoadingAuth, login, signUp, signInWithGoogle, sendMagicLink, resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loading = busy || isLoadingAuth;

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing Info', 'Please enter your email and password.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (isSignUp) {
        await signUp(email.trim(), password.trim(), fullName.trim());
      } else {
        await login(email.trim(), password.trim());
      }
    } catch (err: any) {
      Alert.alert('Sign In Failed', err?.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      if (err?.message !== 'Sign in was cancelled') {
        Alert.alert('Google Sign-In Failed', err?.message || 'Try again');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMagicLink = async () => {
    if (!email.trim()) {
      Alert.alert('Enter Email', 'Type your email above first.');
      return;
    }
    setBusy(true);
    try {
      await sendMagicLink(email.trim());
      setMessage('Check your email for a sign-in link!');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send magic link');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert('Enter Email', 'Type your email above first.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email.trim());
      setMessage('Check your email for a password reset link!');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send reset email');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            padding: SPACING.lg,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo / branding */}
          <View style={{ alignItems: 'center', marginBottom: SPACING.xl * 1.5 }}>
            <View
              style={{
                width: 88,
                height: 88,
                borderRadius: 22,
                backgroundColor: COLORS.primary + '25',
                borderWidth: 1,
                borderColor: COLORS.primary,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: SPACING.md,
              }}
            >
              <Text style={{ color: COLORS.white, fontSize: 36, fontWeight: '800' }}>D</Text>
            </View>
            <Text style={{ color: COLORS.white, fontSize: 28, fontWeight: '800' }}>District 216</Text>
            <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: 4 }}>
              {isSignUp ? 'Create your account' : 'Sign in to continue'}
            </Text>
          </View>

          {/* Loading overlay during sign-in */}
          {loading && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: SPACING.sm,
                marginBottom: SPACING.lg,
                padding: SPACING.md,
                backgroundColor: COLORS.cardBg,
                borderRadius: RADIUS.md,
                borderWidth: 1,
                borderColor: COLORS.cardBorder,
              }}
            >
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={{ color: COLORS.white, fontSize: 13 }}>Signing in…</Text>
            </View>
          )}

          {/* Success / info message */}
          {message && (
            <View
              style={{
                backgroundColor: COLORS.success + '20',
                borderWidth: 1,
                borderColor: COLORS.success + '40',
                borderRadius: RADIUS.md,
                padding: SPACING.md,
                marginBottom: SPACING.md,
              }}
            >
              <Text style={{ color: COLORS.success, fontSize: 13, textAlign: 'center' }}>{message}</Text>
            </View>
          )}

          {/* Google */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#fff',
              borderRadius: RADIUS.md,
              paddingVertical: 14,
              gap: 10,
              marginBottom: SPACING.md,
              opacity: loading ? 0.6 : 1,
            }}
            onPress={handleGoogle}
            disabled={loading}
          >
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#4285F4' }}>G</Text>
            <Text style={{ color: '#333', fontSize: 15, fontWeight: '600' }}>
              Continue with Google
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: SPACING.md,
            }}
          >
            <View style={{ flex: 1, height: 1, backgroundColor: COLORS.cardBorder }} />
            <Text style={{ color: COLORS.textMuted, marginHorizontal: SPACING.md, fontSize: 12 }}>
              or
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: COLORS.cardBorder }} />
          </View>

          {isSignUp && (
            <Input
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              containerStyle={{ marginBottom: SPACING.md }}
            />
          )}

          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="your@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            containerStyle={{ marginBottom: SPACING.md }}
          />

          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            secureTextEntry
            autoComplete="password"
            containerStyle={{ marginBottom: SPACING.sm }}
          />

          {!isSignUp && (
            <TouchableOpacity
              style={{ alignItems: 'flex-end', marginBottom: SPACING.lg }}
              onPress={handleForgotPassword}
              disabled={loading}
            >
              <Text style={{ color: COLORS.primary, fontSize: 13 }}>Forgot password?</Text>
            </TouchableOpacity>
          )}

          <Button
            title={loading ? 'Please wait…' : isSignUp ? 'Create Account' : 'Sign In'}
            onPress={handleAuth}
            fullWidth
            size="lg"
            disabled={loading}
          />

          {!isSignUp && (
            <TouchableOpacity
              style={{
                marginTop: SPACING.md,
                alignItems: 'center',
                paddingVertical: SPACING.sm,
                borderWidth: 1,
                borderColor: COLORS.cardBorder,
                borderRadius: RADIUS.md,
              }}
              onPress={handleMagicLink}
              disabled={loading}
            >
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                <Icon name="mail" size={13} color={COLORS.textSecondary} /> Send me a magic link instead
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={{ marginTop: SPACING.lg, alignItems: 'center' }}
            onPress={() => {
              setIsSignUp(!isSignUp);
              setMessage(null);
            }}
            disabled={loading}
          >
            <Text style={{ color: COLORS.primary, fontSize: 14 }}>
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
