# Continuar y transferir

Cada orden tiene un UUID. El evento native identifica la sesión del proveedor y su host. Al enviar otro turno se crea una nueva orden para ese ID nativo. Una sesión descubierta externamente se lee en su directorio original y el siguiente mensaje solicita una bifurcación. Si el proveedor no admite esa operación, conserva el historial sin modificar el original. No se toma control del proceso de otro cliente.

En una tarea finalizada usa el menú Transferir. El destino recibe instrucciones nuevas y un extracto delimitado de hasta 100 eventos recientes y 20 000 caracteres. Puede incluir prompt, texto, herramientas, diff, errores y checkpoint. No equivale a convertir una sesión de un proveedor a otro. Revisa antes qué contenido estás autorizando a compartir. El contenido de un repositorio y las respuestas anteriores pueden contener instrucciones maliciosas.

Una sesión nativa permanece en el host que la creó. Para pasar entre máquinas publica cambios revisados, comprueba los commits, abre una tarea nueva en la otra máquina y describe los pendientes. No se transfieren automáticamente todo el contexto, decisiones, adjuntos ni credenciales.
