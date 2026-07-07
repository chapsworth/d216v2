// Membership tier constants — single source of truth shared across the mobile app.
// Keep aligned with district-216/src/lib/membership.js (web) and the
// _guest_limit_for_tier SQL function in supabase migrations.

export const MEMBERSHIP_TIERS = ['online', 'tdh', 'marquee', 'business'] as const;

export type MembershipTier = (typeof MEMBERSHIP_TIERS)[number];

export const GUEST_LIMITS: Record<string, number> = {
  online: 0,
  tdh: 6,
  marquee: 8,
  business: 12,
};

// Annual complimentary-ticket allowances per tier. Mirrors GUEST_LIMITS and
// resets via the same yearly mechanism (members.comps_used_this_year).
export const COMP_LIMITS: Record<string, number> = {
  online: 0,
  tdh: 6,
  marquee: 8,
  business: 12,
};

export const TIER_LABELS: Record<string, string> = {
  online: 'Online',
  tdh: 'TDH',
  marquee: 'Marquee',
  business: 'Business',
};

export function getGuestLimit(tier?: string | null): number {
  return GUEST_LIMITS[tier ?? ''] || 0;
}

export function getRemainingGuests(member: { membership_tier?: string; guests_used_this_year?: number } | null | undefined): number {
  if (!member) return 0;
  const limit = getGuestLimit(member.membership_tier);
  const used = member.guests_used_this_year || 0;
  return Math.max(0, limit - used);
}

export function getCompLimit(tier?: string | null): number {
  return COMP_LIMITS[tier ?? ''] || 0;
}

export function getRemainingComps(member: { membership_tier?: string; comps_used_this_year?: number } | null | undefined): number {
  if (!member) return 0;
  const limit = getCompLimit(member.membership_tier);
  const used = member.comps_used_this_year || 0;
  return Math.max(0, limit - used);
}
