# Cuenta y roles

## Requirements

### Requirement: Sesión con JWT
La sesión SHALL ser un JWT HS256 de 30 días en cookie httpOnly; también se acepta como `Authorization: Bearer` (app móvil).
En producción, sin `AUTH_SECRET` (mínimo 16 caracteres) la aplicación no arranca.

### Requirement: Rol de administrador desde la base
Los permisos de admin SHALL leerse de la base en cada petición; un JWT viejo no conserva el rol.

### Requirement: Límite de intentos
Login, registro, contacto, newsletter, lista de espera y checkout SHALL limitar intentos por IP.

### Requirement: Perfil
El usuario SHALL poder editar nombre, celular y ciudad, cambiar su contraseña, ver pedidos, favoritos, cupones y cromos.
