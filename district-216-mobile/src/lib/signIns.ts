// Non-blocking dual-write utility for sign_ins table.
// Every check-in path calls recordSignIn; failures are console.warn only
// so they never break existing check-in flows.

import { supabase } from '../api/supabase';

export type SignInType = 'member' | 'member_guest' | 'volunteer' | 'comp' | 'vendor' | 'eventbrite' | 'walk_in';
export type SignInSource = 'manual' | 'qr_scan' | 'staff' | 'mobile_app' | 'eventbrite' | 'humanitix';

interface RecordSignInParams {
  eventId: string | null;
  eventTitle?: string | null;
  memberId?: string | null;
  name: string;
  email?: string | null;
  signInType: SignInType;
  source?: SignInSource;
  checkedInBy?: string | null;
  notes?: string | null;
  guestOfMemberId?: string | null;
}

export async function recordSignIn({
  eventId,
  eventTitle = null,
  memberId = null,
  name,
  email = null,
  signInType,
  source = 'manual',
  checkedInBy = null,
  notes = null,
  guestOfMemberId = null,
}: RecordSignInParams): Promise<void> {
  try {
    const { error } = await supabase.from('sign_ins').insert({
      event_id: eventId || null,
      // Persist the event title alongside the id so the Check-Ins list can
      // display "Reflection Circle" instead of falling back to "Event AAD39936".
      event_title: eventTitle || null,
      member_id: memberId || null,
      name: name || 'Unknown',
      email: email ? email.toLowerCase() : null,
      sign_in_type: signInType,
      source,
      checked_in_by: checkedInBy || null,
      notes: notes || null,
      guest_of_member_id: guestOfMemberId || null,
      checked_in_at: new Date().toISOString(),
    });
    if (error) console.warn('[signIns] recordSignIn failed:', error.message);
  } catch (err: any) {
    console.warn('[signIns] recordSignIn threw:', err?.message ?? err);
  }
}

interface RemoveSignInParams {
  eventId: string;
  email: string;
  signInType: SignInType;
}

export async function removeSignIn({ eventId, email, signInType }: RemoveSignInParams): Promise<void> {
  try {
    const { error } = await supabase
      .from('sign_ins')
      .delete()
      .eq('event_id', eventId)
      .eq('email', email.toLowerCase())
      .eq('sign_in_type', signInType);
    if (error) console.warn('[signIns] removeSignIn failed:', error.message);
  } catch (err: any) {
    console.warn('[signIns] removeSignIn threw:', err?.message ?? err);
  }
}
