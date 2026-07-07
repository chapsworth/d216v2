/**
 * Eventbrite URL helpers — deterministic, no API calls.
 *
 * Two URL shapes per event:
 *   Regular:   https://www.eventbrite.com/e/{id}
 *   Discount:  https://www.eventbrite.com/e/{id}/?discount={code}
 *
 * Eventbrite auto-applies the discount on the checkout page when ?discount=
 * is present. No login or OAuth required.
 */

const EB_BASE = 'https://www.eventbrite.com/e';

/** Pulls the Eventbrite event id from a D216 event row, regardless of column name. */
export function getEventbriteId(event: any): string | null {
  if (!event) return null;
  const id =
    event.eventbrite_id ||
    event.eventbrite_event_id ||
    event.eventbriteId ||
    null;
  return id ? String(id).trim() : null;
}

/** Public URL for buying a ticket at full price. */
export function buildRegularUrl(eventbriteId: string): string {
  return `${EB_BASE}/${eventbriteId}`;
}

/** Public URL with a discount code pre-applied at checkout. */
export function buildDiscountUrl(eventbriteId: string, code: string): string {
  const safe = encodeURIComponent(code.trim());
  return `${EB_BASE}/${eventbriteId}/?discount=${safe}`;
}
