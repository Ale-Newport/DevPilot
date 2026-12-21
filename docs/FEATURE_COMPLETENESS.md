# Estado de requisitos

|Área|Estado|Evidencia o trabajo pendiente|
|---|---|---|
|Investigación y diseño|Parcial|[Decisiones](ARCHITECTURE.md), [amenazas](THREAT_MODEL.md), licencia y origen del extracto de T3. Falta validar compatibilidad de nube oficial.|
|Contratos y proveedores|Parcial|Codex real probado. SDK Claude instalado, sin autenticación. No hay paridad de controles avanzados.|
|Proyectos y GitHub|Parcial|Inventario, creación, importación, estado, diff, comandos y PR de borrador implementados. Faltan pruebas de creación móvil, recuperación guiada y publicación selectiva.|
|Continuidad|Parcial|Bloqueo, reserva, cola, cuarentena y avance rápido probados localmente. Falta validar dos máquinas, WIP cifrado y conflictos interactivos.|
|iOS|Parcial|Cinco pestañas, alta, historial, formularios, aprobaciones, archivos de texto, consola limitada, caché y cliente APNs. Sin prueba de vinculación física.|
|Seguridad y QA|Parcial|CI, Gitleaks, CodeQL y pruebas del informe. Pendientes auditoría, accesibilidad completa y rendimiento.|
|Distribución|Asignada en TestFlight|App Store Connect muestra la build 0.1.0 (2612212054) en el grupo interno Personal con un tester. Falta comprobar la instalación en el iPhone.|

## Próximos hitos

1. Cerrar el circuito del iPhone con HTTPS privado, test interno, validación de QR, aprobaciones y entrega APNs.
2. Verificar Claude, handoff, permisos por herramienta y creación pública y privada en repositorios desechables.
3. Probar particiones, reconciliación y controles de gasto en un segundo host si se autoriza. Revisar aislamiento y seguridad del agente antes de ampliar el acceso.
4. Completar archivos, adjuntos, preview, controles de sesión y flujos Git. Medir carga, caché y accesibilidad antes de una versión estable.
