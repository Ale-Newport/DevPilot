# Linux opcional

La instalación local es autosuficiente mientras el Mac esté disponible. La imagen se probó en Colima sobre un Mac. Ese contenedor se apaga junto con él. No hay un servidor externo contratado. Para prescindir del Mac hace falta un Linux persistente propio, conectado a tu red privada.

## Despliegue en un Linux de confianza

1. Clona el repositorio en el servidor. Instala Docker Engine con Compose y configura un volumen cifrado con cuota. La configuración de red host del coordinador presupone Linux. Usa un usuario de servicio con acceso a los volúmenes del contenedor, UID 1000. No montes el socket Docker ni tu HOME real.
2. En infrastructure, con umask 077, crea hub.env.local con DP_MAC y DP_CLOUD distintos. Genera cada valor con `openssl rand -hex 32`. Crea runner.env.local con DP_KEY igual al valor de DP_CLOUD y DP_URL igual al origen HTTPS privado del coordinador. Nunca copies una credencial del modelo. Los ficheros están excluidos por Git.
3. Ejecuta `docker compose build hub` y `docker compose up -d hub`. Publica únicamente loopback por Serve como en la guía rápida. Desde el host comprueba `curl -fsS http://127.0.0.1:8741/health`. Autoriza solo tu dispositivo y los hosts de ejecución.
4. Ejecuta `docker compose up -d runner`. Desde una terminal personal en el contenedor con `docker compose exec runner sh`, ejecuta gh auth login, gh auth setup-git, codex login --device-auth cuando esté disponible, y configura la identidad de Git. Autoriza los repositorios mínimos. El HOME persistente del runner guarda credenciales, sesiones y proyectos. El volumen no se comparte con el hub. Si el proveedor requiere un almacenamiento inseguro, detén la configuración y proporciona un gestor de credenciales adecuado.
5. Con el coordinador local en reposo, realiza backup y desinstala las unidades locales. Para usar un coordinador nuevo edita DP_URL en el archivo config del Mac antes de reinstalar. Sustituye la entrada org.devpilot.mac del llavero por la clave DP_MAC del nuevo servidor. Si era una instalación nueva, el instalador pregunta por la clave. En un cambio de topología aparta el antiguo plist del hub. Genera un código con `docker compose exec hub node services/admin.ts pair https://tu-servidor` y vincula el teléfono al nuevo servidor. Empieza con un repositorio de prueba y revisa que ambos hosts aparezcan en línea.

## Límites y operación

El runner limita CPU, memoria, PID y tmpfs. Ajusta DP_TIMEOUT (segundos, máximo 7200) y DP_RESERVE_MB. La reserva se comprueba al inicio, no sustituye una cuota de disco. La comprobación de salud del runner verifica proceso y permisos. La prueba de disponibilidad para una tarea ocurre por WebSocket. El volumen es persistente y no se purga automáticamente para evitar borrar WIP. No se ha implementado apagado por presupuesto. Usa `docker compose stop runner` fuera del horario de trabajo. Actualiza con un backup, una reconstrucción revisada y `docker compose up -d`. Nunca uses down -v para actualizar.

El runner comparte el usuario del contenedor entre proyectos. Para código no fiable se requiere aislamiento adicional. No se ha autorizado un despliegue externo ni validado una sesión remota de pago.
