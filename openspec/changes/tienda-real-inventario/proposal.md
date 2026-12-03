# Inventario y pedidos como en una tienda real

## Por qué
Al probar la app aparecieron huecos que una tienda real no tendría:
- El administrador no podía editar el stock ni ocultar productos: la API mandaba el campo `action` a Prisma y toda la edición fallaba.
- Se podía comprar sin cuenta, y entonces el pedido no aparecía en "Mis pedidos" ni había dónde ver su estado.
- El carrito no avisaba si un producto se agotaba o se deshabilitaba antes de pagar.
- Un pedido cancelado se podía reactivar sin volver a descontar el stock.

## Qué cambia
- **Productos (admin):**
  - Se pueden editar el nombre, el subtítulo, el color, la descripción, el precio, el precio de oferta (debe ser mayor que el precio) y el stock por talla.
  - Se pueden agregar tallas nuevas.
  - Un producto deshabilitado desaparece de la tienda, de la API y del pago.
  - Las tallas solo se aceptan si pertenecen al producto.
- **Pedidos:**
  - Para pagar hay que tener sesión: la web redirige a `/cuenta/ingresar?volver=/checkout` y la API responde 401.
  - El stock se descuenta al crear el pedido, dentro de una transacción. No se espera a "Entregado", porque así nadie puede comprar unidades que ya están vendidas.
  - Al cancelar se devuelven el stock y el uso del cupón en una sola transacción.
  - Un pedido cancelado o entregado ya no cambia de estado.
- **Carrito:**
  - `POST /api/v1/cart/check` devuelve el stock actual de cada línea.
  - La web y la app marcan en rojo las líneas agotadas o deshabilitadas, limitan la cantidad al stock y bloquean el pago hasta corregirlas.
  - El pago vuelve a validar todo en el servidor.
- **App:**
  - `POST /api/v1/auth/register` crea la cuenta y devuelve el token, así que el registro se hace sin abrir la web.
  - Antes de pagar, la app pide ingresar o crear la cuenta.
- **Penaltis en celular:** la barra de potencia va arriba y horizontal, con el porcentaje y la marca del 88 % (desde ahí el balón se va por encima), porque abajo a la derecha la tapaba el dedo.

## Fuera de alcance
- Borrar productos con ventas: se deshabilitan, para no romper el historial de pedidos.
