#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p .build
if [ "${1:-}" != upload ]; then
 : "${TEAM_ID:?Define TEAM_ID}"
 n=$(date +%y%m%d%H%M)
 archive="$PWD/.build/DevPilot-$n.xcarchive"
 sim=$(xcrun simctl list devices available -j | python3 -c 'import json,sys; print(next(d["udid"] for a in json.load(sys.stdin)["devices"].values() for d in a if "iPhone" in d["name"]))')
 args=(-project apps/ios/DevPilot.xcodeproj -scheme DevPilot)
 xcodebuild "${args[@]}" -destination "id=$sim" -parallel-testing-enabled NO test
 xcodebuild "${args[@]}" -destination generic/platform=iOS -configuration Release -archivePath "$archive" -allowProvisioningUpdates DEVELOPMENT_TEAM="$TEAM_ID" PILOT_ID="${PILOT_ID:-org.devpilot.personal}" CURRENT_PROJECT_VERSION="$n" archive
 xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist infrastructure/ExportOptions.plist -allowProvisioningUpdates -exportPath ".build/export-$n"
 echo "Para subir: scripts/testflight.sh upload '$archive'"
else
 archive="${2:?Indica el archive firmado}"
 plutil -replace destination -string upload -o .build/Upload.plist infrastructure/ExportOptions.plist
 xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist .build/Upload.plist -allowProvisioningUpdates -exportPath .build/upload
 printf 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//DevPilot//Build//ES\r\nBEGIN:VEVENT\r\nUID:%s\r\nDTSTAMP:%s\r\nDTSTART;VALUE=DATE:%s\r\nSUMMARY:Renovar DevPilot en TestFlight\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n' "$(uuidgen)" "$(date -u +%Y%m%dT%H%M%SZ)" "$(date -v+80d +%Y%m%d)" >.build/Renovar.ics
 echo 'Subida terminada. Importa .build/Renovar.ics en Calendario.'
fi
