# Uso

En cada inventario, Codex consulta account/read, model/list y account/rateLimits/read. La pantalla Uso muestra la hora de la muestra del host, el plan comunicado, las ventanas disponibles y el complemento del porcentaje consumido. El refresco manual solicita inventario. Durante un turno también se guardan notificaciones de límites y tokens. La barra procede del inventario y puede tardar en reflejar un evento.

Para Claude se registran los eventos rate_limit_event y el ledger de modelos del resultado, si existen. La caché cuenta como entrada en ese ledger. No se reconstruye una cuota a partir de tokens ni se hacen llamadas de inferencia para actualizar el consumo. Faltan alertas por umbral, agregación mensual, una vista de crédito monetario y espera automática por reinicio.
