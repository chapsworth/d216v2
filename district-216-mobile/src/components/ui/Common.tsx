import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, ScrollView, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING, GLASS } from '../../lib/theme';
import { Icon } from './Icon';

// ScreenWrapper
export function ScreenWrapper({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ flex: 1, backgroundColor: COLORS.background }, style]}>
      {children}
    </View>
  );
}

// ScreenScroll - scrollable screen content
export function ScreenScroll({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <ScrollView
      style={[{ flex: 1, backgroundColor: COLORS.background }, style]}
      contentContainerStyle={{ padding: SPACING.lg, paddingBottom: GLASS.tabBarHeight + 80 }}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

// HeaderBack - back button + title for inner screens
export function HeaderBack({
  title,
  onBack,
  rightAction,
}: {
  title: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.lg,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        <TouchableOpacity onPress={onBack} style={{ marginRight: SPACING.md, flexDirection: 'row', alignItems: 'center' }}>
          <Icon name="back" size={18} color={COLORS.textSecondary} />
          <Text style={{ color: COLORS.textSecondary, fontSize: 16, marginLeft: 2 }}>Back</Text>
        </TouchableOpacity>
        <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', flex: 1 }} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {rightAction}
    </View>
  );
}

// SectionTitle
export function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.md }}>
      {title}
      {count !== undefined && (
        <Text style={{ color: COLORS.textSecondary }}>{` (${count})`}</Text>
      )}
    </Text>
  );
}

// EmptyState
export function EmptyState({
  icon,
  title,
  subtitle,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View
      style={{
        backgroundColor: COLORS.cardBg,
        borderWidth: 1,
        borderColor: COLORS.cardBorder,
        borderRadius: RADIUS.lg,
        padding: SPACING.xxxl,
        alignItems: 'center',
      }}
    >
      {icon}
      <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '600', marginTop: SPACING.lg, textAlign: 'center' }}>
        {title}
      </Text>
      {subtitle && (
        <Text style={{ color: COLORS.textSecondary, fontSize: 14, marginTop: SPACING.sm, textAlign: 'center' }}>
          {subtitle}
        </Text>
      )}
      {action && <View style={{ marginTop: SPACING.lg }}>{action}</View>}
    </View>
  );
}

// LoadingScreen
export function LoadingScreen({ message }: { message?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color={COLORS.primaryLight} />
      {message && (
        <Text style={{ color: COLORS.textSecondary, fontSize: 16, marginTop: SPACING.lg }}>{message}</Text>
      )}
    </View>
  );
}

// TabBar
export function TabBar({
  tabs,
  activeTab,
  onTabChange,
}: {
  tabs: { key: string; label: string; count?: number }[];
  activeTab: string;
  onTabChange: (key: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{
        backgroundColor: COLORS.inputBg,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.inputBorder,
        marginBottom: SPACING.lg,
        maxHeight: 44,
      }}
      contentContainerStyle={{ padding: 4 }}
    >
      {tabs.map((tab) => (
        <TouchableOpacity
          key={tab.key}
          onPress={() => onTabChange(tab.key)}
          style={{
            paddingHorizontal: SPACING.md,
            paddingVertical: SPACING.sm,
            borderRadius: RADIUS.sm,
            backgroundColor: activeTab === tab.key ? COLORS.primary : 'transparent',
            marginRight: 2,
          }}
        >
          <Text
            style={{
              color: activeTab === tab.key ? COLORS.white : COLORS.textSecondary,
              fontSize: 13,
              fontWeight: activeTab === tab.key ? '600' : '400',
            }}
          >
            {tab.label}
            {tab.count !== undefined ? ` (${tab.count})` : ''}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

// SearchBar
export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search...',
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}) {
  return (
    <View
      style={{
        backgroundColor: COLORS.inputBg,
        borderWidth: 1,
        borderColor: COLORS.inputBorder,
        borderRadius: RADIUS.md,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: SPACING.md,
        marginBottom: SPACING.lg,
      }}
    >
      <Icon name="search" size={18} color={COLORS.textSecondary} style={{ marginRight: SPACING.sm }} />
      <View style={{ flex: 1 }}>
        <Input value={value} onChangeText={onChangeText} placeholder={placeholder} />
      </View>
    </View>
  );
}

// Inline Input without extra wrapping for SearchBar
function Input({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  const { TextInput } = require('react-native');
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={COLORS.textMuted}
      style={{
        color: COLORS.white,
        fontSize: 15,
        paddingVertical: SPACING.md,
      }}
    />
  );
}

// StatsCard
export function StatsCard({
  icon,
  title,
  value,
  subtitle,
  color,
  onPress,
}: {
  icon?: React.ReactNode;
  title: string;
  value: number | string;
  subtitle?: string;
  color?: string;
  onPress?: () => void;
}) {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      onPress={onPress}
      style={{
        backgroundColor: COLORS.cardBg,
        borderWidth: 1,
        borderColor: color || COLORS.cardBorder,
        borderRadius: RADIUS.lg,
        padding: SPACING.md,
        alignItems: 'center',
        flex: 1,
      }}
    >
      {icon}
      <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: 'bold', marginTop: SPACING.xs }}>
        {value}
      </Text>
      <Text style={{ color: COLORS.textSecondary, fontSize: 11, textAlign: 'center' }} numberOfLines={1}>
        {title}
      </Text>
      {subtitle && (
        <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{subtitle}</Text>
      )}
    </Wrapper>
  );
}

// ProgressBar
export function ProgressBar({ progress, color }: { progress: number; color?: string }) {
  return (
    <View
      style={{
        height: 10,
        backgroundColor: COLORS.inputBg,
        borderRadius: RADIUS.full,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${Math.min(100, Math.max(0, progress))}%`,
          backgroundColor: color || COLORS.primary,
          borderRadius: RADIUS.full,
        }}
      />
    </View>
  );
}
