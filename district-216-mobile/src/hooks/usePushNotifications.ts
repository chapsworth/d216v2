import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { useAuth } from '../lib/AuthContext';
import { usePushTokenRegistration } from './useNotifications';

// Configure how notifications appear when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function registerForPushNotificationsAsync(): Promise<string | null> {
  // Push notifications only work on physical devices
  if (!Device.isDevice) {
    console.log('Push notifications require a physical device');
    return null;
  }

  // Set up Android notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#3210FC',
    });
  }

  // Check / request permission
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Push notification permission not granted');
    return null;
  }

  // Get Expo push token
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  return tokenData.data; // e.g. ExponentPushToken[xxxxx]
}

/**
 * Hook that manages push notification registration and incoming notification handling.
 * Call this once near the root of the app (e.g. in App.tsx or a top-level wrapper).
 */
export function usePushNotifications(navigation?: any) {
  const { user } = useAuth();
  const { registerToken } = usePushTokenRegistration();
  const notificationListener = useRef<any>(null);
  const responseListener = useRef<any>(null);

  // Register push token when user logs in
  useEffect(() => {
    if (!user?.email) return;

    registerForPushNotificationsAsync().then((token) => {
      if (token) {
        registerToken(token);
      }
    });
  }, [user?.email]);

  // Listen for incoming notifications (foreground)
  useEffect(() => {
    notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
      console.log('Notification received:', notification.request.content.title);
    });

    // Listen for notification taps (user interacted with notification)
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, any>;
      if (navigation && data?.action_url) {
        handleNotificationNavigation(navigation, data.action_url as string);
      }
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [navigation]);

  return { registerForPushNotificationsAsync };
}

function handleNotificationNavigation(navigation: any, actionUrl: string) {
  if (!actionUrl) return;
  const url = actionUrl.toLowerCase();

  if (url.includes('/events') || url.includes('/event')) {
    navigation.navigate('MainTabs', { screen: 'Events' });
  } else if (url.includes('/community') || url.includes('/message')) {
    navigation.navigate('MainTabs', { screen: 'Dashboard' });
  } else if (url.includes('/profile')) {
    navigation.navigate('MainTabs', { screen: 'Profile' });
  } else if (url.includes('/membership')) {
    navigation.navigate('MainTabs', { screen: 'People' });
  } else if (url.includes('/notification')) {
    navigation.navigate('Notifications');
  } else {
    navigation.navigate('Notifications');
  }
}
