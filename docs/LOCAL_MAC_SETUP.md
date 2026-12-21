# Instalación y operación del Mac

El instalador coloca una copia de services y las dependencias de producción en ~/Library/Application Support/DevPilot/runtime y crea dos LaunchAgents de usuario. La configuración privada se conserva en el archivo config del directorio superior. No añadas secretos a la copia de trabajo. El secreto org.devpilot.mac se genera y se guarda en el llavero del usuario. La sesión debe estar iniciada y el llavero accesible.

Para elegir una raíz nueva usa `DP_ROOT="$HOME/Carpeta" scripts/install-mac-agent.sh` en la primera instalación. Revisa los permisos de privacidad de macOS. El inventario omite enlaces, nombres incompatibles y carpetas con metadatos Git externos. Usa proyectos de confianza. Si se mueve el CLI, reinstala para actualizar el PATH del servicio. Usa `scripts/doctor.sh` para comprobar los ejecutables y la autenticación. Un primer aviso de conexión puede deberse al arranque. Reintenta tras unos segundos.

## Diagnóstico

- `launchctl list | grep org.devpilot` debe mostrar los procesos. Los diagnósticos de stderr están en agent.log y hub.log. No publiques estos archivos.
- `curl -fsS http://127.0.0.1:8741/health` comprueba el coordinador local. Si responde pero faltan proyectos, revisa DP_ROOT, permisos y espera al primer inventario. La renovación automática tarda hasta cinco minutos.
- Si falta GitHub, inicia sesión con gh y comprueba acceso al repositorio. Revisa la clave de firma o la identidad de commits si falla Git. Una rama divergente requiere intervención.
- `scripts/update-mac-agent.sh` aplica un avance rápido y reinstala. Ejecuta solo con cola vacía y tras revisar el código nuevo. `scripts/uninstall-mac-agent.sh` descarga las unidades y aparta sus plists. Conserva configuración, binarios, llavero y base. Elimina esos elementos manualmente solo tras verificar el backup y revocar el acceso.
- Para cambiar de Mac, detén los servicios, realiza una copia consistente de la base, migra Git y WIP por separado y vuelve a autenticar cada proveedor y dispositivo. No copies credenciales del proveedor.

Apple documenta [acceso durante el reposo](https://support.apple.com/guide/mac-help/share-your-mac-resources-when-its-in-sleep-mh27905/mac). Depende del equipo y de la red. No se implementó Wake-on-LAN ni se puede contar con encender un Mac apagado.
