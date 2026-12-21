# Pruebas y evidencias

Validación inicial en `58b64bb` y comprobaciones posteriores de la versión 0.1.0. macOS, Xcode 27.3, simuladores iOS 27.2 y Node 26.13.1. Los resultados distinguen ejecución real, simulación y revisión visual. No hay certificación de uso diario.

|Comprobación|Resultado|
|---|---|
|DP_CONTRACT=1 node --test tests/*.test.ts|8 aprobadas tras el ajuste de selección explícita del proveedor. Contratos del CLI instalado, validación de visibilidad, rutas, ledger, avance rápido, exclusión, reinicio, reserva, revocación y WebSocket con agentes simulados.|
|node tests/smoke.ts|ChatGPT autenticado. Nueve modelos, límites, dos turnos reales, deltas, lectura y descubrimiento de la misma sesión en Git temporal.|
|node tests/live.ts|HTTP local, SQLite, socket del agente real, estado Git, Codex en lectura, respuesta verificada, tokens, límites, checkpoint y sesiones. No intervino un teléfono.|
|XCTest y XCUITest|4 aprobadas en iPhone Pro. Validación de origen y cursor, navegación con muestra explícita y formulario de alta.|
|GitHub|[Verify](https://github.com/Ale-Newport/DevPilot/actions/runs/50886254007) y [CodeQL](https://github.com/Ale-Newport/DevPilot/actions/runs/50886253915) correctos. La ejecución CI sin Codex no ejecuta el test condicional del esquema.|
|Agente instalado|launchd, proceso sin privilegios, health v1 y socket en loopback verificados. Inventario real presente. No se publican rutas ni contenidos.|
|Linux|Docker en Colima, construcción correcta. Se ejecutaron comprobaciones de versión de Claude Code 2.1.353, Codex 0.179.0, Git 2.39.5 y gh 2.23.0. No se probó una sesión cloud.|
|Distribución|Archive Release, codesign y exportación IPA interna correctos. La primera subida falló por falta de ficha. Tras crearla se subió la build corregida y Apple mostró el binario como validado e interno.|
|Secretos|Se corrigió un falso positivo que unía una variable vacía con la línea siguiente de .env.example. Gitleaks pasó antes de publicar. npm audit no detectó vulnerabilidades al instalar.|

## Evidencia visual

[SE oscuro y accesibilidad máxima](screens/compact.png) · [Estándar](screens/standard.png) · [Pro](screens/home.png) · [Pro Max](screens/max.png) · [iPad](screens/tablet.png). Se revisaron las capturas y se corrigieron el solapamiento del aviso y la distribución horizontal de estados. Las imágenes de muestra no prueban conectividad.

## Matriz de los 50 escenarios

Los números corresponden a los criterios originales. Parcial significa evidencia de un subconjunto o de un componente aislado.

|Casos|Resultado y alcance|
|---|---|
|1–4|Parcial. Validador de visibilidad y repositorio público del producto creados por vías distintas. Faltan creaciones completas desde iPhone y recuperación entre hosts.|
|5, 7, 8, 10, 11|Verificados en servicios locales con Git y Codex reales.|
|6, 9, 26|Pendientes de login de Claude.|
|12–14|Denegación con WebSocket simulado. No se probaron aprobaciones ni preguntas reales en iPhone.|
|15–18|Sin verificación del ciclo de interrupción, reanudación tras interrupción, cierre de app o APNs.|
|19–23|Parcial. Desconexión simulada, reapertura de SQLite y estado lost comprobados. Faltan cambio de red y reinicio integral con un turno vivo.|
|24–25|Lectura y evento real de límites Codex. Sin agotar cuota.|
|27–29|Pendientes de dos proveedores y segundo equipo autorizado.|
|30–31|Git real rechaza divergencia y cambios locales y permite avance rápido limpio.|
|32–35|Pruebas de idempotencia, rutas, symlinks, no sobrescritura y redacción básica. Faltan pruebas adversas amplias y de carrera del sistema de archivos.|
|36–38|Comprobación del nombre antes de crear el repositorio del producto. Sin recuperación completa de errores GitHub ni renovación de credenciales probadas.|
|39–40|Revocación y rechazo HTTP en integración local sin teléfono.|
|41–43|El desarrollo usó commits y pushes reales. No se ejercitaron la revisión y publicación móvil ni la PR de otro proyecto.|
|44–49|Sin mediciones de carga, Instruments, concurrencia prolongada ni preview. El build se ejecutó en el Mac, sin iniciarlo desde iPhone.|
|50|Archive e IPA exportados. Apple validó la build 2612212054 y la ficha muestra el grupo interno Personal. Falta comprobar la instalación en el iPhone.|

Objetivos de medición pendientes en dispositivo físico: primer contenido en caché en menos de un segundo, reconexión en menos de cinco segundos tras recuperar red estable y latencia de render de deltas inferior a 250 ms en red local. Medir percentiles con Instruments y 300 proyectos, 10 000 eventos y un log de varios MB. No se han medido VoiceOver, rotaciones, contraste aumentado, teclado externo, batería ni Split View.

CodeQL completó el análisis inicial con una alerta de llamada dinámica en workspace.ts. Se sustituyó por dos llamadas explícitas y se añadió una prueba para nombres ajenos al contrato. Tras el cambio se repitieron TypeScript, formato, los ocho tests y la ejecución local de Codex con éxito. Consulta el estado del análisis del commit actual en GitHub.

## Integración móvil adicional

Una quinta prueba de iOS, LocalPairing, pasó con `SIMULATOR_ID=<UDID> scripts/test-pairing.sh` en un simulador iPhone sin vinculación personal. Ejecuta un coordinador y Mac Agent temporales, canjea un código de alta desde SwiftUI, abre Fixture, solicita el estado de Git, borra la vinculación local y verifica en SQLite que el host mac completó la orden status. El test omite su ejecución cuando no se proporciona un coordinador temporal. Se corrigió el tipo de contenido del código tras observar la oferta de guardar contraseña y se ajustó el toque de la fila en XCUITest. El ensayo usa loopback en Debug. No cubre QR de cámara, TLS de red privada ni iPhone físico.

La build interna 2612212054 se volvió a archivar, verificar con codesign y exportar tras el ajuste. Tras recargar la ficha de la build en App Store Connect, se verificó que Personal figuraba en Grupos con el tipo Interno. La prueba no incluyó instalar la build en el iPhone. El último análisis consultado no mostró alertas abiertas de código. El [historial de GitHub Actions](https://github.com/Ale-Newport/DevPilot/actions) permite consultar el resultado por commit.

Se probó el script connect-private.sh con una configuración sintética de Tailscale. Rechazó una ruta pública de Funnel y generó un QR en un estado temporal para la ruta privada. La red privada del dispositivo aún no está configurada.
