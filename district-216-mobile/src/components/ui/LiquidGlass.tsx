import React from 'react';
import { View, StyleSheet, Platform, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';

interface LiquidGlassProps {
  children: React.ReactNode;
  intensity?: number;
  style?: ViewStyle;
  borderRadius?: number;
  /** Inner glow border color */
  glowColor?: string;
}

/**
 * iOS 26-style liquid glass container.
 * Uses native blur on iOS and a translucent fallback on Android.
 */
export function LiquidGlass({
  children,
  intensity = 40,
  style,
  borderRadius = 28,
  glowColor = 'rgba(255,255,255,0.18)',
}: LiquidGlassProps) {
  const containerStyle: ViewStyle = {
    borderRadius,
    overflow: 'hidden',
    ...style,
  };

  if (Platform.OS === 'ios') {
    return (
      <View style={containerStyle}>
        <BlurView
          intensity={intensity}
          tint="dark"
          style={StyleSheet.absoluteFill}
        />
        {/* Inner glow border overlay */}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius,
              borderWidth: 0.5,
              borderColor: glowColor,
              backgroundColor: 'rgba(20,12,60,0.35)',
            },
          ]}
        />
        {children}
      </View>
    );
  }

  // Android fallback — semi-transparent surface
  return (
    <View
      style={[
        containerStyle,
        {
          backgroundColor: 'rgba(20,12,60,0.88)',
          borderWidth: 0.5,
          borderColor: glowColor,
        },
      ]}
    >
      {children}
    </View>
  );
}

export default LiquidGlass;
