import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../lib/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  style,
  textStyle,
  fullWidth = false,
}: ButtonProps) {
  const getButtonStyle = (): ViewStyle => {
    const base: ViewStyle = {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADIUS.md,
    };

    if (fullWidth) base.width = '100%';

    // Size
    switch (size) {
      case 'sm':
        base.paddingVertical = SPACING.sm;
        base.paddingHorizontal = SPACING.md;
        break;
      case 'lg':
        base.paddingVertical = SPACING.lg;
        base.paddingHorizontal = SPACING.xl;
        break;
      default:
        base.paddingVertical = SPACING.md;
        base.paddingHorizontal = SPACING.lg;
    }

    // Variant
    switch (variant) {
      case 'outline':
        base.borderWidth = 1;
        base.borderColor = COLORS.inputBorder;
        base.backgroundColor = COLORS.transparent;
        break;
      case 'ghost':
        base.backgroundColor = COLORS.transparent;
        break;
      case 'danger':
        base.backgroundColor = COLORS.error;
        break;
      default:
        base.backgroundColor = COLORS.primary;
    }

    if (disabled || loading) base.opacity = 0.6;

    return base;
  };

  const getTextStyle = (): TextStyle => {
    const base: TextStyle = { fontWeight: '600' };

    switch (size) {
      case 'sm':
        base.fontSize = 13;
        break;
      case 'lg':
        base.fontSize = 17;
        break;
      default:
        base.fontSize = 15;
    }

    switch (variant) {
      case 'outline':
      case 'ghost':
        base.color = COLORS.textSecondary;
        break;
      default:
        base.color = COLORS.white;
    }

    return base;
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      style={[getButtonStyle(), style]}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.white} size="small" style={{ marginRight: SPACING.sm }} />
      ) : icon ? (
        <>{icon}</>
      ) : null}
      <Text style={[getTextStyle(), icon ? { marginLeft: SPACING.sm } : {}, textStyle]}>{title}</Text>
    </TouchableOpacity>
  );
}
