# Costes y decisiones

No se ha contratado infraestructura. El coordinador puede compartir un equipo existente con almacenamiento persistente. El Mac local consume energía y deja de atender al apagarse. Otro equipo personal evita alquilar una instancia y debe permanecer en línea. Un VPS implica CPU, disco, copias, transferencia y posible coste incluso parado. Un runner efímero exige rehidratar sesión y disco al iniciar. Una función de borde no proporciona por sí sola un host interactivo con Git y los ejecutables de los proveedores. Linux no ejecuta builds de Xcode.

El acceso privado requiere una red propia. Verifica los límites de tu plan antes de habilitar servicios externos. La [facturación de Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) distingue los runners estándar en repositorios públicos de las máquinas grandes. Los workflows usan runners estándar. TestFlight requiere acceso al programa de Apple correspondiente.

Los turnos reales consumen cuota de la cuenta autenticada. No se ha habilitado facturación por API. Los límites de tiempos y recursos son técnicos, no un límite monetario. En un VPS configura presupuesto y apagado en el proveedor antes de autorizar el runner. Mantén apagada la ejecución remota si no aceptas esos costes.
