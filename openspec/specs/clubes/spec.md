# Uniformes para clubes

## Requirements

### Requirement: Pedido de equipo
Un club SHALL pedir desde 8 jugadores, con nombre, número y talla por jugador, pantaloneta y medias opcionales.

#### Scenario: Menos de 8 jugadores
- **WHEN** se envía un pedido con 7 jugadores
- **THEN** responde 422 con el mensaje "El pedido de club es desde 8 jugadores."

### Requirement: Precio por volumen
El precio unitario SHALL bajar en 8–14, 15–24 y 25+ jugadores (`src/lib/team.ts`).

### Requirement: Mismo nivel de personalización
El constructor de equipo SHALL ofrecer kit base, patrón, cuello, mangas, estilo y color de números, con vista previa 3D por jugador.
