# Catálogo

## Purpose
Mostrar y filtrar los productos con imágenes 3D pre-renderizadas y un visor 3D en el detalle.

## Requirements

### Requirement: Filtros de la tienda
La tienda SHALL filtrar por categoría, deporte, línea, talla, precio, ofertas y texto, combinables y reflejados en la URL.

#### Scenario: Filtrar por talla
- **WHEN** el usuario elige la talla M
- **THEN** solo aparecen productos con una variante M y la URL incluye `talla=M`
- **AND** las tallas ofrecidas salen de las variantes reales de la base de datos

### Requirement: Contador real
Todo "Ver los N productos" SHALL calcularse desde la base de datos.

### Requirement: Imagen de producto
Cada producto SHALL mostrar un render WebP pre-generado (`public/renders`) y, si falta, renderizarlo en el navegador y guardarlo en IndexedDB; si el render falla, se muestra un respaldo, nunca una tarjeta vacía.

### Requirement: Detalle con stock
La ficha SHALL mostrar tallas con stock, otros colores, reseñas y la guía de tallas; una talla agotada no se puede elegir.

#### Scenario: Producto inexistente
- **WHEN** se abre `/producto/no-existe`
- **THEN** responde 404
