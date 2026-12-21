# Desarrollo

Usa Node 26 y Xcode 26 o posterior. Ejecuta `npm ci --ignore-scripts`, `npm run check`, `npm test` y los tests del esquema DevPilot. Para contratos del CLI local añade `DP_CONTRACT=1` al entorno. Formatea con `npx --no-install prettier --write services tests` y `xcrun swift-format format --recursive --in-place apps/ios/DevPilot`. Regenera el proyecto desde apps/ios con XcodeGen al cambiar fuentes o ajustes.

Prueba en directorios temporales. No adjuntes capturas privadas ni informes de Xcode sin sanear. Documenta cambios de protocolo y migraciones.
