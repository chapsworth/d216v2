# D216 Staff App — Updated Notes (April 5, 2026)

---

## SUPABASE BACKEND

- Auth: GitHub (chapsworth@gmail.com)
- Project ID: `vvzbaiqhbdolarshknuo`
- URL: `https://vvzbaiqhbdolarshknuo.supabase.co`

---

## API CREDENTIALS STATUS (Verified April 5, 2026)

### ✅ EVENTBRITE — WORKING

- API Key: `5K4Y2LWZPFNAKNAVUX5C` (Private Token)
- Organization ID: **`909066741563`** ⚠️ WAS WRONG — old notes had `45351200643` (404)
- Public Token: `FKZD5M3KJLM2MSGKUHFA`
- Client Secret: `GEDMQ3XHIGJYF7RNTU3LWTPJP6VV7QR2JA32N3UPYSEZ5L47L6`
- API Key (secondary): `WENUZUFOZ4C27LRYVN`
- **50 live events** found on Eventbrite
- Webhook (order.placed): `https://staff.district216.com/api/functions/eventbriteWebhook`
- Zapier webhook (existing): `https://hooks.zapier.com/hooks/standard/14869861/52991f224ac94ccb9394fed6202fde8b/`

### ✅ HUMANITIX — WORKING

- API Key: `8d67cf57e1b6b0f4ad9ffdf0faf641843575a9739f9974e4544a60447ba4a42647eb58348ca9beed34dae73fbd686cdb38a974378242821be4419e4a467ac7635924c74f3db910637ed4298d14d15ba0cc2ef2e99e26237ed9f0a2225444488d8aaad2de869fefa38179504f9ed9b3`
- **7 marquee events** found (Addiction, Death, Psychedelic Playhouse, etc.)
- Webhook: `https://staff.district216.com/api/functions/humanitixWebhook`

### ❌ WORDPRESS / WOOCOMMERCE — KEYS REJECTED (401)

- WordPress URL: `https://app.district216.com`
- WP Login: chapsworth@gmail.com / Goodland86!
- Consumer Key: `ck_bbe3b1c09971e05d60f4ce6e5a4faad702ee1655` — **RETURNS 401**
- Consumer Secret: `cs_2d2cf210e9ca7cc0a1ffc1250447b852d9db8019` — **RETURNS 401**
- WP Webhook Secret: `D216WebhookSecret2026!xK9mP`
- Online Membership 100% Discount Code: `D216Online100!` (https://app.district216.com/product/online-members/)

### ❌ CIRCLE.SO — TOKEN UNAUTHORIZED

- Token: `UuV18rYoTN7e5QxgXy2tB7FD5ctw2iKT` — **UNAUTHORIZED on v1 and v2**
- Type: Admin v2
- Creator: @Jacob Tell (March 12, 2026)
- Community ID: `435985`
- Community URL: `community.district216.com` → `district216.circle.so`

### ✅ AUTHORIZE.NET — CREDENTIALS PRESENT (Production Mode)

- API Login ID: `79sKCf33Ea`
- Transaction Key: `54t9KRzPc68N9VhR`
- Signature Key: `F910FA349B5F26FD61131BA0FD4A2BF7D094922768CC9F6284F482C1ED22F8B93AC93C92074133BC183114EE6199290CAECAEBFB68CF9E0345F848081AD7BA12`
- Web Login: district216 / Psychedelics!420#
- Frontend Client Key: `5pdAHJSaH3346pgjY9vc2dnt4qsFWCQzxsq33ZETP6qMb98GU2m96a95UkLh9rpx`
- Sandbox: `false` (PRODUCTION)

### ❌ RESEND (Email) — NOT SET UP

- No API key configured
- **No emails are being sent** (confirmations, reminders, check-in codes)

---

## SUPABASE EDGE FUNCTION SECRETS

All of these must be set in **Supabase Dashboard → Edge Functions → Secrets**:

| Secret                       | Value                                      | Status                        |
| ---------------------------- | ------------------------------------------ | ----------------------------- |
| `SUPABASE_URL`               | `https://vvzbaiqhbdolarshknuo.supabase.co` | ✅ Auto-set                   |
| `SUPABASE_SERVICE_ROLE_KEY`  | (from Supabase dashboard)                  | ✅ Auto-set                   |
| `EVENTBRITE_API_KEY`         | `5K4Y2LWZPFNAKNAVUX5C`                     | ✅ Working                    |
| `EVENTBRITE_ORGANIZATION_ID` | **`909066741563`**                         | ⚠️ UPDATE (was wrong)         |
| `HUMANITIX_API_KEY`          | `8d67cf57...9b3` (full key above)          | ✅ Working                    |
| `HUMANITIX_WEBHOOK_SECRET`   | (set when configuring webhook)             | ⬜ Not configured             |
| `WORDPRESS_API_URL`          | `https://app.district216.com`              | ✅ Set                        |
| `WORDPRESS_CONSUMER_KEY`     | Need new key                               | ❌ Current key returns 401    |
| `WORDPRESS_CONSUMER_SECRET`  | Need new key                               | ❌ Current key returns 401    |
| `WORDPRESS_WEBHOOK_SECRET`   | `D216WebhookSecret2026!xK9mP`              | ✅ Set                        |
| `CIRCLE_API_KEY`             | Need new token                             | ❌ Current token unauthorized |
| `CIRCLE_COMMUNITY_ID`        | `435985`                                   | ✅ Set                        |
| `AUTHNET_API_LOGIN_ID`       | `79sKCf33Ea`                               | ✅ Set                        |
| `AUTHNET_TRANSACTION_KEY`    | `54t9KRzPc68N9VhR`                         | ✅ Set                        |
| `AUTHNET_SIGNATURE_KEY`      | `F910FA3...BA12` (full key above)          | ✅ Set                        |
| `AUTHNET_SANDBOX`            | (omit for production)                      | ✅ Correct                    |
| `CRON_SECRET`                | `D216WebhookSecret2026!xK7bS`              | ✅ Set                        |
| `APP_URL`                    | `https://staff.district216.com`            | ⬜ Set after DNS fix          |
| `RESEND_API_KEY`             | (need to create)                           | ❌ Empty — no emails          |

---

## DNS STATUS

| Record                      | Target                 | Status                                  |
| --------------------------- | ---------------------- | --------------------------------------- |
| `district216.com`           | Squarespace IPs        | ✅ Working                              |
| `www.district216.com`       | ext-sq.squarespace.com | ✅ Working                              |
| `community.district216.com` | district216.circle.so  | ✅ Working                              |
| `app.district216.com`       | 50.6.2.171 (WordPress) | ✅ Working                              |
| `staff.district216.com`     | Vercel                 | ✅ Working (CNAME → vercel-dns-017.com) |

### DNS Fix (in Squarespace DNS):

1. Delete the record with HOST `staff.district216.com` (has double domain)
2. Add new CNAME: HOST = `staff`, Data = `d31a925f96a54180.vercel-dns-017.com`
3. Delete the duplicate `app.district216.com` A record (34.127.41.230)
4. Delete duplicate `k3._domainkey.district216.com` and `k2._domainkey.district216.com` entries

---

## WHAT'S SYNCING NOW

| Platform   | Members       | Events/Data                                   | Status                          |
| ---------- | ------------- | --------------------------------------------- | ------------------------------- |
| Eventbrite | via RSVPs     | 50 events, attendees, discount codes, revenue | ✅ Ready (fix org ID)           |
| Humanitix  | via RSVPs     | 7 marquee events, orders, revenue             | ✅ Ready                        |
| WordPress  | Members table | Orders, products, coupons                     | ❌ Blocked (new WC keys needed) |
| Circle.so  | Members table | Spaces, posts                                 | ❌ Blocked (new token needed)   |

Auto-sync triggers on every admin/manager login (Eventbrite, Humanitix, WordPress, Circle.so).

---

## TODO LIST — ACTION REQUIRED

### 🔴 Critical (Blocking data sync)

- [x] **Fix Eventbrite Org ID** — Updated Supabase secret `EVENTBRITE_ORGANIZATION_ID` to `909066741563`
- [ ] **Generate new WooCommerce API keys** — Go to `app.district216.com/wp-admin → WooCommerce → Settings → Advanced → REST API → Add Key` with **Read** permissions. Update `WORDPRESS_CONSUMER_KEY` and `WORDPRESS_CONSUMER_SECRET` in Supabase secrets
- [ ] **Generate new Circle.so API token** — Go to Circle.so admin → API settings → Generate new Admin token. Update `CIRCLE_API_KEY` in Supabase secrets

### 🟡 Important (Features not working without these)

- [ ] **Set up Resend for email** — Sign up at resend.com, verify `district216.com` domain, get API key, set `RESEND_API_KEY` in Supabase secrets. Until this is done: no confirmation emails, no check-in PINs, no event reminders
- [x] **Fix staff.district216.com DNS** — Resolved. CNAME points to Vercel, HTTPS returns 200.
- [ ] **Configure Eventbrite webhook** — On Eventbrite: set webhook for `order.placed` → `https://staff.district216.com/api/functions/eventbriteWebhook`
- [ ] **Configure Humanitix webhook** — On Humanitix: set webhook for order events → `https://staff.district216.com/api/functions/humanitixWebhook`

### 🟢 Nice to Have (Phase 8 Roadmap)

- [ ] Advanced Analytics & Reporting Dashboard
- [ ] Push Notifications (Mobile)
- [ ] Member Referral Program
- [ ] Event Waitlist Management
- [ ] Automated Marketing Campaigns
- [ ] Advanced Member Perks System
- [ ] Virtual Event Hosting

---

## APP ARCHITECTURE

- **Web (Staff App)**: `district-216/` — Vite + React + Tailwind, deployed to Vercel
- **Mobile**: `district-216-mobile/` — Expo SDK 55 / React Native 0.83
- **Backend**: Supabase (PostgreSQL, Edge Functions, Auth, Realtime)
- **Payments**: Authorize.net (Accept.js frontend, ARB subscriptions)
- **Ticketing**: Eventbrite (weekly events) + Humanitix (marquee events)
- **Members/Shop**: WordPress/WooCommerce at app.district216.com
- **Community**: Circle.so at community.district216.com

### Database Tables (37 total)

Core: users, events, members, rsvps, event_check_ins, subscriptions, subscription_plans, orders, notifications, chat_messages, articles, videos, vendors, venues, volunteers, volunteer_assignments, volunteer_roles, volunteer_shifts, comps, guest_entries, addresses, cart_items, payment_methods, products, media_files, gallery_photos, profile_updates, app_settings, event_checklist_tasks, vendor_check_ins

Integration (NEW): discount_codes, ticket_revenue, wp_orders, wp_products, wp_coupons, circle_spaces, circle_posts
