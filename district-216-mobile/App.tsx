import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, Text, LogBox, ActivityIndicator, Image } from 'react-native';

LogBox.ignoreLogs(['Network request failed']);
import { NavigationContainer, DefaultTheme, useNavigation, LinkingOptions, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import * as Linking from 'expo-linking';
import { queryClient } from './src/lib/queryClient';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import { COLORS, GLASS } from './src/lib/theme';
import { AppHeader } from './src/components/ui/AppHeader';
import { FloatingTabBar } from './src/components/ui/FloatingTabBar';
import { usePushNotifications } from './src/hooks/usePushNotifications';
import { useAutoSync } from './src/hooks/useAutoSync';
import { useQuickActions } from './src/hooks/useQuickActions';

// Tab screens — staff/admin focused
import StaffDashboardScreen from './src/screens/StaffDashboardScreen';
import StaffEventsScreen from './src/screens/StaffEventsScreen';
import StaffPeopleScreen from './src/screens/StaffPeopleScreen';
import ProfileScreen from './src/screens/ProfileScreen';

// Stack screens — event operations
import EventDetailScreen from './src/screens/EventDetailScreen';
import StaffCheckInScreen from './src/screens/StaffCheckInScreen';
import EventScannerScreen from './src/screens/EventScannerScreen';
import StaffVenuesScreen from './src/screens/StaffVenuesScreen';
import StaffVolunteerManagementScreen from './src/screens/StaffVolunteerManagementScreen';
import StaffSyncScreen from './src/screens/StaffSyncScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import MemberProfileScreen from './src/screens/MemberProfileScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import CommunityScreen from './src/screens/CommunityScreen';

// New staff screens
import StaffMessagesScreen from './src/screens/StaffMessagesScreen';
import SignInsScreen from './src/screens/SignInsScreen';

// Auth
import LoginScreen from './src/screens/LoginScreen';

// Admin screens
import AdminScreen from './src/screens/AdminScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Top-level navigation ref so non-component code (Quick Actions, Siri
// Shortcuts, push notifications) can navigate without prop drilling.
export const navigationRef = createNavigationContainerRef();

// Deep linking configuration
const linking: LinkingOptions<ReactNavigation.RootParamList> = {
  prefixes: [Linking.createURL('/'), 'd216://'],
  config: {
    screens: {
      MainTabs: {
        screens: {
          Dashboard: 'dashboard',
          Events: 'events',
          People: 'people',
          Profile: 'profile',
        },
      },
      EventDetail: 'event/:id',
      Notifications: 'notifications',
      Community: 'community',
    },
  },
};

const D216Theme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: COLORS.primary,
    background: COLORS.background,
    card: COLORS.background,
    text: COLORS.white,
    border: COLORS.cardBorder,
    notification: COLORS.primary,
  },
};

/**
 * HOC that wraps any screen component with the floating AppHeader.
 * Content starts at the top and scrolls underneath the glass header.
 * Components are memoized to prevent unnecessary re-renders.
 */
const safeAreaCache = new Map<string, React.ComponentType<any>>();

function withSafeArea(ScreenComponent: React.ComponentType<any>, opts?: { fullBleed?: boolean }) {
  const key = (ScreenComponent.displayName || ScreenComponent.name || 'S') + (opts?.fullBleed ? '_fb' : '');
  if (safeAreaCache.has(key)) return safeAreaCache.get(key)!;

  function SafeScreen(props: any) {
    const insets = useSafeAreaInsets();
    const topPad = insets.top + GLASS.headerHeight + GLASS.floatMargin + 4;
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, paddingTop: opts?.fullBleed ? 0 : topPad }}>
        <ScreenComponent {...props} contentTopPadding={topPad} />
        <AppHeader navigation={props.navigation} />
      </View>
    );
  }
  SafeScreen.displayName = `SafeArea(${ScreenComponent.displayName || ScreenComponent.name || 'Screen'})`;
  safeAreaCache.set(key, SafeScreen);
  return SafeScreen;
}

function MainTabs() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { position: 'absolute' },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={withSafeArea(StaffDashboardScreen)}
        options={{ tabBarLabel: 'Dashboard' }}
      />
      <Tab.Screen
        name="Events"
        component={withSafeArea(StaffEventsScreen)}
        options={{ tabBarLabel: 'Events' }}
      />
      <Tab.Screen
        name="People"
        component={withSafeArea(StaffPeopleScreen)}
        options={{ tabBarLabel: 'People' }}
      />
      <Tab.Screen
        name="Profile"
        component={withSafeArea(ProfileScreen)}
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

const stackScreenOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: COLORS.background },
  animation: 'slide_from_right' as const,
};

function AppNavigator() {
  const navigation = useNavigation();
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  usePushNotifications(navigation);
  useAutoSync(user);
  useQuickActions(navigationRef);

  // Initial loading splash — while session is being restored
  if (isLoadingAuth) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
        <Image
          source={require('./assets/logo-icon.png')}
          style={{ width: 96, height: 96, marginBottom: 24 }}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Strict auth gate — login screen is the ONLY screen until signed in
  if (!isAuthenticated) {
    return (
      <Stack.Navigator screenOptions={stackScreenOptions}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      {/* Main tab navigator */}
      <Stack.Screen name="MainTabs" component={MainTabs} />

      {/* Event operations */}
      <Stack.Screen name="EventDetail" component={withSafeArea(EventDetailScreen)} />
      <Stack.Screen name="StaffCheckIn" component={withSafeArea(StaffCheckInScreen)} />
      <Stack.Screen name="EventScanner" component={withSafeArea(EventScannerScreen)} />
      <Stack.Screen name="Notifications" component={withSafeArea(NotificationsScreen)} />
      <Stack.Screen name="Community" component={withSafeArea(CommunityScreen)} />

      {/* People management */}
      <Stack.Screen name="MemberProfile" component={withSafeArea(MemberProfileScreen)} />
      <Stack.Screen name="StaffVolunteerManagement" component={withSafeArea(StaffVolunteerManagementScreen)} />
      <Stack.Screen name="StaffVenues" component={withSafeArea(StaffVenuesScreen)} />

      {/* Admin screens */}
      <Stack.Screen name="Admin" component={withSafeArea(AdminScreen)} />
      <Stack.Screen name="StaffSync" component={withSafeArea(StaffSyncScreen)} />
      <Stack.Screen name="Analytics" component={withSafeArea(AnalyticsScreen)} />
      <Stack.Screen name="StaffMessages" component={withSafeArea(StaffMessagesScreen)} />
      <Stack.Screen name="SignIns" component={withSafeArea(SignInsScreen)} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <NavigationContainer ref={navigationRef} theme={D216Theme} linking={linking}>
            <StatusBar style="light" />
            <AppNavigator />
          </NavigationContainer>
          <Toast />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
