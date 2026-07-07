# District 216 Staff App — Project Roadmap

> React Native / Expo mobile app for District 216 event management, powered by Supabase.

---

## COMPLETED

### Phase 1: Foundation

- [x] React Native / Expo SDK 55 project setup
- [x] TypeScript configuration
- [x] React Navigation (bottom tabs + native stack, 35 screens)
- [x] Design system (theme.ts — colors, spacing, radius, shadows, fonts)
- [x] UI component library (Button, Card, Input, Badge, Common utilities)
- [x] TanStack React Query for data fetching

### Phase 2: Screen Recreation (34 screens from web app)

- [x] **Tab screens**: Home, Events, Videos, Community, Profile
- [x] **Public screens**: About, Memberships, Shop, ArticleView, Journal, MarqueeEvents, Roadmap, Concierge, Marketplace, MediaLibrary, Checkout
- [x] **Staff screens**: Dashboard, CheckIn, TonightList, Checklist, DoorSales, Events, Members, Volunteers, VolunteerManagement, Sync, Vendors, Venues
- [x] **Admin screens**: Admin, Plans, Subscriptions
- [x] **Scanner**: EventScanner (QR code scanning with expo-camera)
- [x] **Calendar**: GoogleCalendar (add events to Google Calendar)

### Phase 3: Supabase Migration (Base44 removed)

- [x] `base44Client.ts` — drop-in Supabase replacement with identical API surface
  - TABLE_MAP: 25 entity-to-table mappings
  - FN_MAP: 8 edge function mappings
  - MongoDB-style filter translator ($ne, $gt, $lt, $in, etc.)
  - Sort parser (ascending/descending)
  - EntityAPI with list/filter/create/update/delete/get
- [x] `AuthContext.tsx` — Supabase Auth (email/password)
- [x] `config.ts` — Environment-based configuration with fallbacks
- [x] SQL migration: `001_initial_schema.sql` (26 tables, RLS, indexes)
- [x] Schema parity and audit validation scripts (events/members/checkin/role tables)

### Phase 4: Edge Functions (11 Deno functions)

- [x] `sync-wordpress` — WooCommerce customers → members (supports Basic Auth + consumer keys)
- [x] `sync-circle` — Circle.so members → members
- [x] `sync-eventbrite` — Eventbrite events/attendees → events + rsvps
- [x] `sync-humanitix` — Humanitix orders → rsvps
- [x] `scheduled-sync-circle` — Scheduled Circle.so sync
- [x] `send-email` — Transactional email via Resend
- [x] `send-bulk-volunteer-message` — Bulk email to event volunteers
- [x] `send-volunteer-reminders` — Automated volunteer shift reminders
- [x] `eventbrite-webhook` — Incoming Eventbrite event webhooks
- [x] `humanitix-webhook` — Incoming Humanitix order webhooks
- [x] `wordpress-webhook` — Incoming WordPress/WooCommerce webhooks

### Phase 5: Integrations & Tooling

- [x] Google Calendar integration (GoogleCalendarScreen, web-based add-to-calendar)
- [x] QR code scanner implementation (expo-camera CameraView)
- [x] Integration setup wizard (`scripts/setup-integrations.mjs`)
- [x] Environment variable configuration (.env + supabase secrets)
- [x] .gitignore for secrets

### Phase 6: Bug Fixes

- [x] Added missing `COLORS.secondary` to theme.ts
- [x] Fixed `clocked_in` → `checked_in` status check in StaffCheckInScreen
- [x] Fixed Circle.so API key env var name mismatch (CIRCLE_API_KEY vs CIRCLE_API_TOKEN)
- [x] Added WordPress Application Password support to sync-wordpress edge function

### Phase 7: Code Consolidation (Web App)

- [x] **Unified EventDetailsModal** — Merged duplicate admin/user modals into single component with role-based rendering (~200 lines saved)
- [x] **Custom hooks created**:
  - `useEventMutations()` — Extracted RSVP/check-in logic from modal
  - `useFormDialog()` — Standardized dialog state management pattern
  - `useTonightEvent()` — Shared tonight event query with fallback logic
  - `useCRUDMutations()` — Generic create/update/delete mutation wrapper
- [x] **Schema validation** — Added `validate_supabase_schema.sh` script and `npm run audit:supabase` command
- [x] **Redundancy eliminated** — ~1500+ lines of duplicate code removed across 15+ files

### Phase 8: Auth Gate + Event Night UX (Native Build Hardening)

- [x] **AuthContext race condition fixed** (`0b31004`) — `signInWithGoogle` no longer fights `onAuthStateChange`; listener is single source of truth, parallel `users` + `members` queries, `INITIAL_SESSION` dedup
- [x] **Members lookup column corrected** — `created_by` → `email`
- [x] **Theme shorthand aliases** (`0280930`) — `COLORS.card`, `COLORS.border`
- [x] **Strict auth gate** (`f4e9ccf`) — `App.tsx` renders ONLY `LoginScreen` when signed out; `MainTabs` swaps Dashboard between Admin/Staff based on `user.role`
- [x] **Standalone `LoginScreen`** — Google + email/password + magic link + sign-up + forgot password (299 lines)
- [x] **`EventDetailScreen` merged Member Management** — Inline `AttendeeRow` with animated flash, admin-gated drawer (Profile / Task / Role / Tier / Edit), `updateMemberRoleMutation` + `updateMemberTierMutation`, Toast + Vibration on every check-in mutation
- [x] **`EventScannerScreen` rewritten for Eventbrite** — Triple-format QR detection (in-app JSON → exact `check_in_code` → ILIKE fallback), live check-in count (10s refetch), animated success/error flash overlay, recent scans log, pause/back chips, multi-format barcode support (qr / pdf417 / code128 / code39 / ean13 / ean8 / upc), `route.params.event` override for per-event scanning
- [x] **"Scan Tickets" CTA on `EventDetailScreen`** — Primary attendee-section button passes the current event to scanner
- [x] **Redundancy cleanup** — Deleted `EventCheckInAdminScreen` (duplicated EventDetail attendee section); removed dead sign-in branch from `ProfileScreen` (now unreachable behind auth gate)
- [x] **Icon library extended** — Added `qr`, `play`, `pause`, `checkmark`, `checkmark-circle`
- [x] **Native build patches** — patch-package for expo-notifications, expo-camera, expo-image-picker, @expo/dom-webview Swift; `ENABLE_USER_SCRIPT_SANDBOXING = NO` committed

### Phase 9: Eventbrite Door Flow (Webhook-Free)

- [x] **Door QR cards on EventDetailScreen** (`82ca640`) — Two side-by-side QRs (Buy Ticket + Online 50% Off), tap-to-enlarge fullscreen modal, hidden when no `eventbrite_id`
- [x] **`eventbrite_online_discount_code` app setting** — Seeded `D216GUESTS50` in `supabase-seed.sql` (`b87c7d6`); editable from Supabase
- [x] **Per-attendee 50% QR button** — Gated to `tier === 'online'` Online-tier members
- [x] **Scanner 4th fallback — on-demand Eventbrite lookup** (`8a11569` mobile + `8560e3e` web) — When local rsvps lookups (JSON, exact, ILIKE) all miss, scanner invokes `sync-eventbrite { mode:'lookup_barcode', barcode }`. Function walks Eventbrite attendee API live (max 20 pages), upserts an `rsvps` row, returns `rsvp_id` so check-in proceeds. Eliminates need for Eventbrite webhook + Zapier.
- [x] **Auth gate fix** (`97f17e0`) — `lookup_barcode` mode allows admin + manager + volunteer roles (full sync remains admin-only)
- [x] **Deployed** (`ba3b11a`) — `sync-eventbrite` slug live on Supabase project `vvzbaiqhbdolarshknuo`

> **Deploy note**: Repo has TWO copies of each function — `functions/<name>.ts` (source) and `supabase/functions/<slug>/index.ts` (what the CLI deploys). Always sync both before running `supabase functions deploy <slug>`. Client invokes hyphenated slugs (`sync-eventbrite`), not camelCase (`syncEventbrite`).

---

## IN PROGRESS

### Supabase Project Setup

- [ ] Create Supabase project and get credentials
- [ ] Run SQL migration (`001_initial_schema.sql`)
- [ ] Deploy edge functions (`supabase functions deploy`)
- [ ] Set edge function secrets
- [ ] Run `node scripts/setup-integrations.mjs` for guided setup

---

## TODO — Next Steps

### Priority 1: Go-Live Essentials

- [ ] **Set up Supabase project** — Create project, run migration, deploy functions
- [ ] **Configure real credentials** — Run setup script with actual API keys
- [ ] **Test authentication flow** — Sign up, sign in, profile load
- [ ] **Test data sync** — Run each sync function and verify data
- [ ] **App Store prep** — app.json metadata, splash screen, adaptive icon

### Priority 2: User Experience

- [ ] **Push notifications** — Expo Notifications for event reminders, check-in confirmations
- [ ] **Offline support** — Cache critical data with AsyncStorage, queue mutations
- [ ] **Image handling** — Supabase Storage for event images, avatars, media
- [ ] **Deep linking** — expo-linking for event URLs, QR codes
- [ ] **Pull-to-refresh** — Add RefreshControl to all list screens (some already have it)
- [ ] **Loading skeletons** — Replace "Loading..." text with shimmer placeholders
- [ ] **Error boundaries** — Graceful error states with retry buttons

### Priority 2.5: Event Night UX (audit-derived)

- [ ] **Inline task assignment in EventDetail row** — Replace navigate-away with bottom-sheet picker
- [ ] **Long-press attendee row to undo check-in** — One-tap reversal with toast confirmation
- [ ] **Tonight Mode** — Dedicated full-screen route combining EventDetail attendees + scanner side-by-side, hides bottom tabs, large-touch targets
- [ ] **TS strict cleanup** — Resolve 8 implicit-any errors flagged in audit
- [ ] **Verify AdminScreen tab-bar safe-area** — Confirm bottom inset on devices without home indicator
- [ ] **Walk-up sales flow** — Quick "create RSVP + check in" combo for door cash sales without an Eventbrite ticket
- [ ] **Sound cue on scan** — Optional success/fail beep (toggle in settings) using expo-av
- [ ] **Scanner stats sheet** — Pull-up showing total scanned tonight, unique tickets, refusal count
- [ ] **Member quick-create from scanner** — If non-member ticket-holder scans, prompt to capture them as a member on the spot

### Priority 3: Staff Features

- [ ] **Staff notifications** — Real-time alerts for new check-ins, door sales
- [ ] **Event analytics dashboard** — Charts for attendance, check-in rates, revenue
- [ ] **Volunteer scheduling calendar** — Visual shift planning
- [ ] **Export data** — CSV export for guest lists, attendance records
- [ ] **Staff roles/permissions** — Fine-grained access control (door, manager, admin)

### Priority 4: Member Features

- [ ] **RSVP from app** — Let members RSVP to events directly
- [ ] **Guest pass management** — Digital guest pass sharing
- [ ] **Member directory** — Browse community members
- [ ] **In-app purchases** — Stripe integration for memberships/shop
- [ ] **Event photo gallery** — Browse/share event photos

### Priority 5: Advanced Integrations

- [ ] **Google Calendar OAuth** — Full two-way sync (requires OAuth consent)
- [ ] **Apple Calendar** — Native iOS calendar via expo-calendar
- [ ] **Stripe payments** — In-app membership upgrades, door sales
- [ ] **SMS notifications** — Twilio for text check-in codes
- [ ] **LLM Concierge** — AI-powered event recommendations (OpenAI/Anthropic)
- [ ] **Real-time chat** — Supabase Realtime for community chat
- [ ] **Analytics tracking** — Event tracking with Mixpanel/Amplitude

### Priority 6: Production & Distribution

- [ ] **App Store submission** — iOS App Store via EAS Build
- [ ] **Google Play submission** — Android via EAS Build
- [ ] **TestFlight beta** — Internal testing distribution
- [ ] **OTA updates** — EAS Update for instant code pushes
- [ ] **Error monitoring** — Sentry for crash reporting
- [ ] **Performance monitoring** — React Native performance tracking
- [ ] **CI/CD pipeline** — GitHub Actions for build → test → deploy

---

## Architecture

```
district-216-mobile/
├── App.tsx                     # Root: Navigation + Providers
├── src/
│   ├── api/base44Client.ts     # Supabase client (drop-in Base44 replacement)
│   ├── config.ts               # Environment configuration
│   ├── lib/
│   │   ├── AuthContext.tsx      # Supabase Auth provider
│   │   ├── theme.ts            # Design system constants
│   │   └── queryClient.ts      # TanStack React Query client
│   ├── screens/                # 35 screen components
│   └── components/ui/          # Reusable UI components
├── supabase/
│   ├── migrations/             # SQL schema
│   └── functions/              # 11 Deno edge functions
└── scripts/
    └── setup-integrations.mjs  # API key setup wizard
```

## Tech Stack

| Layer      | Technology                                  |
| ---------- | ------------------------------------------- |
| Framework  | React Native 0.83.2 + Expo SDK 55           |
| Language   | TypeScript 5.9                              |
| Navigation | React Navigation 7                          |
| State/Data | TanStack React Query 5                      |
| Backend    | Supabase (Postgres + Auth + Edge Functions) |
| Email      | Resend                                      |
| Camera     | expo-camera (QR scanning)                   |
| External   | WordPress, Circle.so, Eventbrite, Humanitix |

---

### Phase 8: Audit & Security Hardening (April 2026)

- [x] **Date math fix** — `useTonightEvent.ts` month-end boundary bug (`getDate()+1` string concat → proper `Date` arithmetic)
- [x] **Webhook security** — Eventbrite webhook: optional shared-secret token check + `api_url` host validation (prevents SSRF). Humanitix webhook: required HMAC-SHA256 over raw body (was optional); constant-time hex comparison; returns 401 on missing signature
- [x] **Payment fraud prevention** — `processPayment` edge function: shop branch now ignores client-supplied prices; server-side product lookup recomputes total
- [x] **ARB rollback** — `processPayment`: cancels Authorize.net ARB subscription if first immediate charge fails (prevents phantom subscriptions)
- [x] **Atomic guest passes** — SQL RPCs `increment_guests_used` / `decrement_guests_used` with `FOR UPDATE` row locking replace race-prone read-then-write pattern across all 4 check-in screens (web + mobile)
- [x] **Kiosk PIN hardening** — Removed hardcoded `'2160'` PIN and `?pin=` URL bypass; PIN now fetched from `app_settings.kiosk_pin`
- [x] **Membership constants centralised** — `src/lib/membership.ts` (mobile) and `src/lib/membership.js` (web) are single source of truth for `GUEST_LIMITS`, `TIER_LABELS`, `TIER_COLORS`, `getGuestLimit()`, `getRemainingGuests()`
- [x] **Cross-platform guest prompt** — Replaced iOS-only `Alert.prompt` in `StaffCheckInScreen` with a `Modal` + `TextInput` dialog that works on Android
- [x] **Auth hardening** — `.single()` → `.maybeSingle()` on users/members queries (eliminates PGRST116 errors); mobile logout clears React Query cache; removed triple-`loadProfile` race; Google sign-in no longer adds 500ms delay on first attempt
- [x] **Push token registration** — Token `registered` flag now resets on user change to prevent token being reused by the next user after logout
- [x] **Cache key fix** — `StaffMembers` role update mutation now invalidates correct `['all-members']` query key
- [x] **EventDetail field names** — Integration badges now read `eventbrite_id` / `humanitix_id` (matches DB schema)
- [x] **Events loading skeleton** — Removed stray `return` keyword accidentally rendered as visible text in loading state

---

_Last updated: Session 5 — Phase 8 complete_
