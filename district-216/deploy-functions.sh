#!/bin/bash
set -e

# ============================================================
# District 216 — Deploy All Edge Functions to Base44/Supabase
# ============================================================
# 
# Prerequisites:
#   1. supabase CLI installed (brew install supabase/tap/supabase)
#   2. Run: supabase login
#   3. Run: supabase link --project-ref vvzbaiqhbdolarshknuo
#
# Usage:
#   chmod +x deploy-functions.sh
#   ./deploy-functions.sh
# ============================================================

PROJECT_REF="vvzbaiqhbdolarshknuo"
FUNCTIONS_DIR="./functions"

# All 15 edge functions
FUNCTIONS=(
  "processPayment"
  "authNetWebhook"
  "sendEmail"
  "sendEventReminders"
  "sendVolunteerReminders"
  "sendBulkVolunteerMessage"
  "syncWordPress"
  "wordpressWebhook"
  "syncCircleSo"
  "scheduledSyncCircle"
  "fetchEventbriteEvents"
  "syncEventbrite"
  "eventbriteWebhook"
  "syncHumanitix"
  "humanitixWebhook"
  "scheduledSyncTickets"
)

echo ""
echo "=== District 216 Edge Function Deployment ==="
echo "Project: $PROJECT_REF"
echo "Functions: ${#FUNCTIONS[@]}"
echo ""

# Check supabase CLI
if ! command -v supabase &> /dev/null; then
  echo "ERROR: supabase CLI not found. Install with: brew install supabase/tap/supabase"
  exit 1
fi

# Check if linked
if ! supabase functions list --project-ref "$PROJECT_REF" &> /dev/null; then
  echo "ERROR: Cannot access project. Run these first:"
  echo "  supabase login"
  echo "  supabase link --project-ref $PROJECT_REF"
  exit 1
fi

DEPLOYED=0
FAILED=0

for FUNC in "${FUNCTIONS[@]}"; do
  FILE="$FUNCTIONS_DIR/${FUNC}.ts"
  
  if [ ! -f "$FILE" ]; then
    echo "  SKIP  $FUNC — file not found: $FILE"
    ((FAILED++))
    continue
  fi

  echo -n "  Deploying $FUNC... "
  
  if supabase functions deploy "$FUNC" \
    --project-ref "$PROJECT_REF" \
    --no-verify-jwt \
    2>/dev/null; then
    echo "OK"
    ((DEPLOYED++))
  else
    echo "FAILED"
    ((FAILED++))
  fi
done

echo ""
echo "=== Deployment Complete ==="
echo "  Deployed: $DEPLOYED / ${#FUNCTIONS[@]}"
if [ $FAILED -gt 0 ]; then
  echo "  Failed:   $FAILED"
fi
echo ""
echo "Next: Run ./setup-env.sh to configure environment variables"
echo ""
