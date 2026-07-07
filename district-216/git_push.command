#!/bin/bash
cd /Users/Chapsworth/Documents/D216/district-216
rm -f .git/index.lock
git commit -m "feat: check-in KPI widget on Staff + Admin dashboards, group-by-person on SignIns"
git push
echo ""
echo "Done! Press any key to close."
read -n 1
