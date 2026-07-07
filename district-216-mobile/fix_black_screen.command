#!/bin/bash
# Fix black screen — clears Metro + Expo cache then restarts dev server
cd "$(dirname "$0")"

echo "🧹 Removing accidental dist folder..."
rm -rf dist 2>/dev/null

echo "🧹 Clearing Metro & Expo cache..."
rm -rf /tmp/metro-* 2>/dev/null
rm -rf /tmp/haste-* 2>/dev/null
rm -rf "$HOME/Library/Caches/com.facebook.ReactNativeBuild" 2>/dev/null
rm -rf .expo 2>/dev/null
rm -rf node_modules/.cache 2>/dev/null

echo ""
echo "✅ Cache cleared! Starting Expo with clean cache..."
echo "   (This window will become the Metro dev server)"
echo ""
npx expo start --clear
