# Primer arranque en el Mac

Para recorrer la interfaz sin instalar servicios, usa el [modo de muestra](../README.md#probar-la-interfaz). Para controlar proyectos reales, prepara primero el Mac y después vincula el dispositivo.

## 1. Preparar las herramientas

Instala Node.js 26, Python 3, Git, GitHub CLI y Codex. Para compilar la app instala también Xcode con un simulador de iOS 17 o posterior. Si todavía no tienes el código, ejecuta lo siguiente.

```sh
git clone https://github.com/Ale-Newport/DevPilot.git
cd DevPilot
```

Comprueba la [cuenta de GitHub y la identidad de Git](GITHUB.md). Ejecuta `codex login` si falta la sesión de Codex. Claude es [opcional](PROVIDER_INTEGRATIONS.md).

## 2. Instalar el agente de usuario

Revisa los [permisos del agente](SECURITY.md). La siguiente configuración inicial crea una carpeta dedicada para que puedas empezar con proyectos de prueba. Si ya tienes una raíz de confianza, usa su ruta absoluta en `DP_ROOT`.

```sh
mkdir -p "$HOME/DevPilotProjects"
DP_ROOT="$HOME/DevPilotProjects" scripts/install-mac-agent.sh
```

El instalador configura los servicios de usuario, guarda una clave en el llavero y ejecuta el diagnóstico. Solo lee `DP_ROOT` al crear la configuración inicial. Si se omite, la carpeta predeterminada es `~/Projects`. Una reinstalación conserva la configuración existente.

Para comprobar una instalación local con la raíz del ejemplo, ejecuta lo siguiente.

```sh
DP_ROOT="$HOME/DevPilotProjects" scripts/doctor.sh
curl -fsS http://127.0.0.1:8741/health
```

El coordinador debe responder con la versión de protocolo 1. Si falla, consulta el [diagnóstico del Mac](LOCAL_MAC_SETUP.md).

## 3. Conectar el iPhone o iPad

1. Instala una compilación firmada. Para la distribución interna consulta [TestFlight y APNs](TESTFLIGHT_SETUP.md). El repositorio público no incluye una invitación a TestFlight.
2. Conecta el Mac y el dispositivo a tu red privada. Si usas [Tailscale Serve](https://tailscale.com/kb/1312/serve), restringe el acceso al dispositivo autorizado y comprueba las rutas con `tailscale serve status`. Solo si la raíz HTTPS está libre, configura `tailscale serve --bg http://127.0.0.1:8741`. Evita Funnel y la exposición pública del puerto.
3. En una terminal privada, ejecuta `scripts/connect-private.sh` para comprobar la ruta de Serve y generar un QR. Con otro proxy privado, ejecuta `scripts/pair.sh https://nombre-de-tu-host` en el coordinador con el origen HTTPS exacto, sin barra final.
4. Escanea el QR, confirma el dominio y pulsa **Vincular dispositivo**. También puedes escribir ambos campos. El código caduca en cinco minutos, funciona una sola vez y se invalida al generar otro.

## 4. Comprobar la primera orden

Coloca un repositorio Git de prueba como subcarpeta directa de la raíz configurada. En **Proyectos**, selecciona el repositorio y pulsa **Estado y worktrees**. Comprueba el resultado en **Actividad** antes de repetir una orden. En **Uso** puedes consultar la hora de la última actualización.

Este modo requiere que el Mac siga encendido y la sesión esté iniciada. Para mover el coordinador a un equipo independiente, consulta el [despliegue Linux opcional](CLOUD_RUNNER_SETUP.md).
