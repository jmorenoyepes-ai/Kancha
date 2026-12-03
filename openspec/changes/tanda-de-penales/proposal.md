# Minijuego: tanda de penales

## Por qué
Ya existen dos juegos, uno para patear (Racha de penaltis) y otro para atajar (El muro). Una tanda los junta como en un partido de verdad y le da al usuario una razón para volver: puede elegir la dificultad.

## Qué cambia
- **Reglas** (`src/lib/games.ts`, función `shootout`), según la IFAB:
  - 5 cobros alternados por lado.
  - Se decide antes si un equipo ya no puede alcanzar al otro.
  - Si siguen empatados, muerte súbita por rondas completas.
  - Una moneda (`coinToss`) decide quién empieza pateando.
- **Dificultades** (`SHOOTOUT_LEVELS`): fácil, medio y difícil. Cada una ajusta al arquero rival (lectura, alcance, velocidad y reacción) y al cobrador rival (tiempo de vuelo, efecto, esquinas y errores).
  - Con un jugador promedio se gana: fácil ≈ 70 %, medio ≈ 50 %, difícil ≈ 25 %.
  - Esas cifras salen de una simulación Monte Carlo en `tests/shootout.test.ts`.
- **Puntos:** perder da 0. Ganar da 1 en fácil, 2 en medio y 3 en difícil.
  - Con 2 o más hay cupón del 8 % (prefijo `TANDA`, uno cada 24 h).
  - El servidor rechaza puntajes mayores a 3 y los que no cuadran con el tiempo jugado (5 s por punto).
- **Juego** (`/juegos/tanda`, componente `Shootout`):
  - Reutiliza `Penalties` y `Keeper` con un modo de turno: un solo cobro o una sola atajada, y avisan el resultado.
  - Al atajar, el remate sale del punto penal (11 m), no desde 16–20 m como en El muro.
  - Las dos escenas quedan montadas y solo corre la del turno.
  - Marcador con los cobros de cada lado, aviso de turno y moneda animada. Con movimiento reducido, la moneda aparece ya con el resultado.
- **App:**
  - `/api/v1/embed` permite abrir `/juegos/tanda`.
  - La app muestra el juego en su lista. No tiene versión ligera 2D.
