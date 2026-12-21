#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[ "$(uname)" = Darwin ] && [ "$(id -u)" != 0 ] || exit 1
node -e 'if(parseInt(process.versions.node)<26)throw Error("Install Node 26")'
git --version
base="$HOME/Library/Application Support/DevPilot"
mkdir -p "$base" "$HOME/Library/LaunchAgents" "$HOME/.devpilot"
mkdir -p "$base/runtime"
cp -R services package*.json "$base/runtime/"
npm ci --prefix "$base/runtime" --ignore-scripts --omit=dev
if [ ! -f "$base/config" ]; then
 printf 'DP_ROOT=%s\nDP_URL=%s\nDP_CLAUDE=disabled\n' "${DP_ROOT:-$HOME/Projects}" "${DP_URL:-http://127.0.0.1:8741}" >"$base/config"
fi
if ! security find-generic-password -s org.devpilot.mac -a "$USER" >/dev/null 2>&1; then
 if grep -q '^DP_URL=http://127.0.0.1:8741$' "$base/config"; then
   key=$(node -p "require('crypto').randomBytes(32).toString('base64url')")
 else
   read -rs -p 'Clave DP_MAC del coordinador privado: ' key
 fi
 [ "${#key}" -ge 40 ]
 security add-generic-password -a "$USER" -s org.devpilot.mac -w "$key"
 unset key
fi
cat > "$base/run" <<'RUN'
#!/bin/bash
set -eu
umask 077
cd "$HOME/Library/Application Support/DevPilot/runtime"
key=$(security find-generic-password -s org.devpilot.mac -a "$USER" -w)
if [ "$1" = hub ]; then export DP_MAC="$key";else export DP_KEY="$key"; fi
exec node --env-file=../config "services/$1.ts"
RUN
# launchd loads paths as plist strings. Never place the pairing key in the plist.
for role in hub agent; do
 label="org.devpilot.$role"
 file="$HOME/Library/LaunchAgents/$label.plist"
 launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
 if [ "$role" = hub ] && ! grep -q '^DP_URL=http://127.0.0.1:8741$' "$base/config";then continue;fi
 python3 - "$file" "$label" "$base" "$role" "$PATH" <<'PY'
import plistlib,sys,os
file,label,base,role,path=sys.argv[1:]
with open(file,"wb") as target:
 plistlib.dump(dict(Label=label,ProgramArguments=["/bin/bash",base+"/run",role],RunAtLoad=True,KeepAlive=True,ThrottleInterval=20,EnvironmentVariables=dict(PATH=path,USER=os.environ["USER"]),StandardErrorPath=base+"/"+role+".log"),target)
PY
 launchctl bootstrap "gui/$(id -u)" "$file"
done
sleep 3
scripts/doctor.sh
