#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --rebase --autostash
npm install --silent --no-audit --no-fund
npm run build --silent
git add -A
if git diff --cached --quiet; then
  echo "nothing to commit"
  exit 0
fi
git commit -m "${1:-garden update}"
git push
