# Fronteras de confianza

DevPilot está pensado para un único propietario. Solo son de confianza el iPhone desbloqueado, el host de coordinación y las máquinas de ejecución administradas por el propietario. Un servidor ajeno con acceso de administrador puede leer la base de datos o fabricar órdenes. Ubica el coordinador en una máquina personal con disco cifrado. TLS termina en ella. Los mensajes no tienen cifrado de extremo a extremo.

|Amenaza|Control de diseño|Riesgo residual|
|---|---|---|
|Teléfono perdido|Keychain local al dispositivo, autenticación del propietario, revocación y caducidad|Un dispositivo desbloqueado puede mostrar datos en caché|
|Cliente falso o repetición|Red privada, códigos efímeros de un solo uso, idempotencia y autorización por rol|La extracción de un bearer requiere revocación inmediata|
|Agente o repositorio hostil|Raíz limitada, validación de nombres y rutas, procesos sin shell libre, permisos del proveedor|Los tests, builds, MCP, hooks y herramientas aprobadas pueden ejecutar código con permisos del usuario. Aísla repositorios desconocidos en otra máquina|
|Partición o caída|Una sola autoridad SQLite, bloqueo por proyecto, comprobación previa y cuarentena ante resultado desconocido|Puede requerir inspección humana del árbol y de los procesos|
|Runner comprometido|Secretos por máquina, sin credenciales del iPhone ni de otros proveedores transferidas, credenciales Git de alcance limitado|Puede mentir sobre resultados, modificar sus repositorios o publicar si dispone de permisos|
|Dependencia hostil|Lockfile, instalación sin scripts, revisión de cambios y escaneo|Las herramientas externas y sus actualizaciones requieren confianza independiente|
|Exfiltración accidental|Exclusiones de archivos y redacción, publicación explícita, sin logs de prompts en consola|El filtrado por patrones no detecta todos los secretos. Los prompts y resultados pueden contener datos privados|
