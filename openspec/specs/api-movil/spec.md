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
`/app` SHALL mostrar un QR hacia `NEXT_PUBLIC_APK_URL`; si no está configurado, el QR abre `/app` en el celular.
