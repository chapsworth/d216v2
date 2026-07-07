#!/bin/bash
set -e

# ============================================================
# District 216 — Set Edge Function Environment Variables
# ============================================================
#
# This script sets all required env vars for the edge functions.
# It will prompt you for any values not already set.
#
# Prerequisites:
#   1. supabase CLI installed + logged in
#   2. Project linked: supabase link --project-ref vvzbaiqhbdolarshknuo
#
# Usage:
#   chmod +x setup-env.sh
#   ./setup-env.sh
# ============================================================

PROJECT_REF="vvzbaiqhbdolarshknuo"

echo ""
echo "=== District 216 Environment Setup ==="
echo "Project: $PROJECT_REF"
echo ""
echo "This will set all required environment variables for your edge functions."
echo "Press Enter to accept existing values (shown in brackets)."
echo ""

# Helper: prompt for a value
prompt_var() {
  local VAR_NAME="$1"
  local DESCRIPTION="$2"
  local DEFAULT="$3"
  local IS_SECRET="$4"

  if [ "$IS_SECRET" = "true" ]; then
    echo -n "  $VAR_NAME ($DESCRIPTION): "
    read -s VALUE
    echo ""
  else
    if [ -n "$DEFAULT" ]; then
      echo -n "  $VAR_NAME ($DESCRIPTION) [$DEFAULT]: "
      read VALUE
      VALUE="${VALUE:-$DEFAULT}"
    else
      echo -n "  $VAR_NAME ($DESCRIPTION): "
      read VALUE
    fi
  fi

  if [ -z "$VALUE" ]; then
    echo "    Skipped (no value provided)"
    return
  fi

  ENV_VARS+=("$VAR_NAME=$VALUE")
  echo "    Set."
}

ENV_VARS=()

echo "--- Authorize.net (Payment Processing) ---"
echo "  Log in at https://account.authorize.net (district216)"
echo ""
prompt_var "AUTHNET_API_LOGIN_ID" "API Login ID from merchant dashboard" "" "true"
prompt_var "AUTHNET_TRANSACTION_KEY" "Transaction Key from dashboard" "" "true"
prompt_var "AUTHNET_SIGNATURE_KEY" "Signature Key for webhooks" "" "true"
prompt_var "AUTHNET_SANDBOX" "true for testing, false for production" "false"
echo ""

echo "--- WordPress / WooCommerce ---"
prompt_var "WORDPRESS_API_URL" "WordPress site URL" "https://app.district216.com"
prompt_var "WORDPRESS_CONSUMER_KEY" "WooCommerce Consumer Key" "" "true"
prompt_var "WORDPRESS_CONSUMER_SECRET" "WooCommerce Consumer Secret" "" "true"
prompt_var "WORDPRESS_WEBHOOK_SECRET" "Webhook signature secret (create any random string)" "" "true"
echo ""

echo "--- Circle.so ---"
prompt_var "CIRCLE_API_KEY" "Circle.so Admin API Token" "" "true"
prompt_var "CIRCLE_COMMUNITY_ID" "Circle.so Community ID" "435985"
echo ""

echo "--- Eventbrite ---"
prompt_var "EVENTBRITE_API_KEY" "Eventbrite Private Token" "" "true"
prompt_var "EVENTBRITE_ORGANIZATION_ID" "Eventbrite Organization ID" "909066741563"
echo ""

echo "--- Humanitix ---"
prompt_var "HUMANITIX_API_KEY" "Humanitix API Key" "" "true"
prompt_var "HUMANITIX_WEBHOOK_SECRET" "Humanitix Webhook Secret (optional)" "" "true"
echo ""

echo "--- App / Cron ---"
prompt_var "APP_URL" "Public app URL" "https://staff.district216.com"
prompt_var "CRON_SECRET" "Secret for cron job auth (any random string)" "" "true"
echo ""

if [ ${#ENV_VARS[@]} -eq 0 ]; then
  echo "No variables to set. Exiting."
  exit 0
fi

echo "=== Setting ${#ENV_VARS[@]} environment variables ==="
echo ""

# Build the env file content
ENV_CONTENT=""
for PAIR in "${ENV_VARS[@]}"; do
  ENV_CONTENT+="$PAIR"$'\n'
done

# Write to temp file and set via supabase CLI
TMPFILE=$(mktemp)
echo "$ENV_CONTENT" > "$TMPFILE"

if supabase secrets set --project-ref "$PROJECT_REF" --env-file "$TMPFILE" 2>&1; then
  echo ""
  echo "All environment variables set successfully."
else
  echo ""
  echo "ERROR: Failed to set secrets. Make sure you're logged in:"
  echo "  supabase login"
  echo "  supabase link --project-ref $PROJECT_REF"
fi

# Clean up temp file
rm -f "$TMPFILE"

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Remaining manual steps:"
echo "  1. Set frontend vars in your deployment platform:"
echo "     VITE_AUTHNET_CLIENT_KEY     (from Authorize.net > Manage Public Client Key)"
echo "     VITE_AUTHNET_API_LOGIN_ID   (same as AUTHNET_API_LOGIN_ID)"
echo "     VITE_AUTHNET_SANDBOX=false"
echo ""
echo "  2. Configure webhooks at each provider:"
echo "     Eventbrite:    https://staff.district216.com/api/functions/eventbriteWebhook"
echo "     Humanitix:     https://staff.district216.com/api/functions/humanitixWebhook"
echo "     WordPress:     https://staff.district216.com/api/functions/wordpressWebhook"
echo "     Authorize.net: https://staff.district216.com/api/functions/authNetWebhook"
echo ""
