import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, GLASS } from '../../lib/theme';

interface ScreenWrapperProps {
  children: React.ReactNode;
  /** Skip top safe area padding (e.g. for screens with custom headers) */
  noTopPadding?: boolean;
  /** Skip bottom safe area padding (e.g. tab screens where tab bar handles it) */
  noBottomPadding?: boolean;
  /** Additional style overrides */
  style?: ViewStyle;
}

/**
 * Wraps every screen with safe area insets so content
 * never renders under the status bar or home indicator.
 */
export function ScreenWrapper({
  children,
  noTopPadding = false,
  noBottomPadding = false,
  style,
}: ScreenWrapperProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: noTopPadding ? 0 : insets.top,
          paddingBottom: noBottomPadding ? 0 : insets.bottom,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
