import React from 'react';
import { View, Text, ViewStyle, TextStyle } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../lib/theme';

interface BadgeProps {
  children?: React.ReactNode;
  color?: string;
  textColor?: string;
  label?: string;
  variant?: 'filled' | 'outline';
  style?: ViewStyle;
}

export function Badge({
  children,
  label,
  color = COLORS.primary,
  textColor = COLORS.white,
  variant = 'filled',
  style,
}: BadgeProps) {
  const content = label || children;
  return (
    <View
      style={[
        {
          paddingHorizontal: SPACING.sm,
          paddingVertical: 2,
          borderRadius: RADIUS.full,
          alignSelf: 'flex-start',
        },
        variant === 'filled'
          ? { backgroundColor: color }
          : { borderWidth: 1, borderColor: color, backgroundColor: 'transparent' },
        style,
      ]}
    >
      {typeof content === 'string' ? (
        <Text
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: variant === 'filled' ? textColor : color,
            textTransform: 'capitalize',
          }}
        >
          {content}
        </Text>
      ) : (
        content
      )}
    </View>
  );
}
