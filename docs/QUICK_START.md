# Primer arranque

1. Instala Node 26, Python 3, Git, gh, Codex y Xcode para trabajar con proyectos Apple. Ejecuta `gh auth login`, `gh auth setup-git` y `codex login` en la cuenta propietaria. Revisa tu identidad de commits y el correo privado de GitHub.
2. Desde el repositorio ejecuta `scripts/install-mac-agent.sh`. Verifica con `scripts/doctor.sh`. Elige la carpeta con DP_ROOT en la primera instalación. La predeterminada es ~/Projects.
3. En una red privada propia con el Mac y el iPhone autorizados configura [Tailscale Serve](https://tailscale.com/kb/1312/serve) en el Mac. Comprueba primero `tailscale serve status`. Si la ruta está libre, usa `tailscale serve --bg http://127.0.0.1:8741`. No uses Funnel. Restringe por ACL el acceso a tu dispositivo.
4. Instala la app por [TestFlight](TESTFLIGHT_SETUP.md) una vez disponible la build. Con Tailscale Serve configurado en el Mac, ejecuta `scripts/connect-private.sh` para comprobar la ruta y generar el QR. Si gestionas otro proxy privado, en el host del coordinador ejecuta `scripts/pair.sh https://nombre-de-tu-host` con la URL privada exacta sin barra final. Escanea el QR, confirma el dominio y pulsa Vincular. También puedes escribir ambos campos. El código solo vale cinco minutos.
5. Comprueba la última actualización en Uso. Abre Proyectos, selecciona una carpeta de prueba, comprueba el estado Git y crea una tarea en lectura. Revisa Actividad antes de repetir una orden cuya respuesta se perdió.

Para trabajar sin el Mac, mueve el coordinador a un host independiente siguiendo [el despliegue Linux](CLOUD_RUNNER_SETUP.md) y vuelve a vincular el iPhone al dominio correspondiente.
