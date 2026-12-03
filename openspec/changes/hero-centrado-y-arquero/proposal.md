# Hero con la escena al centro y arquero corregido

## Por qué
- El hero repetía el esquema de casi todas las páginas: texto a la izquierda y objeto a la derecha. El guayo debía ser el protagonista.
- Se extrañaba la palabra KANCHA gigante y difuminada del fondo.
- El arquero se veía mal de cerca: en la pose de espera se abría un hueco en las rodillas y la mano desnuda se asomaba al lado del guante.

## Qué cambia
- **Hero:**
  - El balón y el guayo van centrados y más grandes.
  - Vuelve KANCHA de fondo (contorno con un degradado suave).
  - El texto mínimo baja a la esquina inferior izquierda y los botones a la inferior derecha.
  - La viñeta ilumina el centro y oscurece la franja de abajo para leer el texto.
- **Pierna con rodilla:**
  - Partes: canilla con media de canalé, franja lima, rodilla en piel y muslo con pantaloneta.
  - La patada tiene tres tiempos: impulso (la rodilla se dobla un poco), latigazo (la rodilla se estira y el pie pasa por el balón justo cuando arranca) y remate (el muslo sigue de largo y la cadera avanza).
  - Con movimiento reducido no hay patada: el guayo pisa el balón quieto.
- **Modelo del jugador** (`scripts/models/build-player.mjs`):
  - La malla original viene cortada en rodilla y cadera, sin vértices compartidos. El script ponía esas articulaciones en el centro del hueso: la rodilla a 34 cm en vez de 56 y la cadera a 77 cm en vez de 98.
  - Ahora la articulación se calcula por cercanía entre las dos partes, y los vértices de los dos lados del corte llevan el mismo peso para que no se abra la costura.
- **Arquero:**
  - Nueva pose de espera: piernas abiertas, rodillas flexionadas, torso adelante y palmas al frente a la altura del pecho.
  - El guante gira para que la palma mire como la mano. La mano desnuda se encoge dentro del guante.
