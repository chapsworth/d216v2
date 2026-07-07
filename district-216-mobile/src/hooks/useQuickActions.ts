import { useEffect } from 'react';
import * as QuickActions from 'expo-quick-actions';

/**
 * Wires up iOS app icon Quick Actions (long-press home screen) and
 * Siri Shortcuts / Spotlight Search activations to navigate inside the app.
 *
 * Quick Actions are configured statically in app.json under the
 * `expo-quick-actions` plugin. iOS surfaces them as Siri Shortcut
 * suggestions ("Add to Siri") via NSUserActivity automatically.
 */
export function useQuickActions(navigationRef: any) {
  useEffect(() => {
    if (QuickActions.initial) {
      setTimeout(() => handleAction(QuickActions.initial, navigationRef), 0);
    }
    const sub = QuickActions.addListener((action) => {
      handleAction(action, navigationRef);
    });
    return () => sub.remove();
  }, [navigationRef]);
}

function handleAction(action: QuickActions.Action | undefined, navigationRef: any) {
  if (!action || !navigationRef?.current) return;
  const href = (action.params as any)?.href as string | undefined;
  if (!href) return;
  const map: Record<string, { screen: string; params?: any }> = {
    '/dashboard': { screen: 'MainTabs', params: { screen: 'Dashboard' } },
    '/events': { screen: 'MainTabs', params: { screen: 'Events' } },
    '/people': { screen: 'MainTabs', params: { screen: 'People' } },
    '/profile': { screen: 'MainTabs', params: { screen: 'Profile' } },
    '/staffcheckin': { screen: 'StaffCheckIn' },
    '/scanner': { screen: 'EventScanner' },
    '/notifications': { screen: 'Notifications' },
    '/community': { screen: 'Community' },
  };
  const target = map[href];
  if (!target) return;
  try {
    navigationRef.current.navigate(target.screen as any, target.params);
  } catch (e) {
    console.warn('QuickActions navigate failed:', e);
  }
}
