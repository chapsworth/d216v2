// District 216 Theme Constants
export const COLORS = {
  // Brand colors
  primary: '#3210FC',
  secondary: '#727CFF',
  primaryLight: '#727CFF',
  primaryDark: '#2808d4',
  background: '#20124D',
  backgroundLight: 'rgba(32, 18, 77, 0.95)',

  // Text
  white: '#FFFFFF',
  textPrimary: '#FEFEFE',
  textSecondary: '#727CFF',
  textMuted: 'rgba(114, 124, 255, 0.7)',

  // Status / semantic
  success: '#22c55e',
  successDark: '#16a34a',
  error: '#ef4444',
  errorDark: '#dc2626',
  warning: '#f59e0b',
  warningDark: '#d97706',
  info: '#3b82f6',

  // Tier colors
  tierOnline: '#22c55e',
  tierTDH: '#3b82f6',
  tierMarquee: '#a855f7',
  tierBusiness: '#f97316',

  // Cards / surfaces
  cardBg: 'rgba(50, 16, 252, 0.1)',
  cardBorder: 'rgba(50, 16, 252, 0.3)',
  inputBg: 'rgba(50, 16, 252, 0.2)',
  inputBorder: 'rgba(50, 16, 252, 0.5)',

  // Shorthand aliases
  card: 'rgba(50, 16, 252, 0.1)',
  border: 'rgba(50, 16, 252, 0.3)',

  // Other
  overlay: 'rgba(0, 0, 0, 0.6)',
  transparent: 'transparent',

  // Category colors
  purple: '#a855f7',
  cyan: '#06b6d4',
  pink: '#ec4899',
  orange: '#f97316',
  yellow: '#eab308',
  blue: '#3b82f6',
  green: '#22c55e',
  red: '#ef4444',
  gray: '#6b7280',

  // Staff role colors — Volunteers (light blue), Managers (dark blue), Admins (orange)
  roleVolunteer: '#60a5fa',
  roleManager: '#1e3a8a',
  roleAdmin: '#f97316',
  roleMember: '#6b7280',
};

/** Staff role → color, shared across People, Check-In Station, and profile screens. */
export const ROLE_COLORS: Record<string, string> = {
  member: COLORS.roleMember,
  volunteer: COLORS.roleVolunteer,
  manager: COLORS.roleManager,
  admin: COLORS.roleAdmin,
};

/** Non-member (yellow), Member (green), Staff (blue) grouping colors used in the People / Check-In chip categories. */
export const PEOPLE_GROUP_COLORS = {
  nonMember: COLORS.yellow,
  member: COLORS.green,
  staff: COLORS.blue,
};

export const FONTS = {
  regular: 'System',
  bold: 'System',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const RADIUS = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 28,
  full: 999,
};

export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  glass: {
    shadowColor: '#3210FC',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
};

/** Spacing used by floating pill bars from screen edges */
export const GLASS = {
  headerHeight: 52,
  tabBarHeight: 58,
  floatMargin: 12,
  blurIntensity: 40,
  glowColor: 'rgba(114,124,255,0.22)',
  glowColorSubtle: 'rgba(255,255,255,0.12)',
};
