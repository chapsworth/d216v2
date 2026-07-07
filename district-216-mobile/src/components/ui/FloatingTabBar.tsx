import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, SHADOWS, GLASS } from '../../lib/theme';
import { LiquidGlass } from './LiquidGlass';

type IoniconsName = keyof typeof Ionicons.glyphMap;

const TAB_ICONS: Record<string, { active: IoniconsName; inactive: IoniconsName }> = {
  Dashboard: { active: 'grid', inactive: 'grid-outline' },
  Events: { active: 'calendar', inactive: 'calendar-outline' },
  People: { active: 'people', inactive: 'people-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

/**
 * Floating pill-shaped tab bar with liquid glass effect.
 * Rendered as a custom tabBar by React Navigation.
 */
export function FloatingTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 8) + 4;

  return (
    <View style={[styles.floatWrapper, { bottom: bottomOffset }]}>
      <LiquidGlass
        intensity={GLASS.blurIntensity}
        borderRadius={RADIUS.pill}
        glowColor={GLASS.glowColor}
        style={[styles.pillContainer, SHADOWS.glass] as any}
      >
        <View style={styles.tabRow}>
          {state.routes.map((route: any, index: number) => {
            const { options } = descriptors[route.key];
            const label = options.tabBarLabel ?? route.name;
            const isFocused = state.index === index;
            const icons = TAB_ICONS[route.name];
            const iconName = isFocused ? icons?.active : icons?.inactive;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: 'tabLongPress', target: route.key });
            };

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                onPress={onPress}
                onLongPress={onLongPress}
                activeOpacity={0.7}
                style={styles.tabItem}
              >
                <View style={[styles.tabIconWrap, isFocused && styles.tabIconActive]}>
                  <Ionicons
                    name={iconName || 'ellipse-outline'}
                    size={21}
                    color={isFocused ? COLORS.white : COLORS.textMuted}
                  />
                </View>
                <Text
                  style={[
                    styles.tabLabel,
                    { color: isFocused ? COLORS.white : COLORS.textMuted },
                    isFocused && styles.tabLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </LiquidGlass>
    </View>
  );
}

const styles = StyleSheet.create({
  floatWrapper: {
    position: 'absolute',
    left: GLASS.floatMargin,
    right: GLASS.floatMargin,
    zIndex: 90,
  },
  pillContainer: {
    // shape & shadow handled by LiquidGlass + floatWrapper
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: GLASS.tabBarHeight,
    paddingHorizontal: SPACING.sm,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabIconWrap: {
    width: 36,
    height: 28,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconActive: {
    backgroundColor: 'rgba(50,16,252,0.55)',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  tabLabelActive: {
    fontWeight: '700',
  },
});

export default FloatingTabBar;
