import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Dimensions,
  StyleSheet,
  ScrollView,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import { COLORS, SPACING, RADIUS, SHADOWS, GLASS } from '../../lib/theme';
import { LiquidGlass } from './LiquidGlass';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MENU_WIDTH = Math.min(SCREEN_WIDTH * 0.82, 340);

/** Screens that live inside the bottom tab navigator */
const TAB_SCREENS = new Set(['Dashboard', 'Events', 'People', 'Profile']);

/** Navigate correctly whether the target is a tab screen or a stack screen */
function navigateScreen(navigation: any, screen: string) {
  if (TAB_SCREENS.has(screen)) {
    navigation.navigate('MainTabs', { screen });
  } else {
    navigation.navigate(screen);
  }
}

/* ──────────── role helpers (mirrors web roles.js) ──────────── */
const ROLE_LEVELS: Record<string, number> = { admin: 3, manager: 2, volunteer: 1, member: 0 };
const hasRole = (user: any, min: string) => (ROLE_LEVELS[user?.role] ?? 0) >= (ROLE_LEVELS[min] ?? 0);
const isAdmin = (u: any) => hasRole(u, 'admin');
const isManager = (u: any) => hasRole(u, 'manager');
const isVolunteer = (u: any) => hasRole(u, 'volunteer');

/* ──────────── menu items ──────────── */
const PUBLIC_MENU: { title: string; screen: string; icon: string }[] = [
  { title: 'Dashboard', screen: 'Dashboard', icon: 'grid-outline' },
  { title: 'Events', screen: 'Events', icon: 'calendar-outline' },
  { title: 'People', screen: 'People', icon: 'people-outline' },
  { title: 'Profile', screen: 'Profile', icon: 'person-circle-outline' },
  { title: 'Notifications', screen: 'Notifications', icon: 'notifications-outline' },
];

const getStaffMenu = (user: any) => {
  const items: { title: string; screen: string; icon: string }[] = [];
  if (isVolunteer(user)) items.push({ title: 'Check-In Station', screen: 'StaffCheckIn', icon: 'scan-outline' });
  if (isVolunteer(user)) items.push({ title: 'QR Scanner', screen: 'EventScanner', icon: 'qr-code-outline' });
  if (isManager(user)) items.push({ title: 'Venues', screen: 'StaffVenues', icon: 'business-outline' });
  if (isManager(user)) items.push({ title: 'Volunteers', screen: 'StaffVolunteerManagement', icon: 'people-outline' });
  if (isManager(user)) items.push({ title: 'Managers Dashboard', screen: 'Dashboard', icon: 'bar-chart-outline' });
  if (isAdmin(user)) items.push({ title: 'Admin Dashboard', screen: 'Admin', icon: 'shield-checkmark-outline' });
  if (isAdmin(user)) items.push({ title: 'Analytics', screen: 'Analytics', icon: 'stats-chart-outline' });
  if (isAdmin(user)) items.push({ title: 'Sync Settings', screen: 'StaffSync', icon: 'sync-outline' });
  return items;
};

/* ═══════════════════ AppHeader ═══════════════════ */
interface AppHeaderProps {
  navigation: any;
}

export function AppHeader({ navigation }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const insets = useSafeAreaInsets();

  return (
    <>
      <View style={[styles.headerFloat, { top: insets.top + 6 }]}>
        <LiquidGlass
          intensity={GLASS.blurIntensity}
          borderRadius={RADIUS.pill}
          glowColor={GLASS.glowColor}
          style={[styles.headerPill, SHADOWS.glass] as any}
        >
          <View style={styles.headerInner}>
            {/* Logo */}
            <TouchableOpacity
              onPress={() => navigateScreen(navigation, 'Dashboard')}
              style={styles.logoContainer}
              activeOpacity={0.7}
            >
              <Image
                source={require('../../../assets/logo-icon.png')}
                style={{ width: 26, height: 26 }}
                resizeMode="contain"
              />
              <Text style={styles.logoText}>DISTRICT<Text style={styles.logoBold}>216</Text></Text>
            </TouchableOpacity>

            {/* Right actions */}
            <View style={styles.headerActions}>
              {/* Dashboard — admin/manager only */}
              {isManager(user) && (
                <TouchableOpacity
                  onPress={() => navigation.navigate(isAdmin(user) ? 'Admin' : 'MainTabs', isAdmin(user) ? undefined : { screen: 'Dashboard' })}
                  style={styles.headerBtn}
                  activeOpacity={0.7}
                >
                  <Ionicons name="grid-outline" size={19} color={COLORS.secondary} />
                </TouchableOpacity>
              )}

              {/* QR Scanner — staff only */}
              {isVolunteer(user) && (
                <TouchableOpacity
                  onPress={() => navigation.navigate('EventScanner')}
                  style={styles.headerBtn}
                  activeOpacity={0.7}
                >
                  <Ionicons name="scan-outline" size={19} color={COLORS.secondary} />
                </TouchableOpacity>
              )}

              {/* Quick-Add FAB — manager+ */}
              {isManager(user) && (
                <TouchableOpacity
                  onPress={() => setQuickAddOpen(true)}
                  style={[styles.headerBtn, styles.quickAddBtn]}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={18} color={COLORS.white} />
                </TouchableOpacity>
              )}

              {/* Notification Bell */}
              {user && (
                <TouchableOpacity
                  onPress={() => navigation.navigate('Notifications')}
                  style={styles.headerBtn}
                  activeOpacity={0.7}
                >
                  <Ionicons name="notifications-outline" size={19} color={COLORS.secondary} />
                  {unreadCount > 0 && (
                    <View style={{
                      position: 'absolute', top: 0, right: 0,
                      backgroundColor: COLORS.error, borderRadius: 8,
                      minWidth: 16, height: 16,
                      justifyContent: 'center', alignItems: 'center',
                      paddingHorizontal: 3,
                    }}>
                      <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}

              {/* Menu toggle */}
              <TouchableOpacity
                onPress={() => setMenuOpen(true)}
                style={styles.headerBtn}
                activeOpacity={0.7}
              >
                <Ionicons name="menu" size={21} color="rgba(255,255,255,0.65)" />
              </TouchableOpacity>
            </View>
          </View>
        </LiquidGlass>
      </View>

      <SideMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        navigation={navigation}
      />

      <QuickAddMenu
        visible={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        navigation={navigation}
      />
    </>
  );
}

/* ═══════════════════ QuickAddMenu ═══════════════════ */
const QUICK_ADD_ITEMS = [
  { title: 'New Event', tabScreen: 'Events', icon: 'calendar' as const, param: { openCreate: true } },
  { title: 'Add Volunteer', screen: 'StaffVolunteerManagement', icon: 'people' as const, param: { openCreate: true } },
  { title: 'Add Venue', screen: 'StaffVenues', icon: 'business' as const, param: { openCreate: true } },
];

function QuickAddMenu({ visible, onClose, navigation }: { visible: boolean; onClose: () => void; navigation: any }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, damping: 22, stiffness: 300, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 0.85, duration: 150, useNativeDriver: true }),
      ]).start(() => setRendered(false));
    }
  }, [visible]);

  if (!rendered) return null;

  const navigateTo = (item: typeof QUICK_ADD_ITEMS[number]) => {
    onClose();
    setTimeout(() => {
      if ('tabScreen' in item && item.tabScreen) {
        navigation.navigate('MainTabs', { screen: item.tabScreen, params: item.param });
      } else if ('screen' in item && item.screen) {
        navigation.navigate(item.screen, item.param);
      }
    }, 200);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.quickAddPanel,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <Text style={styles.quickAddTitle}>Quick Add</Text>
        {QUICK_ADD_ITEMS.map((item) => (
          <TouchableOpacity
            key={item.title}
            onPress={() => navigateTo(item)}
            style={styles.quickAddItem}
            activeOpacity={0.7}
          >
            <View style={styles.quickAddIcon}>
              <Ionicons name={item.icon as any} size={18} color={COLORS.white} />
            </View>
            <Text style={styles.quickAddItemText}>{item.title}</Text>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </View>
  );
}

/* ═══════════════════ SideMenu ═══════════════════ */
interface SideMenuProps {
  visible: boolean;
  onClose: () => void;
  navigation: any;
}

function SideMenu({ visible, onClose, navigation }: SideMenuProps) {
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, damping: 28, stiffness: 280, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: SCREEN_WIDTH, damping: 28, stiffness: 280, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => setRendered(false));
    }
  }, [visible]);

  if (!rendered) return null;

  const staffMenu = getStaffMenu(user);
  const roleLabel = isAdmin(user) ? 'Admin' : isManager(user) ? 'Staff' : isVolunteer(user) ? 'Volunteer' : null;

  const navigateTo = (screen: string) => {
    onClose();
    setTimeout(() => navigateScreen(navigation, screen), 250);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      </Animated.View>

      {/* Drawer */}
      <Animated.View
        style={[
          styles.drawer,
          {
            width: MENU_WIDTH,
            paddingTop: insets.top + 8,
            paddingBottom: insets.bottom + 16,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        {/* Header */}
        <View style={styles.drawerHeader}>
          <View style={styles.drawerBrand}>
            <Image
              source={require('../../../assets/logo-icon.png')}
              style={{ width: 26, height: 26 }}
              resizeMode="contain"
            />
            <Text style={styles.drawerTitle}>DISTRICT<Text style={styles.drawerTitleBold}>216</Text></Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
            <Ionicons name="close" size={22} color="rgba(255,255,255,0.5)" />
          </TouchableOpacity>
        </View>

        {/* User info */}
        {user && (
          <View style={styles.userSection}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={18} color={COLORS.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName} numberOfLines={1}>{user.full_name || user.email}</Text>
              <Text style={styles.userRole}>{roleLabel || 'Member'}</Text>
            </View>
          </View>
        )}

        <View style={styles.divider} />

        {/* Scrollable menu */}
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} bounces={false}>
          {/* Public items */}
          {PUBLIC_MENU.map((item) => (
            <TouchableOpacity
              key={item.screen}
              onPress={() => navigateTo(item.screen)}
              style={styles.menuItem}
              activeOpacity={0.6}
            >
              <Ionicons name={item.icon as any} size={20} color="rgba(255,255,255,0.6)" />
              <Text style={styles.menuItemText}>{item.title}</Text>
              <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.2)" />
            </TouchableOpacity>
          ))}

          {/* Staff section */}
          {staffMenu.length > 0 && (
            <>
              <View style={[styles.divider, { marginTop: SPACING.lg }]} />
              <Text style={styles.sectionLabel}>{roleLabel}</Text>
              {staffMenu.map((item) => (
                <TouchableOpacity
                  key={item.screen}
                  onPress={() => navigateTo(item.screen)}
                  style={styles.menuItem}
                  activeOpacity={0.6}
                >
                  <Ionicons name={item.icon as any} size={20} color={COLORS.secondary} />
                  <Text style={[styles.menuItemText, { color: 'rgba(114,124,255,0.85)' }]}>{item.title}</Text>
                  <Ionicons name="chevron-forward" size={16} color="rgba(114,124,255,0.2)" />
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={{ paddingHorizontal: SPACING.lg }}>
          {user && (
            <TouchableOpacity
              onPress={() => { onClose(); logout(); }}
              style={styles.logoutBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="log-out-outline" size={18} color="rgba(255,255,255,0.4)" />
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/* ═══════════════════ Styles ═══════════════════ */
const styles = StyleSheet.create({
  // Floating header pill
  headerFloat: {
    position: 'absolute',
    left: GLASS.floatMargin,
    right: GLASS.floatMargin,
    zIndex: 90,
  },
  headerPill: {
    // height set by inner content
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: GLASS.headerHeight,
    paddingHorizontal: SPACING.lg,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 2,
  },
  logoBold: {
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    width: 30,
    height: 30,
  },

  // Quick-add panel
  quickAddPanel: {
    position: 'absolute',
    top: 70,
    right: GLASS.floatMargin + 4,
    width: 200,
    backgroundColor: 'rgba(15,10,46,0.95)',
    borderRadius: RADIUS.pill,
    borderWidth: 0.5,
    borderColor: GLASS.glowColor,
    padding: SPACING.sm,
    zIndex: 100,
    ...SHADOWS.glass,
  },
  quickAddTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  quickAddItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
  },
  quickAddIcon: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary + '30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddItemText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '500',
  },

  // Side menu
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    zIndex: 99,
  },
  drawer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15,10,46,0.92)',
    borderLeftWidth: 0.5,
    borderLeftColor: GLASS.glowColor,
    zIndex: 100,
    ...SHADOWS.glass,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  drawerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 2,
  },
  drawerTitleBold: {
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  userRole: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(114,124,255,0.1)',
    marginHorizontal: SPACING.lg,
    marginVertical: SPACING.sm,
  },
  sectionLabel: {
    color: 'rgba(114,124,255,0.5)',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    paddingHorizontal: SPACING.lg + 4,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.lg,
    marginHorizontal: 6,
  },
  menuItemText: {
    flex: 1,
    color: 'rgba(255,255,255,0.75)',
    fontSize: 15,
  },
  ctaButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.xl,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  ctaText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  logoutText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13,
  },
});
