# Animaciones y escenas 3D

## Requirements

### Requirement: Coreografía de entrada
Los elementos marcados con `data-hero`, `data-split`, `data-reveal` y `data-stagger` SHALL entrar con GSAP (SplitText por líneas, olas con pausas que se acortan).
Si el director no arranca en 4 s, una animación CSS de respaldo los muestra.

### Requirement: Escenas ligadas al scroll
La home SHALL tener el balón que rueda con el scroll, el guayo que se desarma con etiquetas en carriles y la línea de tiempo de camisetas, adaptados a celular.

### Requirement: Reducir movimiento
Con `prefers-reduced-motion: reduce` nada se oculta ni se anima; las partículas de los juegos tampoco se disparan.
