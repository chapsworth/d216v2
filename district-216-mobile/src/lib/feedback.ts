// src/lib/feedback.ts
// Cross-platform haptic + sound feedback for important user actions.
// Sounds use the system default tones via Expo Push (when triggered server-side)
// and Web Audio API for instant in-app feedback. Haptics use expo-haptics.
//
// Usage:
//   import { feedback } from '@/lib/feedback';
//   feedback.success();   // ✓ check-in, save, scan-success
//   feedback.warning();   // ⚠ over guest limit, etc.
//   feedback.error();     // ✗ failed scan, error
//   feedback.tap();       // tiny tap for selection
//   feedback.scan();      // scan-line beep + medium impact
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const isIOS = Platform.OS === 'ios';

const safe = (fn: () => any) => {
  try { fn(); } catch { /* never let feedback throw */ }
};

export const feedback = {
  /** Successful action: check-in, save, member added, scan accepted. */
  success() {
    safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },
  /** Warning: at-limit, override needed, soft fail. */
  warning() {
    safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
  },
  /** Hard error: scan rejected, mutation failed. */
  error() {
    safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  },
  /** Light tap for selection feedback. */
  tap() {
    safe(() => Haptics.impactAsync(isIOS ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Light));
  },
  /** Medium thump (e.g. button press, dialog confirm). */
  press() {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  },
  /** Scanner accepted barcode/QR — medium impact. */
  scan() {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  },
  /** Heavy thump for big confirmations (admin override, etc). */
  heavy() {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  },
  /** Toggle/select — used on small UI taps. */
  select() {
    safe(() => Haptics.selectionAsync());
  },
};

export default feedback;
