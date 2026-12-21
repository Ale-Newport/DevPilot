# Contribuir a DevPilot

Trabaja en una rama corta a partir de `main`. Usa directorios de prueba y un simulador sin vinculación personal. Los tests ordinarios de servicios se pueden ejecutar sin instalar los servicios del Mac.

## Servicios

Con Node.js 26 y Git disponibles, ejecuta desde la raíz del repositorio lo siguiente.

```sh
npm ci --ignore-scripts
npm run check
npm test
```

`npm run check` comprueba TypeScript y el formato de los servicios y las pruebas. `npm test` utiliza repositorios temporales, SQLite y sockets locales. Para comprobar también el esquema del CLI de Codex instalado, ejecuta `DP_CONTRACT=1 npm test`.

Los ensayos de `tests/smoke.ts` y `tests/live.ts` usan una cuenta real y pueden consumir cuota. Revisa el código y los [proveedores](docs/PROVIDER_INTEGRATIONS.md) antes de ejecutarlos.

## iOS

Abre [DevPilot.xcodeproj](apps/ios/DevPilot.xcodeproj/) en Xcode 26 o posterior. Selecciona el esquema DevPilot y un simulador de iPhone. Usa ⌘U para ejecutar XCTest y XCUITest. La prueba de vinculación local se omite si no se proporciona un coordinador temporal.

Para probar el flujo completo de vinculación por loopback, elige un simulador de prueba sin datos personales. El script inicia servicios temporales, vincula la app, consulta Git y borra la vinculación local del simulador.

```sh
xcrun simctl list devices available
SIMULATOR_ID="<UDID-del-simulador>" scripts/test-pairing.sh
```

Si añades archivos o cambias ajustes, actualiza [project.yml](apps/ios/project.yml) y ejecuta `xcodegen generate` desde `apps/ios`. Incluye los cambios del proyecto compartido en el mismo commit.

## Antes de enviar cambios

- Formatea TypeScript con `npx --no-install prettier --write services tests`. Para Swift usa `xcrun swift-format format --recursive --in-place apps/ios/DevPilot`. Revisa el diff y conserva solo los cambios pertinentes.
- Si cambias una dependencia de npm, incluye [package.json](package.json) y el [archivo de bloqueo](package-lock.json). Revisa la licencia y los [avisos de terceros](THIRD_PARTY_NOTICES.md).
- Si modificas el protocolo, documenta la compatibilidad con el cliente, la migración y el procedimiento de recuperación.
- Indica qué pruebas ejecutaste y qué quedó sin verificar. No adjuntes credenciales, rutas privadas, códigos QR de vinculación ni informes de Xcode sin sanear. Usa el [canal privado](SECURITY.md) para vulnerabilidades.
