# Carrito y checkout

## Requirements

### Requirement: Carrito persistente
El carrito SHALL guardarse en el navegador (Zustand + localStorage) con producto, talla, cantidad y personalización.

### Requirement: Precio calculado en el servidor
El checkout SHALL recalcular precios, recargos de nombre/número, cupón y envío en el servidor; nunca confía en el total del cliente.
Envío gratis desde $250.000; si no, $14.900.

### Requirement: Pagos simulados
El checkout SHALL aceptar tarjeta (Luhn, vencimiento, CVC; validación compartida cliente/servidor), PSE, Nequi y contra entrega, todos marcados como simulados.

#### Scenario: Tarjeta rechazada
- **WHEN** se paga con `4000 0000 0000 0002`
- **THEN** el pedido no se crea y se muestra "fondos insuficientes"

#### Scenario: Compra correcta
- **WHEN** se paga con `4242 4242 4242 4242`
- **THEN** se crea el pedido con número `KCH-AAMMDD-XXXXXX`, se descuenta el stock en una transacción y se ve en `/pedido/<número>`

### Requirement: Acceso al pedido
Un pedido SHALL verse solo con la sesión de su dueño, la cookie del invitado que lo hizo o un enlace firmado (HMAC) enviado desde `/ayuda/pedido`.
