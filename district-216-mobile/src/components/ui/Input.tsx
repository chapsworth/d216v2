import React from 'react';
import { TextInput, View, Text, TextInputProps, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../lib/theme';

interface InputProps extends TextInputProps {
  label?: string;
  containerStyle?: ViewStyle;
  error?: string;
}

export function Input({ label, containerStyle, error, style, ...props }: InputProps) {
  return (
    <View style={containerStyle}>
      {label && (
        <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.sm }}>
          {label}
        </Text>
      )}
      <TextInput
        placeholderTextColor={COLORS.textMuted}
        style={[
          {
            backgroundColor: COLORS.inputBg,
            borderWidth: 1,
            borderColor: error ? COLORS.error : COLORS.inputBorder,
            borderRadius: RADIUS.md,
            paddingHorizontal: SPACING.lg,
            paddingVertical: SPACING.md,
            color: COLORS.white,
            fontSize: 15,
          },
          style,
        ]}
        {...props}
      />
      {error && (
        <Text style={{ color: COLORS.error, fontSize: 12, marginTop: SPACING.xs }}>{error}</Text>
      )}
    </View>
  );
}
