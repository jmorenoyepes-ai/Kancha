# Panel de administración

## Requirements

### Requirement: Solo administradores
Las páginas `/admin/*` y la API `/api/admin` SHALL exigir rol ADMIN leído de la base.

### Requirement: Gestión
El admin SHALL poder: editar precio, stock y estado de productos; crear productos con listas cerradas (modelo, categoría, deporte, línea); cambiar el estado de pedidos y pedidos de club; crear cupones con vencimiento y activarlos o desactivarlos; marcar mensajes como respondidos; administrar drops.

### Requirement: El seed no pisa el admin
`prisma/seed.ts` SHALL crear lo que falta sin sobrescribir lo que el admin editó.
