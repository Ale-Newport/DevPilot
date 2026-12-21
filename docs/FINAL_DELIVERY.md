# DevPilot 0.1.0 · entrega parcial

[Repositorio público](https://github.com/Ale-Newport/DevPilot) creado con gh tras verificar el nombre. La rama main está protegida contra borrado y force push. Los archivos firmados, las claves y los datos del operador permanecen fuera del repositorio. No se declara una release estable.

La [arquitectura](ARCHITECTURE.md) conecta SwiftUI con un coordinador Node y SQLite mediante HTTPS y WebSocket. El agente de usuario de macOS se conecta desde el Mac y ejecuta los CLI en la carpeta elegida. La imagen Linux es opcional. Se integró el ledger de Claude de T3 con [procedencia y licencia](../THIRD_PARTY_NOTICES.md).

Se verificaron el alta de prueba, el inventario real local, la comunicación con Codex, la reanudación por ID, la consulta de límites y la protección frente a avances Git incompatibles. [Pruebas, capturas y matriz](TEST_REPORT.md). La creación del propio repositorio se hizo con GitHub CLI. No se ha demostrado aún crear los repositorios desde un teléfono ni ejecutar una tarea en un host independiente. Se construyó la imagen y se ejecutaron los binarios en Docker local. No se contrató infraestructura ni se habilitó facturación por API. [Costes](COSTS.md).

El archive Release se firmó y se exportó para TestFlight interno. La primera subida detectó una ficha ausente. Después de crearla con acceso limitado, Apple validó la build 0.1.0 (2612212054) solo para pruebas internas. App Store Connect muestra el grupo interno Personal asociado a la build. El grupo tiene un tester. Falta verificar la instalación en el iPhone. Sigue [TestFlight y APNs](TESTFLIGHT_SETUP.md), [inicio rápido](QUICK_START.md) y [activación de proveedores](PROVIDER_INTEGRATIONS.md). Comprueba el dominio de la red privada antes de vincular el iPhone.

La entrega cubre solo parte de los criterios. Consulta el [estado por área](FEATURE_COMPLETENESS.md) y las [limitaciones](KNOWN_LIMITATIONS.md) antes de autorizar un proyecto sensible.

Actualización de validación. La prueba adicional conectó SwiftUI en el simulador a un coordinador temporal, consultó Git en el Mac y verificó la orden completada. La build interna 2612212054 incorpora el ajuste del campo de alta.
