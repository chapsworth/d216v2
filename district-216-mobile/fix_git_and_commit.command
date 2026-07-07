#!/bin/bash
# Fix stale git locks and commit all pending changes
cd "$(dirname "$0")"

echo "Removing stale git lock files..."
rm -f .git/index.lock .git/HEAD.lock

echo "Staging changes..."
git add App.tsx \
  src/screens/StaffDashboardScreen.tsx \
  src/screens/StaffPeopleScreen.tsx \
  src/components/ui/Icon.tsx

echo "Committing..."
git commit -m "feat(native): unified dashboard — admin sections inline by role, tasks + SMS migration done"

echo ""
echo "Done! Changes committed. You can close this window."
