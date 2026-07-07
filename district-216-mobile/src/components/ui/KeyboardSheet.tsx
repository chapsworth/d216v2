import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  Keyboard,
  TouchableWithoutFeedback,
  ViewStyle,
  StyleProp,
} from 'react-native';

/**
 * A bottom-sheet style container designed for use inside <Modal>.
 * - Avoids the keyboard on iOS and Android
 * - Tapping the dim backdrop dismisses the keyboard (and optionally closes the sheet)
 * - Body is scrollable so long forms / large text inputs always reach the action button
 *
 * Usage:
 *   <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
 *     <KeyboardSheet onClose={onClose}>
 *       ...form fields + submit button...
 *     </KeyboardSheet>
 *   </Modal>
 */
export function KeyboardSheet({
  children,
  onClose,
  contentStyle,
  maxHeightRatio = 0.9,
  align = 'flex-end',
}: {
  children: React.ReactNode;
  onClose?: () => void;
  contentStyle?: ViewStyle;
  /** Fraction of screen height the sheet may grow to. Default 0.9. */
  maxHeightRatio?: number;
  /** flex-end (bottom sheet) or center (centered modal). */
  align?: 'flex-end' | 'center';
}) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
      keyboardVerticalOffset={0}
    >
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: align }}
        onPress={() => {
          Keyboard.dismiss();
          if (onClose) onClose();
        }}
      >
        {/* Inner pressable swallows taps so the sheet doesn't close when tapping inside */}
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View
            style={[
              {
                maxHeight: `${Math.round(maxHeightRatio * 100)}%`,
              },
              contentStyle,
            ]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1 }}
            >
              {children}
            </ScrollView>
          </View>
        </TouchableWithoutFeedback>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

/**
 * Lightweight wrapper that adds keyboard-avoidance + tap-to-dismiss-keyboard
 * to existing centered/full-screen modal overlays without rewriting their
 * inner layout. Drop-in replacement for the outer overlay <View>.
 *
 * Usage:
 *   <Modal ...>
 *     <KeyboardModalOverlay style={{ flex:1, backgroundColor:'rgba(0,0,0,0.85)', justifyContent:'center', padding: 20 }}>
 *       ...existing modal content...
 *     </KeyboardModalOverlay>
 *   </Modal>
 */
export function KeyboardModalOverlay({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <Pressable style={style} onPress={Keyboard.dismiss}>
        {children}
      </Pressable>
    </KeyboardAvoidingView>
  );
}
