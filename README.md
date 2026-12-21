<p align="center">
  <img src="apps/ios/DevPilot/Assets.xcassets/AppIcon.appiconset/Icon.png" width="82" alt="">
</p>
<h1 align="center">DevPilot</h1>
<p align="center">
  Controla sesiones de programación en tu Mac desde el iPhone o el iPad.
  <br>
  <strong>SwiftUI · iOS 17+ · macOS · Node.js 26</strong>
</p>
<p align="center">
  <a href="https://github.com/Ale-Newport/DevPilot/actions/workflows/check.yml"><img src="https://github.com/Ale-Newport/DevPilot/actions/workflows/check.yml/badge.svg?branch=main" alt="Verificación de servicios, secretos e iOS"></a>
  <a href="https://github.com/Ale-Newport/DevPilot/actions/workflows/codeql.yml"><img src="https://github.com/Ale-Newport/DevPilot/actions/workflows/codeql.yml/badge.svg?branch=main" alt="Análisis CodeQL"></a>
</p>
<p align="center">
  <a href="docs/QUICK_START.md"><strong>Primer arranque</strong></a> ·
  <a href="docs/README.md">Documentación</a> ·
  <a href="docs/ARCHITECTURE.md">Arquitectura</a> ·
  <a href="docs/FEATURE_COMPLETENESS.md">Hoja de ruta</a> ·
  <a href="CONTRIBUTING.md">Contribuir</a>
</p>

<p align="center">
  <img src="docs/screens/max.png" width="30%" alt="Inicio en iPhone con el estado del Mac, una tarea y los proyectos recientes">
  <img src="docs/screens/tablet.png" width="45.3%" alt="Inicio en iPad con navegación superior y cuotas de los proveedores">
  <br>
  <sub>iPhone y iPad en el simulador con datos ficticios · <a href="docs/TEST_REPORT.md">Capturas y pruebas</a></sub>
</p>

## Qué puedes hacer

- **Proyectos** · Explora repositorios, consulta archivos de texto y revisa cambios de Git antes de publicarlos.
- **Sesiones** · Envía una tarea a Codex, sigue la respuesta y retoma la conversación en el equipo que la ejecutó. Claude Code es opcional y viene desactivado.
- **Actividad** · Atiende solicitudes de aprobación y revisa el resultado de cada orden.
- **Uso** · Comprueba cuándo se actualizaron las cuotas y qué datos devolvió cada proveedor.

**Versión 0.1.0 en pruebas internas.** Se ha probado Codex en el Mac y la vinculación en el simulador. La validación en un iPhone físico y las pruebas con una cuenta de Claude siguen pendientes. Consulta los [límites actuales](docs/KNOWN_LIMITATIONS.md).

## Probar la interfaz

Con Xcode y un simulador de iOS puedes recorrer las pantallas sin vincular un dispositivo ni iniciar sesión en un proveedor.

```sh
git clone https://github.com/Ale-Newport/DevPilot.git
cd DevPilot
open apps/ios/DevPilot.xcodeproj
```

Elige el esquema **DevPilot** y un simulador. En **Edit Scheme → Run → Arguments**, añade `--demo` a los argumentos de lanzamiento de Debug. Ejecuta la app con ⌘R. Desactiva el argumento antes de vincular el dispositivo. Release excluye el modo de muestra.

## Conectar tu Mac

1. Revisa los [permisos del agente](docs/SECURITY.md) y prepara una carpeta de proyectos de confianza. Necesitas Node.js 26, Python 3, Git, GitHub CLI y Codex.
2. Sigue el [primer arranque](docs/QUICK_START.md) para autenticar las herramientas, instalar los servicios de usuario y comprobar su estado.
3. Configura HTTPS en tu red privada. Instala una compilación firmada mediante Xcode o [TestFlight interno](docs/TESTFLIGHT_SETUP.md) y vincula el dispositivo con un QR de un solo uso.
4. Abre **Proyectos → Estado y worktrees** en un repositorio de prueba y revisa **Actividad**.

El coordinador local escucha en `127.0.0.1:8741`. Mantén el puerto fuera de Internet. El Mac debe estar encendido y la sesión iniciada. El [runner Linux](docs/CLOUD_RUNNER_SETUP.md) es opcional.

## Mapa del repositorio

| Ruta | Contenido |
| --- | --- |
| [apps/ios](apps/ios/) | Cliente SwiftUI, proyecto Xcode, pruebas unitarias y de interfaz |
| [services](services/) | Coordinador, agente, contratos, proveedores y persistencia SQLite |
| [scripts](scripts/) | Instalación, diagnóstico, vinculación y distribución |
| [infrastructure](infrastructure/) | Docker, Compose y opciones de exportación de iOS |
| [tests](tests/) | Contratos, cola, integración y pruebas con proveedores |
| [.github](.github/) | Verificación, CodeQL, Dependabot y plantillas |
| [docs](docs/README.md) | Guías de uso, decisiones técnicas e informes de validación |

## Desarrollo

```sh
npm ci --ignore-scripts
npm run check
npm test
```

Consulta la [guía de contribución](CONTRIBUTING.md) para ejecutar las pruebas de iOS y los contratos de Codex. Para comunicar una vulnerabilidad, usa el [canal privado](SECURITY.md).

## Licencia y créditos

DevPilot se distribuye bajo la [licencia MIT](LICENSE). El cálculo de uso de Claude incorpora código de T3 Code, con [autoría y licencia originales](THIRD_PARTY_NOTICES.md). Proyecto independiente sin afiliación con T3 Tools, Anthropic ni OpenAI. Cada proveedor aplica sus propias condiciones.
