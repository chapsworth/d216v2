import React from 'react';
import { View, Text, TouchableOpacity, Linking } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { COLORS, SPACING, RADIUS } from '../../lib/theme';
import { Icon } from '../ui/Icon';

interface Props {
  url: string;
  label: string;
  sublabel?: string;
  size?: number;
  variant?: 'regular' | 'discount';
  onPress?: () => void;
}

/**
 * Compact Eventbrite QR card. Tap → either fires custom onPress (e.g. open
 * fullscreen modal) or opens the URL in the default browser as a fallback.
 */
export function EventbriteQR({ url, label, sublabel, size = 140, variant = 'regular', onPress }: Props) {
  const accent = variant === 'discount' ? COLORS.success : COLORS.primary;

  const handlePress = () => {
    if (onPress) return onPress();
    Linking.openURL(url).catch(() => { /* swallow */ });
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.85}
      style={{
        backgroundColor: COLORS.cardBg,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: accent + '40',
        padding: SPACING.md,
        alignItems: 'center',
        flex: 1,
      }}
    >
      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: 6,
        marginBottom: SPACING.sm,
      }}>
        <Icon
          name={variant === 'discount' ? 'ticket' : 'qr'}
          size={14}
          color={accent}
        />
        <Text style={{ color: accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>
          {label.toUpperCase()}
        </Text>
      </View>

      <View style={{ backgroundColor: '#fff', padding: 8, borderRadius: RADIUS.md }}>
        <QRCode value={url} size={size} backgroundColor="#fff" color="#000" />
      </View>

      {sublabel ? (
        <Text style={{ color: COLORS.textSecondary, fontSize: 11, marginTop: SPACING.sm, textAlign: 'center' }}>
          {sublabel}
        </Text>
      ) : null}

      <Text style={{ color: COLORS.textMuted, fontSize: 9, marginTop: 4 }}>
        Tap to enlarge
      </Text>
    </TouchableOpacity>
  );
}

export default EventbriteQR;
