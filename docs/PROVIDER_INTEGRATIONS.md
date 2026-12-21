# Proveedores

## Codex

Se ejecuta [App Server](https://developers.openai.com/codex/app-server/) por stdio. La versión contrastada es 0.179.0. El cliente inicializa y negocia notificaciones. Comprueba account/read y restringe los turnos a una sesión ChatGPT. Para reautenticar usa `codex login` en el equipo de ejecución. La prueba de contrato genera esquemas locales y comprueba los métodos. Los smoke tests cubren las cargas útiles básicas. La configuración de usuario y AGENTS.md siguen bajo control del CLI.

thread/list filtra por directorio. thread/read valida el cwd antes de mostrar historial o reanudar. Las conversaciones externas se bifurcan. Para un turno propio se usa thread/resume. La entrada adicional usa turn/steer y la interrupción turn/interrupt. Los modos de lectura, supervisado y edición asignan respectivamente read-only/never, read-only/untrusted y workspace-write/on-request. Se enruta al usuario, sin aprobación permanente automática. Las solicitudes de permisos amplios se deniegan. No todos los perfiles administrados admiten estas combinaciones.

`codex cloud` no existe en el CLI instalado. La app enlaza con la [superficie oficial](https://chatgpt.com/codex). No se invocan endpoints web privados.

## Claude Code

El SDK oficial 0.3.353 incluye un ejecutable Claude Code. En Apple Silicon usa `node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude auth login` desde el runtime instalado. Comprueba con auth status. No introduzcas credenciales en la app. Para uso personal directo y solo cuando tu acuerdo lo autorice, cambia DP_CLAUDE a personal en config y reinicia el agente con `launchctl kickstart -k gui/$(id -u)/org.devpilot.agent` sin tareas activas. La ejecución permanece deshabilitada por defecto. Respeta las [condiciones de Anthropic](https://code.claude.com/docs/en/legal-and-compliance). Una integración que requiera API de pago necesita autorización y configuración independientes.

Se usa query, canUseTool, el flujo parcial, resume y forkSession, los métodos oficiales de [sesiones](https://code.claude.com/docs/en/agent-sdk/sessions) y el resultado del SDK. Plan restringe las herramientas a lectura, supervisado usa default y edición usa acceptEdits. No se cargan ajustes de proyecto automáticamente. La implementación no verifica compatibilidad con plugins, perfiles MCP ni subagentes. [Claude en la nube](https://code.claude.com/docs/en/claude-code-on-the-web) ofrece flujos nativos de traslado y control. No se validó su integración sin login. El enlace queda disponible en Ajustes.
