#!/bin/bash
# Check an existing private endpoint. Never replace another Serve route.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -t 1 ]; then echo "Abre este comando en una terminal privada para mostrar el código." >&2; exit 1;fi
if ! curl -fsS --max-time 4 http://127.0.0.1:8741/health |grep -q '"v":1';then
 echo "El hub local no responde. Ejecuta scripts/doctor.sh.";exit 1
fi
if command -v tailscale >/dev/null;then
 ts=$(command -v tailscale)
elif [ -x /Applications/Tailscale.app/Contents/MacOS/Tailscale ];then
 ts=/Applications/Tailscale.app/Contents/MacOS/Tailscale
else
 echo 'Instala Tailscale en el Mac y el iPhone desde https://tailscale.com/download e inicia sesión en la misma red.'
 exit 1
fi
url=$("$ts" status --json | node --input-type=module -e '
import {readFileSync} from "node:fs"
const s=JSON.parse(readFileSync(0,"utf8"))
if(s.BackendState!=="Running"||!s.Self?.DNSName)throw Error("Inicia sesión en Tailscale")
const name=s.Self.DNSName.replace(/\.$/,"")
if(!/^[a-z0-9.-]+\.ts\.net$/i.test(name))throw Error("Revisa MagicDNS y HTTPS")
console.log("https://"+name)')
"$ts" serve status --json | node --input-type=module -e '
import {readFileSync} from "node:fs"
const config=JSON.parse(readFileSync(0,"utf8"))
const domain=new URL(process.argv[1]).hostname+":443"
const route=config?.Web?.[domain]?.Handlers?.["/"]?.Proxy
if(config?.AllowFunnel?.[domain])throw Error("Acceso público detectado. Desactiva Funnel.")
if(!["http://127.0.0.1:8741","http://127.0.0.1:8741/"].includes(route)){
 console.error("Comprueba tailscale serve status. Si la ruta raíz de HTTPS está libre, configura tailscale serve --bg http://127.0.0.1:8741 y repite.")
 process.exit(1)
}' "$url"
printf 'En el iPhone comprueba que la dirección sea %s\n' "$url"
exec scripts/pair.sh "$url"
