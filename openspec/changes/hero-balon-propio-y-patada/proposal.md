# Hero: vuelve el balón hecho con three.js y la pierna solo entra a patear

## Por qué
El balón hecho con three.js (32 paneles con costuras en relieve y laca) se veía con más calidad que el .glb del
catálogo. Además, con la página quieta el guayo pisando el balón distraía: el hero debe abrir solo con el balón.

## Qué cambia (solo en el hero)
- El balón es `buildBall` de `src/three/models.ts`; el catálogo y los juegos siguen con el .glb.
- El balón gira y rueda siempre sobre un eje inclinado (rápido en la caída, sostenido en el piso) y al patearlo suma el
  giro de lo que recorre. Con "reducir movimiento" no gira.
- La pierna no está al cargar. Con el scroll (suavizado): entra desde arriba a la derecha tomando impulso (0–0,12),
  la rodilla se estira hasta el balón y el empeine lo golpea por detrás (0,12–0,19), y remata hacia la izquierda por
  encima del cuadro (0,2–0,5). Con "reducir movimiento" no hay pierna.
- El barrido va en diagonal: el impulso hacia atrás y al fondo (se queda dentro del cuadro) y el remate en la
  dirección en que sale el balón (no lo atraviesa).
- El balón sale disparado al golpe (frena con curva cúbica) en vez de avanzar parejo con todo el scroll.
- La media se mide con la boca del guayo (caja del forro): mismo ancho y largo, nace adentro del cuello.
