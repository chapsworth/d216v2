import React from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../../lib/theme';

// Centralized icon component — maps semantic names to vector glyphs
// Replaces all emoji usage throughout the app with crisp glyph icons

type IoniconsName = keyof typeof Ionicons.glyphMap;
type MCIName = keyof typeof MaterialCommunityIcons.glyphMap;

const ICON_MAP: Record<string, { set: 'ion' | 'mci'; name: string }> = {
  // Navigation / Actions
  'back': { set: 'ion', name: 'chevron-back' },
  'forward': { set: 'ion', name: 'chevron-forward' },
  'close': { set: 'ion', name: 'close' },
  'search': { set: 'ion', name: 'search-outline' },
  'share': { set: 'ion', name: 'share-outline' },
  'delete': { set: 'ion', name: 'trash-outline' },
  'sync': { set: 'ion', name: 'sync-outline' },
  'settings': { set: 'ion', name: 'settings-outline' },

  // Status
  'check': { set: 'ion', name: 'checkmark' },
  'check-circle': { set: 'ion', name: 'checkmark-circle' },
  'check-square': { set: 'ion', name: 'checkbox-outline' },
  'uncheck-square': { set: 'ion', name: 'square-outline' },
  'warning': { set: 'ion', name: 'warning-outline' },
  'error': { set: 'ion', name: 'close-circle' },
  'success': { set: 'ion', name: 'checkmark-circle' },
  'star': { set: 'ion', name: 'star' },
  'star-outline': { set: 'ion', name: 'star-outline' },

  // Content types
  'calendar': { set: 'ion', name: 'calendar-outline' },
  'calendar-filled': { set: 'ion', name: 'calendar' },
  'location': { set: 'ion', name: 'location-outline' },
  'clock': { set: 'ion', name: 'time-outline' },
  'alarm': { set: 'ion', name: 'alarm-outline' },
  'camera': { set: 'ion', name: 'camera-outline' },
  'ticket': { set: 'ion', name: 'ticket-outline' },
  'globe': { set: 'ion', name: 'globe-outline' },
  'qr': { set: 'ion', name: 'qr-code-outline' },
  'play': { set: 'ion', name: 'play' },
  'pause': { set: 'ion', name: 'pause' },
  'checkmark': { set: 'ion', name: 'checkmark' },
  'checkmark-circle': { set: 'ion', name: 'checkmark-circle' },

  // People
  'person': { set: 'ion', name: 'person-outline' },
  'person-add': { set: 'ion', name: 'person-add-outline' },
  'people': { set: 'ion', name: 'people-outline' },
  'hand-raised': { set: 'ion', name: 'hand-left-outline' },
  'handshake': { set: 'mci', name: 'handshake-outline' },

  // Objects
  'clipboard': { set: 'ion', name: 'clipboard-outline' },
  'cube': { set: 'ion', name: 'cube-outline' },
  'gift': { set: 'ion', name: 'gift-outline' },
  'cart': { set: 'ion', name: 'cart-outline' },
  'bag': { set: 'ion', name: 'bag-outline' },
  'card': { set: 'ion', name: 'card-outline' },
  'lock': { set: 'ion', name: 'lock-closed-outline' },
  'mail': { set: 'ion', name: 'mail-outline' },
  'phone': { set: 'ion', name: 'call-outline' },
  'keypad': { set: 'ion', name: 'keypad-outline' },
  'receipt': { set: 'ion', name: 'receipt-outline' },

  // Media
  'chat': { set: 'ion', name: 'chatbubbles-outline' },
  'video': { set: 'ion', name: 'videocam-outline' },
  'music': { set: 'ion', name: 'musical-notes-outline' },
  'palette': { set: 'ion', name: 'color-palette-outline' },
  'book': { set: 'ion', name: 'book-outline' },
  'newspaper': { set: 'ion', name: 'newspaper-outline' },
  'document': { set: 'ion', name: 'document-outline' },
  'folder': { set: 'ion', name: 'folder-outline' },
  'image': { set: 'ion', name: 'image-outline' },

  // Places
  'storefront': { set: 'ion', name: 'storefront-outline' },
  'sparkles': { set: 'ion', name: 'sparkles' },

  // Tools
  'construct': { set: 'ion', name: 'construct-outline' },
  'brush': { set: 'ion', name: 'brush-outline' },
  'bar-chart': { set: 'ion', name: 'bar-chart-outline' },
  'happy': { set: 'ion', name: 'happy-outline' },
  'circle': { set: 'ion', name: 'radio-button-off' },
};

interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: any;
}

export function Icon({ name, size = 20, color = COLORS.textSecondary, style }: IconProps) {
  const mapping = ICON_MAP[name];

  if (!mapping) {
    // Fallback: try to use name directly as an Ionicons glyph
    return <Ionicons name={name as IoniconsName} size={size} color={color} style={style} />;
  }

  if (mapping.set === 'mci') {
    return <MaterialCommunityIcons name={mapping.name as MCIName} size={size} color={color} style={style} />;
  }

  return <Ionicons name={mapping.name as IoniconsName} size={size} color={color} style={style} />;
}

// Convenience: inline icon with text (replaces "📅 Some text" pattern)
export function IconText({
  icon,
  text,
  size = 14,
  iconSize,
  color = COLORS.textSecondary,
  iconColor,
  style,
  gap = 6,
}: {
  icon: string;
  text: string;
  size?: number;
  iconSize?: number;
  color?: string;
  iconColor?: string;
  style?: any;
  gap?: number;
}) {
  return (
    <React.Fragment>
      <Icon name={icon} size={iconSize || size} color={iconColor || color} style={{ marginRight: gap, ...style }} />
    </React.Fragment>
  );
}

export default Icon;
