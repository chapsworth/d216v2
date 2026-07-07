// Membership tier constants — single source of truth shared across the web app.
// Keep aligned with src/lib/membership.ts in the mobile app and with the
// _guest_limit_for_tier SQL function in supabase migrations.

export const MEMBERSHIP_TIERS = ['online', 'tdh', 'marquee', 'business'];

export const GUEST_LIMITS = {
  online: 0,
  tdh: 6,
  marquee: 8,
  business: 12,
};

// Annual complimentary-ticket allowances per tier. Resets each year via the
// same mechanism as guest passes (members.comps_used_this_year). Keep in sync
// with the _comp_limit_for_tier SQL function.
export const COMP_LIMITS = {
  online: 0,
  tdh: 6,
  marquee: 8,
  business: 12,
};

export const TIER_LABELS = {
  online: 'Online',
  tdh: 'TDH',
  marquee: 'Marquee',
  business: 'Business',
};

// Tailwind-friendly accent colors per tier.
export const TIER_COLORS = {
  online: 'text-white/70',
  tdh: 'text-blue-400',
  marquee: 'text-purple-400',
  business: 'text-amber-400',
};

export function getGuestLimit(tier) {
  return GUEST_LIMITS[tier] || 0;
}

export function getRemainingGuests(member) {
  if (!member) return 0;
  const limit = getGuestLimit(member.membership_tier);
  const used = member.guests_used_this_year || 0;
  return Math.max(0, limit - used);
}

export function getCompLimit(tier) {
  return COMP_LIMITS[tier] || 0;
}

export function getRemainingComps(member) {
  if (!member) return 0;
  const limit = getCompLimit(member.membership_tier);
  const used = member.comps_used_this_year || 0;
  return Math.max(0, limit - used);
}
