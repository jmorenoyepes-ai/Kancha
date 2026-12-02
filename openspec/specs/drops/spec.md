# Drops

## Requirements

### Requirement: Cuenta regresiva y lista de espera
Cada drop SHALL mostrar una cuenta regresiva y aceptar correos en la lista de espera hasta su lanzamiento.

#### Scenario: Drop lanzado
- **WHEN** llega la fecha
- **THEN** se muestra "Ya está a la venta" con el botón "Comprar ahora" hacia la tienda y la lista de espera se cierra (409)

### Requirement: Administración
El admin SHALL crear, editar y borrar drops en `/admin/drops`.
