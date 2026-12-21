#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SIMULATOR_ID:?Use an unpaired iPhone simulator}"
umask 077
state=$(mktemp -d)
mkdir -p "$state/root/Fixture"
git init -q -b main "$state/root/Fixture"
key=$(node -p "require('crypto').randomBytes(32).toString('hex')")
port=$(node -p "require('crypto').randomInt(19000,39000)")
export DP_STATE="$state"
DP_PORT="$port" DP_MAC="$key" node services/hub.ts &
hub=$!
DP_URL="http://127.0.0.1:$port" DP_ROOT="$state/root" DP_KEY="$key" node services/agent.ts &
agent=$!
cleanup_pilot_test(){ kill "$agent" "$hub" 2>/dev/null || true; }
trap cleanup_pilot_test EXIT
export TEST_RUNNER_PILOT_TEST_PORT="$port"
TEST_RUNNER_PILOT_TEST_CODE=$(node --input-type=module -e 'import {openDB} from "./services/store.ts";import {hash} from "./services/contracts.ts";const db=openDB(),code=crypto.randomUUID().replaceAll("-","");db.prepare("INSERT INTO pairs VALUES(?,?)").run(hash(code),Date.now()+300000);console.log(code)')
export TEST_RUNNER_PILOT_TEST_CODE
xcodebuild -project apps/ios/DevPilot.xcodeproj -scheme DevPilot -destination "id=$SIMULATOR_ID" -derivedDataPath "${DERIVED_DATA:-$state/build}" -parallel-testing-enabled NO -only-testing:DevPilotUITests/LocalPairing test
node --input-type=module -e 'import {openDB} from "./services/store.ts";import assert from "node:assert/strict";const t=openDB().prepare("SELECT status,host,json_extract(spec,\x27$.op\x27) op FROM tasks").get();assert(t.status==="completed"&&t.host==="mac"&&t.op==="status");console.log("Verified Git via simulator")'
