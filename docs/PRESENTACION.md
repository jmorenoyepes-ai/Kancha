# KANCHA: guía para exponer el proyecto

Web en producción: **https://kancha-iota.vercel.app**

KANCHA es una tienda en línea de fútbol de una marca ficticia colombiana. Además de lo que tiene
cualquier e-commerce (catálogo, carrito, pagos, cuentas, panel de administración), trae tres cosas que la
diferencian:

1. **Productos en 3D:** se pueden girar en el navegador, y la camiseta se diseña en vivo.
2. **Dos minijuegos en 3D** que regalan cupones de descuento reales.
3. **Una home con animaciones ligadas al scroll**, como la web de una marca grande.

Ya tiene además una **API pública** pensada para la app móvil (APK), que va en un proyecto aparte.

---

## 1. Arquitectura en una imagen

```
 Navegador (React 19)                         Servidor (Next.js 16 en Vercel)              Base de datos
 ─────────────────────                        ───────────────────────────────              ─────────────
 Páginas (Server Components) ◄─── HTML ────── App Router: renderiza en el servidor  ◄────►  PostgreSQL
 Componentes cliente:                         Route Handlers /api/*  (JSON)                 (Supabase)
   · Three.js / React Three Fiber (3D)        · Zod valida cada petición                    vía Prisma ORM
   · GSAP + Lenis (animaciones, scroll)       · JWT (jose) para sesiones
   · Zustand (carrito en localStorage)        · Prisma: consultas y transacciones
   · WebAudio (sonido sintetizado)            · /api/v1/* : API pública para la app móvil
```

- **Renderizado híbrido:**
  - Las páginas se generan en el servidor (*Server Components*): llegan rápido y Google las indexa.
  - Las partes interactivas (3D, carrito, formularios, juegos) son *Client Components* que se "hidratan" en el navegador.
- **Monolito modular:** la web y su API viven en el mismo proyecto Next.js. La lógica compartida está en `src/lib/`
  (reglas de juegos, validaciones, precios) y la usan por igual el navegador, el servidor y las pruebas.

---

## 2. Tecnologías y para qué sirve cada una

| Tecnología | Nombre técnico / rol | Para qué la usamos |
|---|---|---|
| **Next.js 16** | Framework *full-stack* de React (App Router) | Páginas, rutas de API, optimización de imágenes y fuentes, SEO |
| **React 19** | Librería de interfaces por componentes | Toda la interfaz |
| **TypeScript** | JavaScript con tipos estáticos | Detecta errores antes de ejecutar |
| **Tailwind CSS 4** | CSS de utilidades | Estilos y diseño responsive |
| **Three.js** | Motor 3D sobre WebGL | Productos, escenas de la home, juegos |
| **React Three Fiber (R3F)** | *Renderer* de React para Three.js | Escribir escenas 3D como componentes |
| **drei** | Utilidades para R3F | Controles de órbita, sombras de contacto, cargadores |
| **GSAP** (ScrollTrigger, SplitText) | Motor de animación por línea de tiempo | Animaciones de entrada y ligadas al scroll |
| **Lenis** | *Smooth scroll* (scroll con inercia) | Desplazamiento suave de toda la página |
| **Motion** | Animación declarativa en React | Microinteracciones (carrito, modales) |
| **Zustand** | Gestor de estado global | Carrito y preferencia de sonido, guardados en localStorage |
| **Zod** | Validación de esquemas | Valida formularios y peticiones con el mismo esquema en cliente y servidor |
| **Prisma 6** | ORM (mapeo objeto-relacional) | Modelo de datos y consultas tipadas a PostgreSQL |
| **PostgreSQL** | Base de datos relacional | Usuarios, productos, variantes, pedidos, cupones, reseñas… (15 tablas) |
| **jose** | JSON Web Tokens (JWT) | Sesiones firmadas (HS256) y tokens de partida de los juegos |
| **bcryptjs** | *Hash* de contraseñas | Las contraseñas nunca se guardan en texto plano |
| **sonner** | *Toasts* (avisos flotantes) | Mensajes de éxito o error |
| **qrcode** | Generador de QR en SVG | QR de descarga del APK en `/app` |
| **Vitest** | *Framework* de pruebas unitarias | 21 pruebas automáticas |
| **gltf-transform + meshoptimizer** | Procesamiento de modelos 3D | Simplificar, comprimir y preparar los modelos |
| **Blender** (modo sin interfaz) | Software 3D por *script* de Python | Convertir el tenis de baloncesto |
| **Docker Compose** | Contenedores | Levantar web + base de datos con un comando |
| **Vercel + Supabase** | *Hosting serverless* + Postgres administrado | Producción; cada `git push` despliega solo |

Tipografías (con `next/font`): **Big Shoulders** (titulares), **Instrument Serif** (acentos en itálica) y **Manrope** (texto).

---

## 3. El 3D de los productos

### De dónde salen los modelos
- **Modelos reales en formato glTF/GLB:** guayo, balones, guantes, maletín, termo, uniforme, tenis de baloncesto
  y un jugador con esqueleto.
- **Proceso de optimización** (`scripts/models/`):
  - Malla simplificada con *mesh decimation* de meshoptimizer.
  - Vértices soldados (*weld*) y datos duplicados quitados (*dedup*).
  - Atributos cuantizados (*quantization*) y compresión **EXT_meshopt_compression**.
  - Resultado: un modelo pesa entre 0,4 y 0,8 MB.
- **Blender sin interfaz** (`blender --background --python`): convirtió el tenis y le quitó los hilos de costura,
  que eran millones de polígonos.

### Cómo se pintan
- **Texturas procedurales en canvas:** cada diseño se dibuja en un `<canvas>` 2D (patrón, escudo, nombre, número)
  y se aplica al modelo como `CanvasTexture`. Así una sola malla sirve para todas las camisetas del catálogo.
- **Mapeo UV por proyección plana:** al uniforme le generamos coordenadas UV de frente y de espalda para que el
  dibujo caiga en su sitio.
- **Máscaras de color:** el guayo y los guantes se recolorean por zonas (capellada, suela, franja) sin texturas nuevas.
- **Materiales PBR** (*Physically Based Rendering*: `MeshStandardMaterial` / `MeshPhysicalMaterial`):
  rugosidad, metalicidad y brillo de tela.
- **Iluminación por imagen (IBL):** un entorno de estudio (`RoomEnvironment` + PMREM) da reflejos realistas sin
  descargar un HDRI. En el visor se suman **sombras de contacto** (*ContactShadows*).

### Rendimiento
- **Renders pre-generados:** las fotos del catálogo son imágenes WebP renderizadas una vez desde el 3D
  (`public/renders`). Si falta alguna, el navegador la renderiza con un *renderer offscreen* y la guarda en
  **IndexedDB**, con una clave de versión para invalidar la caché cuando cambia el modelo.
- **DPR limitado** (resolución máxima 1,75×), **carga diferida** de los juegos (`dynamic import`) y liberación de
  memoria de GPU (`dispose`).

### Personalizador de camisetas
- **Opciones:** color principal, color del patrón, cuello y puños, color de impresión, 8 patrones,
  y estilo del número (moderno, clásico o con contorno).
- **Color de impresión automático:** si el usuario no elige, se calcula por **contraste de luminancia** para que el
  número se lea sobre cualquier fondo.
- **Diseño en la URL:** el diseño se codifica en la dirección para compartirlo.
- **Validación:** el mismo esquema Zod revisa el diseño antes de crear el pedido.

---

## 4. Animaciones de la web

| Efecto | Nombre técnico | Dónde |
|---|---|---|
| El balón rueda al bajar | **Scroll-driven animation** con *scrubbing* (la animación avanza con el scroll) + rotación según la distancia recorrida | Hero de la home |
| El guayo se desarma en piezas con etiquetas | **Exploded view** animada con ScrollTrigger; etiquetas en "carriles" para que no se monten | Home |
| Línea de tiempo de camisetas | Escena 3D ligada al scroll | Home |
| Titulares que suben línea por línea | **Line reveal / mask reveal** con SplitText | Toda la web |
| Grillas que entran como ola | **Stagger** (entrada escalonada) con pausas que se acortan | Tienda, secciones |
| Entrada del hero al cargar | **Timeline** de GSAP coordinada (*choreography*) | Cada página |
| Fondo que se mueve más lento | **Parallax** | Secciones decorativas |
| Scroll suave | **Smooth scroll / inercia** con Lenis | Toda la web |
| Tarjetas que se elevan, botones que se hunden | **Microinteracciones** (*hover lift*, *press state*) | Botones y tarjetas |

- **Curva de aceleración:** `expo.out`, que arranca rápido y frena suave.
- **Accesibilidad:** con `prefers-reduced-motion` (ajuste del sistema para reducir movimiento) no se oculta ni se
  anima nada.
- **Respaldo en CSS:** si el JavaScript de las animaciones no llega, una animación CSS muestra todo a los 4 segundos.

---

## 5. Los juegos

Los dos juegos corren en 3D con React Three Fiber, en un estadio nocturno.

### Racha de penaltis (5 goles seguidos = 10 % de descuento)
- **Apuntar y cargar:**
  - Se apunta con **raycasting**: un rayo desde la cámara, a través del puntero o el dedo, que corta el plano de la portería.
  - Mantener presionado carga la potencia; la barra **oscila** (función coseno), así que soltar en el punto justo es parte del reto.
- **Trayectoria del balón:** **interpolación lineal** entre el punto penal y el destino, más una **curva senoidal**
  para el efecto y la parábola. El balón **rueda según la distancia recorrida**, con rotaciones por cuaterniones.
- **IA del arquero:**
  - A veces "lee" el tiro, con una probabilidad que sube con tu racha.
  - Si no lo lee, se lanza a una zona elegida por **selección aleatoria ponderada** según tu historial de tiros:
    **aprende hacia dónde pateas**.
  - Tiene un pequeño **tiempo de reacción**.
- **Detección del resultado:** gol, atajada, palo, afuera o "a las nubes", por **geometría de colisión** simple
  (distancia entre balón y guantes, límites del arco).
- **Fases del tiro:** **máquina de estados** con la secuencia Apunta → Carga → Remate → Resultado, que también se
  muestra en el HUD.

### El muro (15 atajadas antes de 3 goles = 12 % de descuento)
- **Control:** los guantes siguen el ratón o el dedo, también por raycasting.
- **Remates:** un delantero con **esqueleto animado** patea con curva y bote engañoso.
- **Dificultad progresiva:** cada remate es más rápido y con más efecto.

### Efectos visuales de los dos juegos
- **Bucle de juego** (*game loop*) con `useFrame`: se actualiza en cada fotograma usando el **delta time**, para que
  la velocidad sea igual en cualquier pantalla.
- **Personajes con esqueleto y poses:** el arquero y el delantero son mallas con huesos (*skinned mesh*). Las poses se
  mezclan por interpolación (*pose blending*): parado, listo, estirada, remate.
- **Red que se infla con el gol:** **deformación de vértices** en tiempo real con un **oscilador amortiguado**
  (inflado rápido y rebote que se apaga).
- **Sistema de partículas:** pasto que salta al patear y chispas al atajar. Es un *object pool* de 160 partículas
  que se reciclan, sin crear objetos nuevos por fotograma.
- **Temblor de cámara** (*camera shake*) en goles y palos.
- **Público:** con **instanciado** (`InstancedMesh`: miles de figuras en una sola llamada de dibujo).
- **Vallas LED:** texto animado sobre una textura en canvas.
- **Reflectores:** con luces *spot*.
- **Sonido sintetizado** con **Web Audio API**: patada, silbato, público. No usa archivos de audio y solo suena si
  el usuario lo activa.
- **Cámara adaptable:** en celular vertical la cámara se aleja calculando el **campo de visión** (*FOV*) según el
  ancho de la pantalla, para que se vea toda la portería.

### Anti-trampa (en el servidor)
1. Al empezar, el servidor entrega un **token de partida firmado** (JWT) con la hora de inicio y un id único.
2. Al terminar se envía el puntaje. El servidor **rechaza** un puntaje imposible para el tiempo jugado (hay un mínimo
   de milisegundos por gol o atajada) y un token **reutilizado** (id único en la base).
3. El cupón es personal, de un solo uso, con compra mínima, vence en 7 días y hay máximo uno por juego cada 24 horas.

---

## 6. Tienda, pagos y seguridad

- **Catálogo:**
  - Filtros combinables (categoría, deporte, línea, talla, precio, ofertas, búsqueda) guardados en la URL.
  - Tallas sacadas de las variantes reales con su stock.
- **Carrito:** persistente en el navegador. El **precio se recalcula en el servidor**; nunca se confía en el total
  que manda el cliente.
- **Pasarela de pago simulada:**
  - Tarjeta, con validación por **algoritmo de Luhn**, vencimiento y CVC.
  - PSE, Nequi y contra entrega.
  - Hay tarjetas de prueba que se aprueban y otras que se rechazan.
- **Transacción en la base:** el pedido y el descuento de stock ocurren juntos o no ocurren (**transacción ACID**).
- **Seguridad:**
  - Contraseñas con *hash* bcrypt.
  - Sesión en cookie *httpOnly* con JWT. El rol de administrador se relee de la base en cada petición.
  - **Limitación de intentos** (*rate limiting*) por IP en login, registro, contacto, newsletter y checkout.
  - Enlaces de pedido firmados con **HMAC** para consultar sin cuenta.
  - Validación de toda entrada con Zod.
  - En producción la app no arranca sin un secreto de sesión.
- **Panel de administración:**
  - Productos (precio, stock, alta con listas cerradas) y pedidos (cambio de estado).
  - Pedidos de clubes, cupones con vencimiento, mensajes (marcar respondido) y drops.
- **Extras:**
  - Uniformes para clubes con precio por volumen.
  - Drops con cuenta regresiva y lista de espera.
  - Álbum de cromos coleccionables.
  - Reseñas solo de quien compró.
  - Favoritos.
  - SEO con `sitemap.xml`, `robots.txt` e imagen para redes (Open Graph).

---

## 7. Preparada para la app móvil

- **API REST pública versionada** en `/api/v1`:
  - Catálogo con paginación, detalle, categorías, juegos con ranking y datos de la versión del APK.
  - Responde en JSON con **CORS** habilitado.
- **Autenticación por token:** `POST /api/v1/auth/token` devuelve un JWT, y la app lo manda en el encabezado
  `Authorization: Bearer`. Todas las APIs de la web lo aceptan, así que la app puede comprar, ver cupones y jugar con
  la misma cuenta.
- **Página `/app`:** QR de descarga del APK, generado en el servidor como SVG.
- **Plan de la app:** `docs/APP-MOVIL.md`. Expo (React Native + TypeScript) reutilizando las reglas de los juegos,
  con gráficos más livianos.

---

## 8. Calidad y proceso

- **Pruebas automáticas (Vitest, 21):** cupones, validación del diseño, carrito y envío, precios de clubes, tarjeta y
  anti-trampa de los juegos (se prueba la ruta real con la base simulada, *mocking*).
- **Prueba de punta a punta:** 125 comprobaciones contra el servidor (todas las páginas, compra como invitado y con
  cuenta, tarjeta rechazada, stock, reseñas, juegos, pedido de club, panel admin, API móvil).
- **Desarrollo guiado por especificaciones (SDD) con OpenSpec:** cada capacidad está descrita en
  `openspec/specs/` con requisitos y escenarios del tipo "CUANDO… ENTONCES…".
- **Control de versiones:** Git y GitHub, un commit por cambio, despliegue continuo en Vercel.

---

## 9. Guion sugerido para la demo (8–10 minutos)

1. **Home (1 min):**
   - Bajar despacio: el balón rueda, los titulares suben por líneas, el guayo se desarma.
   - Mencionar *scroll-driven animation* y GSAP.
2. **Tienda y producto (1 min):** filtrar por talla y abrir un guayo. Girarlo en 3D y contar que es un GLB optimizado
   con materiales PBR.
3. **Personalizador (1,5 min):**
   - Cambiar colores, patrón y estilo del número, y escribir un nombre.
   - Contar lo de la textura en canvas, el contraste automático y la URL para compartir.
4. **Juego de penaltis (2 min):**
   - Jugar y explicar el raycasting, la IA que aprende, la red que se infla y las partículas.
   - Mostrar el cupón ganado, o el mensaje anti-trampa si se intenta hacer trampa.
5. **Compra (1,5 min):** carrito, checkout con la tarjeta `4242 4242 4242 4242`, pedido creado y stock descontado.
   Probar `4000 0000 0000 0002` para ver un rechazo.
6. **Admin (1 min):** entrar con `admin@kancha.test`, cambiar el estado del pedido, crear un cupón.
7. **App móvil (1 min):** abrir `/app`, mostrar el QR y la API en `/api/v1`.

**Cuentas de prueba:**

| Rol | Correo | Contraseña |
|---|---|---|
| Cliente | `hincha@kancha.test` | `kancha123` |
| Administrador | `admin@kancha.test` | `kancha123` |

---

## 10. Glosario rápido

- **WebGL:** API del navegador para dibujar 3D con la tarjeta gráfica.
- **glTF / GLB:** formato estándar de modelos 3D para la web (el "JPEG del 3D").
- **PBR:** materiales que imitan cómo la luz rebota en el mundo real.
- **UV:** coordenadas que dicen qué parte de la imagen va en cada parte del modelo.
- **Raycasting:** lanzar un rayo invisible para saber qué toca el puntero en la escena 3D.
- **Delta time:** tiempo transcurrido entre dos fotogramas.
- **Instancing:** dibujar muchas copias de un objeto en una sola llamada a la GPU.
- **Scrubbing:** animación cuyo avance lo controla el scroll y no el reloj.
- **Stagger:** animar varios elementos con un pequeño desfase entre uno y otro.
- **ORM:** capa que traduce tablas de la base de datos a objetos del código.
- **JWT:** token firmado que prueba quién eres sin consultar la base en cada página.
- **Hash / HMAC:** huella criptográfica. Con HMAC solo quien tiene la clave puede generarla.
- **Rate limiting:** límite de peticiones por tiempo para frenar ataques de fuerza bruta.
- **Transacción ACID:** grupo de operaciones en la base que se cumplen todas o ninguna.
- **CORS:** permiso para que otra aplicación (la app móvil) consuma la API.
- **Hidratación:** cuando React toma el HTML que llegó del servidor y le agrega la interactividad.
