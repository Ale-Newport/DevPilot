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
