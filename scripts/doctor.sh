#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
for bin in node git gh codex xcodebuild; do
 if command -v "$bin" >/dev/null; then
   if [ "$bin" = xcodebuild ]; then xcodebuild -version; else "$bin" --version | head -1; fi
 else echo "Falta $bin. Instala la herramienta oficial."; fi
done
if ! gh auth status --hostname github.com >/dev/null 2>&1; then echo 'GitHub requiere gh auth login'; else echo 'GitHub OK'; fi
codex login status || echo 'Ejecuta codex login'
if [ ! -d node_modules ] && [ -d "$HOME/Library/Application Support/DevPilot/runtime" ]; then cd "$HOME/Library/Application Support/DevPilot/runtime";fi
if [ -d node_modules ]; then
 node --input-type=module -e 'import {claudeStatus,cli} from "./services/providers.ts"; const a=await claudeStatus();console.log(a.authenticated?"Claude autenticado":"Claude sin login. Usa "+cli+" auth login")'
else echo 'Ejecuta npm ci --ignore-scripts'; fi
if [ -d "${DP_ROOT:-$HOME/Projects}" ]; then echo 'Directorio de proyectos disponible';else echo 'Revisa DP_ROOT';fi
curl --max-time 4 -fsS "${DP_URL:-http://127.0.0.1:8741}/health" || echo 'Comprueba el coordinador, PAUSE y la red privada'
echo
