#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [ ! -d node_modules ]; then cd "$HOME/Library/Application Support/DevPilot/runtime"; fi
exec node services/admin.ts pair "$@"
