# Operación segura

El hub confía en sus dos agentes y en los dispositivos que vincules. No opera como relay ciego. Protege el disco con FileVault o equivalente. El cliente de distribución acepta HTTPS y WSS. El proxy TLS debe permanecer en el mismo host que el hub, en la red privada. El transporte HTTP de loopback es para el propio equipo y Debug. No publiques el puerto.

Los códigos de alta contienen 256 bits aleatorios, caducan en cinco minutos y se consumen con DELETE atómico. La base guarda hashes de los códigos y de los tokens del teléfono. Cada token permite operar todos los proyectos durante 30 días salvo revocación. Las credenciales de máquina son independientes y se rotan manualmente. El canal del teléfono solo recibe avisos de cambio. La app confirma acciones sensibles mediante autenticación del propietario. El servidor no recibe una prueba criptográfica de Face ID. Un bearer robado permite operar hasta la revocación. La idempotencia por UUID no impide que alguien con ese token genere órdenes nuevas.

## Incidentes

- Para pausar ejecuta `touch ~/.devpilot/PAUSE` en el coordinador. Se rechazan solicitudes y se cierran canales en la siguiente comprobación, hasta diez segundos. Para detener de inmediato los servicios locales usa el desinstalador. Comprueba procesos auxiliares antes de liberar bloqueos. Para reanudar, mueve PAUSE fuera de ese directorio.
- Desde el runtime del hub ejecuta `node services/admin.ts devices` y `node services/admin.ts revoke UUID`. Revoca también las credenciales de terceros afectadas. Una revocación no deshace comandos ya iniciados.
- Tras una caída consulta `node services/admin.ts lost`, verifica que no haya proceso vivo ni cambios pendientes sin revisar y usa `node services/admin.ts resolve UUID --process-stopped`. La orden termina como fallida. No se reproduce.
- Haz una copia con `node services/admin.ts backup /ruta/cifrada/copia.sqlite`. Para restaurar detén ambos servicios, conserva el directorio completo original aparte, coloca la copia en un directorio privado vacío como hub.sqlite y comprueba integrity_check antes del arranque. Una copia puede recuperar tokens y órdenes antiguas. Revoca dispositivos y revisa la cola antes de conectar agentes. Git y los volúmenes necesitan backups propios.
- `node services/admin.ts prune` retira contenido y auditoría antiguos de más de 90 días. Conserva recibos de tareas. Planifica la ejecución local según tus necesidades de retención.

No hay una barrera completa contra herramientas hostiles. La validación del explorador no controla todos los accesos del CLI, hooks, MCP, compilaciones ni dependencias. Usa cuentas y máquinas de privilegios limitados. El filtrado de resultados y la lista de variables de entorno permitidas reducen exposición, sin garantizar detección de todos los secretos.
