// Non-blocking dual-write utility for sign_ins table.
// Every check-in path calls recordSignIn; failures are console.warn only
// so they never break existing check-in flows.

export async function recordSignIn(supabase, {
  eventId,
  memberId = null,
  name,
  email = null,
  signInType,      // member | member_guest | volunteer | comp | eventbrite | walk_in
  source = 'manual', // manual | eventbrite | humanitix | qr_scan | staff | mobile_app
  checkedInBy = null,
  notes = null,
  guestOfMemberId = null,
}) {
  try {
    const { error } = await supabase.from('sign_ins').insert({
      event_id:           eventId   || null,
      member_id:          memberId  || null,
      name:               name      || 'Unknown',
      email:              email     ? email.toLowerCase() : null,
      sign_in_type:       signInType,
      source,
      checked_in_by:      checkedInBy || null,
      notes:              notes     || null,
      guest_of_member_id: guestOfMemberId || null,
      checked_in_at:      new Date().toISOString(),
    });
    if (error) console.warn('[signIns] recordSignIn failed:', error.message);
  } catch (err) {
    console.warn('[signIns] recordSignIn threw:', err);
  }
}

export async function removeSignIn(supabase, { eventId, email, signInType }) {
  try {
    let q = supabase.from('sign_ins').delete();
    if (eventId)    q = q.eq('event_id', eventId);
    if (email)      q = q.eq('email', email.toLowerCase());
    if (signInType) q = q.eq('sign_in_type', signInType);
    const { error } = await q;
    if (error) console.warn('[signIns] removeSignIn failed:', error.message);
  } catch (err) {
    console.warn('[signIns] removeSignIn threw:', err);
  }
}
