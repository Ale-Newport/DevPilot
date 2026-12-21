# DevPilot

Consola personal para manejar Codex y Claude Code desde iPhone y iPad. Usa SwiftUI, un agente de usuario en macOS, un coordinador con SQLite y un runner Linux opcional. En desarrollo. La instalación local por sí sola depende del Mac encendido.

<p>
<img src="docs/screens/home.png" width="245" alt="Inicio en iPhone Pro">
<img src="docs/screens/compact.png" width="245" alt="iPhone SE en modo oscuro y tamaño de accesibilidad máximo">
<img src="docs/screens/tablet.png" width="346" alt="Inicio en iPad">
</p>

Capturas del simulador con datos de muestra mediante el argumento Debug `--demo`. La compilación Release no incluye ese modo.

## Empezar

En un Mac con Node 26, Python 3, Git, GitHub CLI y Codex disponibles, revisa [los permisos](docs/SECURITY.md), autentica los CLI oficiales y ejecuta desde el clon del repositorio:

```sh
scripts/install-mac-agent.sh
```

El servicio local escucha exclusivamente en loopback. Para conectar el iPhone necesitas una URL HTTPS privada y la aplicación firmada. No abras el puerto 8741 en Internet.

- [Instalación rápida](docs/QUICK_START.md) · [Mac y diagnóstico](docs/LOCAL_MAC_SETUP.md) · [TestFlight y APNs](docs/TESTFLIGHT_SETUP.md)
- [Arquitectura](docs/ARCHITECTURE.md) · [Proveedores](docs/PROVIDER_INTEGRATIONS.md) · [Uso](docs/USAGE_MONITORING.md)
- [Runner](docs/CLOUD_RUNNER_SETUP.md) · [Costes](docs/COSTS.md) · [Transferencias](docs/SESSION_MIGRATION.md) · [Sincronización](docs/SYNCHRONIZATION.md)
- [Amenazas](docs/THREAT_MODEL.md) · [Operación segura](docs/SECURITY.md) · [Contribuir](CONTRIBUTING.md)
- [Entrega](docs/FINAL_DELIVERY.md) · [Pruebas](docs/TEST_REPORT.md) · [Cobertura](docs/FEATURE_COMPLETENESS.md) · [Límites](docs/KNOWN_LIMITATIONS.md)

Proyecto independiente, sin afiliación con T3 Tools, Anthropic ni OpenAI. [MIT](LICENSE) para DevPilot y [avisos de terceros](THIRD_PARTY_NOTICES.md) para el código incorporado. Los CLI y servicios externos se rigen por sus propios términos.
