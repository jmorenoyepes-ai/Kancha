# Hero: la pierna entra a pisar el balón y la patada va más lenta

## Por qué
El guayo aparecía de golpe encima del balón, flotando mientras el balón caía, y el balón seguía girando bajo la suela.
La patada saltaba con cada movimiento del scroll y la capellada y la media se veían artificiales de cerca.

## Qué cambia
- Entrada: primero cae el balón; cuando se asienta, la pierna baja desde arriba del cuadro con la rodilla doblada y apoya
  la suela en 2,6 s con frenado fuerte. Con "reducir movimiento" la pierna ya está apoyada, sin entrada.
- El balón deja de girar cuando el pie lo pisa y se inclina menos con el puntero.
- La patada usa el scroll suavizado (con inercia) y se reparte en más recorrido: impulso 0–0,13, golpe 0,13–0,19
  (el balón arranca en 0,19), remate 0,19–0,46.
- El guayo proyecta sombra sobre el balón; la capellada pierde el moteado del sombreado horneado (`uShade` en
  `recolorMaterial`, que vale 1 por defecto, así que los renders de producto no cambian).
- La media tiene un canalé redondeado con grano de punto en vez de rayas duras.
