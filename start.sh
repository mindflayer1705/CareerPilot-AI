#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

if [ ! -x .venv/bin/python ]; then
  python3 -m venv .venv
fi
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci --no-audit --no-fund
npm --prefix frontend run build
printf '\nOpen http://127.0.0.1:8765 in your browser.\n'
exec .venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
