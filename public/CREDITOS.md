# Créditos de modelos 3D y texturas

| Recurso | Uso en KANCHA | Autor | Fuente | Licencia |
|---|---|---|---|---|
| Soccer Shoe (OBJ + texturas PBR) | `public/models/boot.glb`: guayos FG y TF | _pendiente_ | _pendiente_ | _pendiente_ |
| Balón de fútbol y baloncesto (GLB) | `public/models/balls.glb`: balones de fútbol, futsal y baloncesto | _pendiente_ | _pendiente_ | _pendiente_ |
| Goalkeeper Galaxy Gloves (GLB) | `public/models/glove.glb`: guantes de arquero y manos del juego "El muro" | _pendiente_ | _pendiente_ | _pendiente_ |
| Bolsa deportiva (GLB) | `public/models/bag.glb`: maletines (sin logos de la marca original) | _pendiente_ | _pendiente_ | _pendiente_ |
| Termo (GLB) | `public/models/bottle.glb`: termo (sin logos ni textos de la marca original) | _pendiente_ | _pendiente_ | _pendiente_ |
| Uniforme de fútbol (camiseta, pantaloneta, medias; OBJ de CLO) | `public/models/kit.glb`: camisetas, pantalonetas y medias (solo la malla; sin texturas ni logos originales) | _pendiente_ | _pendiente_ | _pendiente_ |
| Tenis de baloncesto (.blend) | `public/models/sneaker.glb`: botas de baloncesto (sin costuras ni logo original) | _pendiente_ | _pendiente_ | _pendiente_ |
| African Football Soccer Player Male (OBJ + texturas) | `public/models/player.glb`: arquero y delantero de los minijuegos | _pendiente_ | _pendiente_ | _pendiente_ |

> Procesamiento:
> - `scripts/models/build-boot.mjs`: pie derecho, malla simplificada, texturas UDIM convertidas, máscaras para recolorear.
> - `scripts/models/build-props.mjs`: balones, guantes, bolso y termo; simplificación, máscaras de color y borrado de logos.
> - `scripts/models/build-kit.mjs`: uniforme; simplificación, orientación, UV planas frente/espalda para pintar diseños.
> - `scripts/models/blender/sneaker.py` + `build-sneaker.mjs`: tenis; exportado con Blender sin hilos de costura, materiales por zona.
> - `scripts/models/build-player.mjs`: esqueleto generado a partir de los grupos del OBJ, pesos por articulación, ropa recoloreable.
