import React from 'react';
import { Modal, View, Text, TouchableOpacity, Dimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { COLORS, SPACING, RADIUS } from '../../lib/theme';
import { Icon } from '../ui/Icon';

interface Props {
  visible: boolean;
  onClose: () => void;
  url: string;
  title: string;
  subtitle?: string;
  variant?: 'regular' | 'discount';
}

/**
 * Full-screen QR — held up for guests to scan with their own phones.
 * Black backdrop, large white card, big QR. Tap anywhere to dismiss.
 */
export function QRFullscreenModal({ visible, onClose, url, title, subtitle, variant = 'regular' }: Props) {
  const { width } = Dimensions.get('window');
  const qrSize = Math.min(width - SPACING.xl * 4, 360);
  const accent = variant === 'discount' ? COLORS.success : COLORS.primary;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.95)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: SPACING.xl,
        }}
      >
        <View style={{
          backgroundColor: '#fff',
          borderRadius: RADIUS.xl,
          padding: SPACING.xl,
          alignItems: 'center',
          shadowColor: accent,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.5,
          shadowRadius: 24,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: SPACING.md }}>
            <Icon name={variant === 'discount' ? 'ticket' : 'qr'} size={20} color={accent} />
            <Text style={{ color: '#000', fontSize: 18, fontWeight: '800' }}>{title}</Text>
          </View>
          {subtitle ? (
            <Text style={{ color: '#444', fontSize: 13, marginBottom: SPACING.lg, textAlign: 'center', maxWidth: qrSize }}>
              {subtitle}
            </Text>
          ) : null}

          <QRCode value={url} size={qrSize} backgroundColor="#fff" color="#000" />

          <Text
            numberOfLines={1}
            style={{
              color: '#666',
              fontSize: 11,
              marginTop: SPACING.md,
              maxWidth: qrSize,
              fontFamily: 'Menlo',
            }}
          >
            {url}
          </Text>
        </View>

        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: SPACING.lg }}>
          Tap anywhere to close
        </Text>
      </TouchableOpacity>
    </Modal>
  );
}

export default QRFullscreenModal;
