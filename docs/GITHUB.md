# GitHub en el equipo de ejecución

[Primer arranque](QUICK_START.md) · [Sincronización y recuperación](SYNCHRONIZATION.md)

El agente utiliza Git y GitHub CLI con la cuenta del usuario que lo ejecuta. Autentica cada equipo por separado. La visibilidad pública de DevPilot es independiente de la de los proyectos que gestionas.

## Confirmar la cuenta

En una terminal privada del Mac, comprueba la sesión y la identidad que Git usará en el proyecto.

```sh
gh auth status --hostname github.com
git config --get user.name
git config --get user.email
```

Si falta la sesión, ejecuta `gh auth login --hostname github.com --git-protocol https --web`. Verifica la cuenta activa antes de usar `gh auth setup-git --hostname github.com`. Este último comando configura Git para usar las credenciales de GitHub CLI con ese host. Si ya tienes un gestor de credenciales, revisa su configuración antes de cambiarlo.

Para proyectos públicos puedes usar el correo privado que aparece en los ajustes de tu cuenta de GitHub. Si necesitas una identidad distinta para un proyecto, configúrala dentro de ese repositorio con `git config --local`.

## Revisar un proyecto existente

Ejecuta estos comandos desde el repositorio que quieres gestionar. Evita compartir la salida si el remoto contiene datos privados.

```sh
git status --short --branch
git remote get-url origin
gh repo view --json nameWithOwner,visibility,viewerPermission
git ls-remote --exit-code origin HEAD
```

Comprueba que el propietario y el nombre de `origin` coinciden con el destino previsto. La última consulta comprueba la lectura en un repositorio con una rama inicial. Un repositorio vacío puede carecer de `HEAD`. La lectura por sí sola no acredita permiso de escritura.

## Antes de publicar

- Para crear un proyecto, elige la visibilidad de forma explícita. Si el repositorio ya existe, impórtalo y revisa su remoto antes de continuar.
- Para un proyecto existente, comprueba la rama, los archivos preparados y el diff. El agente usa `origin` para publicar la rama actual y abre las solicitudes de cambios como borrador.
- Si falla el acceso, revisa la cuenta activa, los permisos del repositorio y las reglas de la rama. Ante una divergencia, sigue el [procedimiento de sincronización](SYNCHRONIZATION.md).

Mantén los tokens fuera de las URL, de los archivos del proyecto, de las capturas y de los informes de errores.
