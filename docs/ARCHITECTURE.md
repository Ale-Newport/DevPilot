# Arquitectura y decisiones

```mermaid
flowchart TD
  iOS[SwiftUI + Keychain] -->|HTTPS + WSS privados| Hub[Coordinador Node y SQLite]
  Mac[LaunchAgent] -->|socket saliente| Hub
  Runner[Runner personal Linux] -->|socket saliente| Hub
  Mac --> Local[Codex App Server · Claude Agent SDK · Git · Xcode]
  Runner --> Remote[Codex App Server · Claude Agent SDK · Git]
  Local <-->|commits publicados| GH[GitHub]
  Remote <-->|commits publicados| GH
```

El coordinador es una autoridad única. Para trabajar con el Mac apagado debe residir en otro equipo encendido. Puede arrancar en el propio Mac para uso local. Cada agente utiliza las credenciales de su propio usuario. El teléfono no recibe tokens de GitHub ni de los modelos.

## Estudio de T3 Code

Referencia [650fd63](https://github.com/pingdotgg/t3code/tree/650fd6398194f0ce40a7878cbc6a66249d8c7b18). Revisar estos puntos al actualizar integraciones.

|Superficie analizada|Decisión para DevPilot|
|---|---|
|docs/internals/01_architecture y 03_providers, packages/contracts y provider-core|Conservar separación entre capacidades, procesos del host y proyección móvil. Contrato propio v1 para Swift. El runtime de Effect y sus RPC no tienen cliente Swift compartido aquí.|
|apps/mobile, mobile-nitro y packages/client-runtime|Reimplementar navegación nativa, caché y reanudación. Una conexión de eventos por dispositivo y recarga por cursor.|
|docs/user/remote-access, internals/04_environment-auth y 05_remote|Preferir HTTPS en red privada, alta efímera y roles separados. El cliente móvil no mantiene túneles SSH. El esquema propio no implementa DPoP de T3.|
|docs/user/source-control y permission-modes|Separar publicar de trabajar, mostrar el árbol y pedir decisiones puntuales. Los permisos no significan lo mismo entre proveedores.|
|Persistencia, migraciones y orquestación|Adoptar recibos duraderos y eventos ordenados. Se necesita arbitrar entre dos hosts con un único bloqueo. Dos servidores independientes no resuelven ese problema.|
|Terminal y procesos|Limitar la consola a operaciones tipadas y sus streams. Un PTY interactivo daría acceso mucho más amplio al usuario del Mac.|
|Transferencia|Copiar contexto explícito a una sesión nueva. Mantener el ID nativo vinculado al host. Git transporta commits y no credenciales ni el directorio de sesiones.|

Se reutilizan los clientes oficiales directamente. Incorporar el servidor entero introduciría una segunda autoridad de persistencia y autenticación y un ciclo de actualización independiente del móvil.

## Límites de la implementación

En el commit de referencia los adaptadores de Claude y Codex viven en `apps/server/src/orchestration-v2/Adapters`. Ambos dependen de Effect, proyecciones y herramientas propias. Se examinaron la gestión de permisos de Claude, aprobaciones y orden de inicio de turnos Codex, la agrupación de fragmentos en ProviderTextDeltaCoalescer, NodePtyAdapter, OrchestrationEventStore, CheckpointStore y los lectores de uso. Se extrajo el cálculo independiente de ClaudeTurnTokenUsage. El resto del código es propio. Los checkpoints de DevPilot solo describen estado Git.

El contrato HTTP y WebSocket lleva prefijo /v1. El teléfono canjea un código en pair, solicita estado con state?after=N, manda jobs y control y recibe invalidaciones por watch. Los eventos se paginan de 100 en 100 por secuencia global. La vista conserva las últimas 12 000 entradas y hasta 300 tareas. Las invalidaciones se agrupan a 150 ms. El agente sale por agent, comunica capacidades, recibe probe y solo ejecuta al recibir start para la misma reserva. Se valida el identificador de ejecución al devolver eventos.

SQLite WAL, esquema 1, mantiene dispositivos, códigos, órdenes, reservas, hosts, auditoría y eventos. Las órdenes contienen la especificación v1 y la identidad de su autor. Un índice parcial único bloquea por nombre normalizado y una reserva aleatoria descarta eventos de ejecuciones antiguas. No se debe ejecutar más de un coordinador sobre la misma base de datos. Cada host acepta una ejecución. Una caída tras start exige revisión. No existe elección automática de un nuevo coordinador.
