/**
 * Role-based access control for District 216.
 * 
 * Role hierarchy (highest to lowest):
 *   admin    → Full access to everything
 *   manager  → Staff operations, event management, member oversight (no billing/sync/plans)
 *   volunteer → Check-in, tonight's list, checklists, own volunteer data
 *   member   → Public pages only (default)
 */

const ROLE_LEVELS = {
  admin: 3,
  manager: 2,
  volunteer: 1,
  member: 0,
};

/** Check if user has at least the given role level */
export function hasRole(user, minRole) {
  const userLevel = ROLE_LEVELS[user?.role] ?? 0;
  const requiredLevel = ROLE_LEVELS[minRole] ?? 0;
  return userLevel >= requiredLevel;
}

/** Convenience checks */
export const isAdmin = (user) => hasRole(user, 'admin');
export const isManager = (user) => hasRole(user, 'manager');
export const isVolunteer = (user) => hasRole(user, 'volunteer');
export const isStaff = (user) => hasRole(user, 'manager'); // alias: manager+ = staff

/**
 * Page-level access map.
 * Each page key maps to the minimum role required to view it.
 * Pages not listed are public (member-level / no auth required).
 */
export const PAGE_ACCESS = {
  // Admin-only
  Admin: 'admin',
  AdminPlans: 'admin',
  AdminSubscriptions: 'admin',
  MediaLibrary: 'admin',
  StaffSync: 'admin',
  StaffPeople: 'admin',
  Roadmap: 'admin',

  // Manager+ (managers and admins)
  StaffDashboard: 'manager',
  StaffEvents: 'manager',
  StaffVendors: 'manager',
  StaffVenues: 'manager',
  StaffVolunteerManagement: 'manager',
  VendorManagement: 'manager',
  StaffDoorSales: 'manager',
  EventScanner: 'manager',
  EventCheckInAdmin: 'manager',

  // Volunteer+ (volunteers, managers, admins)
  Console: 'volunteer',
  StaffCheckIn: 'volunteer',
  StaffChecklist: 'volunteer',
  StaffTonightList: 'volunteer',
  StaffVolunteers: 'volunteer',
  EventQRCodes: 'volunteer',
};

/** Check if a user can access a given page */
export function canAccessPage(user, pageName) {
  const minRole = PAGE_ACCESS[pageName];
  if (!minRole) return true; // public page
  return hasRole(user, minRole);
}

/** Get the display label for a role */
export function getRoleLabel(role) {
  const labels = {
    admin: 'Admin',
    manager: 'Manager',
    volunteer: 'Volunteer',
    member: 'Member',
  };
  return labels[role] || 'Member';
}

/** Get badge color classes for a role */
export function getRoleBadgeColor(role) {
  const colors = {
    admin: 'from-amber-500 to-orange-500',
    manager: 'from-blue-500 to-cyan-500',
    volunteer: 'from-emerald-500 to-green-500',
    member: 'from-gray-500 to-gray-600',
  };
  return colors[role] || colors.member;
}

/** All assignable roles (for admin role management UI) */
export const ASSIGNABLE_ROLES = ['admin', 'manager', 'volunteer', 'member'];

/** Hardcoded super-admin emails that should always have admin role */
export const SUPER_ADMINS = ['chapsworth@gmail.com'];

/** Ensure super-admins have their role set. Call after auth.
 *  Compares against `users.role` specifically (the value RLS reads), not
 *  the merged display role — otherwise a super-admin whose `users.role`
 *  is still 'member' but `members.role` is 'admin' would never get healed,
 *  and every privileged write would 'permission denied'.
 */
export async function ensureSuperAdmin(supabaseClient, user) {
  if (!user?.email) return;
  if (!SUPER_ADMINS.includes(user.email.toLowerCase())) return;

  const usersRole = user._users_role ?? user.role;
  if (usersRole === 'admin') return;

  try {
    // Direct UPDATE on public.users is allowed for the user's own row by the
    // `users_update_own` policy when `is_admin()` is true; otherwise the RLS
    // check on the WITH CHECK clause blocks it. Try direct first, fall back
    // to the SECURITY DEFINER RPC if available (added 2026-05-04 migration).
    const direct = await supabaseClient
      .from('users')
      .update({ role: 'admin' })
      .eq('id', user.id);
    if (direct.error) {
      const rpc = await supabaseClient.rpc('admin_set_user_role', {
        p_email: user.email,
        p_role: 'admin',
      });
      if (rpc.error) throw rpc.error;
    }
    user.role = 'admin';
    user._users_role = 'admin';
  } catch (e) {
    console.error('Failed to set super-admin role:', e);
  }
}
