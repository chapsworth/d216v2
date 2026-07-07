#!/bin/bash
cd /Users/Chapsworth/Documents/D216/district-216
git commit --allow-empty -m "chore: retrigger Vercel deploy"
git push
echo ""
echo "Done! Press any key to close."
read -n 1
