#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
git pull --ff-only
exec scripts/install-mac-agent.sh
