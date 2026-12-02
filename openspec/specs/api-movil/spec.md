# API para la app móvil

## Requirements

### Requirement: API pública versionada
`/api/v1` SHALL exponer en JSON con CORS: índice, productos (filtros y paginación), detalle, categorías, juegos con ranking y datos de la app.

### Requirement: Login por token
`POST /api/v1/auth/token` SHALL devolver un JWT de 30 días; todas las APIs aceptan `Authorization: Bearer <token>`.

#### Scenario: Cuenta sin token
- **WHEN** se pide `/api/v1/me` sin token
- **THEN** responde 401

### Requirement: Descarga del APK
`/app` SHALL mostrar un QR hacia el APK del último release de `kancha-app` en GitHub (o `APK_URL` si está definida); si no hay APK, el QR abre `/app` en el celular.
