#!/bin/bash
cd /Users/Chapsworth/Documents/D216/district-216
echo "Checking Vercel auth..."
npx vercel whoami 2>&1
echo ""
echo "Deploying to production..."
npx vercel deploy --prod 2>&1
echo ""
echo "Done! Press any key to close."
read -n 1
