#!/bin/bash
# Deploy District 216 Supabase Edge Functions
# Usage: ./deploy-functions.sh
#
# Prerequisites:
#   1. Install Supabase CLI: brew install supabase/tap/supabase
#   2. Login: supabase login
#   3. Link project: supabase link --project-ref vvzbaiqhbdolarshknuo
#
# Set required secrets (run once):
#   supabase secrets set \
#     WORDPRESS_API_URL=https://app.district216.com \
#     WORDPRESS_CONSUMER_KEY=ck_xxx \
#     WORDPRESS_CONSUMER_SECRET=cs_xxx \
#     CIRCLE_API_KEY=xxx \
#     CIRCLE_COMMUNITY_ID=xxx \
#     RESEND_API_KEY=re_xxx
#
# Or if using WordPress Application Passwords instead of consumer keys:
#   supabase secrets set \
#     WORDPRESS_API_URL=https://app.district216.com \
#     WORDPRESS_USERNAME=admin \
#     WORDPRESS_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx

set -euo pipefail
cd "$(dirname "$0")"

echo "=== Deploying District 216 Edge Functions ==="
echo ""

# All functions to deploy
FUNCTIONS=(
  sync-wordpress
  sync-circle
  sync-eventbrite
  sync-humanitix
  scheduled-sync-circle
  send-bulk-volunteer-message
  send-email
  send-volunteer-reminders
  eventbrite-webhook
  humanitix-webhook
  wordpress-webhook
  concierge-chat
  admin-setup
  send-push-notification
)

DEPLOYED=0
FAILED=0

for fn in "${FUNCTIONS[@]}"; do
  if [ -d "supabase/functions/$fn" ]; then
    echo "Deploying $fn..."
    if supabase functions deploy "$fn" --no-verify-jwt 2>&1; then
      echo "  ✓ $fn deployed"
      DEPLOYED=$((DEPLOYED + 1))
    else
      echo "  ✗ $fn FAILED"
      FAILED=$((FAILED + 1))
    fi
    echo ""
  else
    echo "  ⚠ $fn directory not found, skipping"
  fi
done

echo "=== Done: $DEPLOYED deployed, $FAILED failed ==="
echo ""
echo "To verify, run: supabase functions list"
echo "To check secrets: supabase secrets list"
