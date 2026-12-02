# Juegos con cupones

## Requirements

### Requirement: Racha de penaltis
El jugador SHALL apuntar con ratón o dedo, mantener para cargar (la barra sube y baja) y soltar; un arquero que aprende de sus tiros previos se lanza. 5 goles seguidos = cupón del 10 %.
La dificultad del arquero SHALL salir de `penaltyKeeper()` (`src/lib/games.ts`), compartida con la app móvil y calibrada para que tiros perfectos ganen ~1 de cada 18 rachas.

### Requirement: El muro
El jugador SHALL mover los guantes para atajar remates con curva y bote que aceleran; 15 atajadas antes de 3 goles = cupón del 12 %.

### Requirement: Anti-trampa en el servidor
Cada partida SHALL empezar con un token firmado (JWT) de un solo uso y terminar enviando el puntaje; el servidor rechaza puntajes imposibles para el tiempo jugado y tokens reutilizados.

#### Scenario: Puntaje imposible
- **WHEN** se envían 5 goles 2 segundos después de empezar
- **THEN** responde 400 y no hay cupón

### Requirement: Cupón personal
El cupón SHALL ser de un uso, ligado a la cuenta, con compra mínima de $100.000, válido 7 días y máximo uno por juego cada 24 horas; sin sesión se pide iniciarla.

### Requirement: Pantalla de celular
La cámara SHALL alejarse según el ancho de pantalla para que la portería completa quepa en vertical.
