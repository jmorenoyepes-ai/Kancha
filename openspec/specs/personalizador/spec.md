# Personalizador de camisetas

## Requirements

### Requirement: Diseño en 3D
El personalizador SHALL mostrar la camiseta real (malla `kit.glb`) pintada en tiempo real con color principal, color del patrón, cuello y puños, color de impresión y 8 patrones.

### Requirement: Nombre y número
SHALL permitir nombre (máx. 12) y número (0–99) con estilo moderno, clásico o con contorno, y color de impresión automático legible o elegido.

#### Scenario: Color automático legible
- **WHEN** no se elige color de impresión
- **THEN** se usa el color con mejor contraste sobre la base, con cualquier patrón

### Requirement: Opciones que no se dibujan
Tipo de cuello y largo de manga SHALL guardarse en el pedido; la interfaz avisa que no cambian la vista 3D.

### Requirement: Validación compartida
El diseño SHALL validarse con el mismo esquema Zod (`src/lib/design.ts`) en el navegador y en el servidor.

### Requirement: Compartir
El diseño SHALL codificarse en la URL para compartirlo y restaurarse sin pisar el diseño inicial.
