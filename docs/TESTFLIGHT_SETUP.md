# TestFlight interno y notificaciones

El proyecto apps/ios/DevPilot.xcodeproj incluye el esquema compartido DevPilot y configuraciones Debug y Release para iOS 17 o posterior. El identificador predeterminado es org.devpilot.personal. Para otro equipo configura PILOT_ID y TEAM_ID. La clave y el perfil de firma deben estar fuera de Git.

1. Inicia sesión con tu Apple Account en Xcode, Settings, Accounts. Verifica el equipo del programa Developer y la capacidad Push Notifications del identificador.
2. En [App Store Connect](https://appstoreconnect.apple.com/apps) crea una ficha para iOS si aún no existe. Usa el identificador de la build, un nombre disponible, idioma principal español, un SKU único y acceso limitado a tu cuenta. Este registro no publica la aplicación.
3. Para generar otro archive ejecuta `TEAM_ID=TU_EQUIPO scripts/testflight.sh`. El script ejecuta tests, usa la fecha como número de compilación y exporta una IPA. Para subirlo usa el comando que imprime el script, con la ruta del archive recién generado. El plist activa testFlightInternalTestingOnly. El proceso de subida genera un archivo de Calendario para el día 80. Importa el recordatorio, las builds [caducan en 90 días](https://developer.apple.com/testflight/).
4. Espera al procesamiento. Completa las preguntas de cumplimiento según tu uso real. En TestFlight → Pruebas internas, selecciona el grupo Personal o créalo si aún no existe. Comprueba que solo incluya tu cuenta de App Store Connect. Revisa la ficha de la build y añade el grupo si la distribución automática aún no lo ha asignado. Abre TestFlight en el iPhone con la cuenta invitada e instala DevPilot. No selecciones pruebas externas ni envío para revisión comercial. [Guía de Apple](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/).

## Cifrado del cliente

La app iOS usa URLSession para HTTPS y WSS, el llavero y la protección de ficheros de iOS. No incorpora una biblioteca de cifrado propia. La firma de solicitudes APNs se ejecuta en el servidor. Revisa la [tabla de Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/) antes de confirmar la categoría. Vuelve a evaluarla si se añaden bibliotecas o protocolos al cliente.

## APNs

Configura en el coordinador APNS_KEY con la ruta absoluta de la clave .p8 protegida, APNS_KID, APNS_TEAM y APNS_TOPIC con el bundle ID. Si usas Docker monta el fichero solo en el coordinador en lectura. Para TestFlight usa producción y omite APNS_DEV. [Autenticación APNs](https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns). Reinicia el hub sin órdenes activas y autoriza notificaciones desde Ajustes en el dispositivo. Comprueba aprobación y finalización con una tarea no sensible. Se envía un identificador y texto genérico. Una configuración presente no garantiza recepción.
