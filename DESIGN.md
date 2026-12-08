---
name: D'Katty Restaurant
description: Carta del cliente por QR que se siente como sentarse bajo la pérgola del local; pantallas del personal en madera oscura.
colors:
  fronda: "#16261a"
  fronda-alta: "#1e3323"
  hoja: "#a9c76a"
  miel: "#d39a4f"
  miel-clara: "#e2ae66"
  crema-logo: "#f2d08c"
  terracota: "#b5432c"
  terracota-oscura: "#9a3622"
  luz: "#fbf3e2"
  night: "#131209"
  deep: "#1a160f"
  panel: "#221d15e6"
  raised: "#2e271c"
  line: "#3b3225"
  wood: "#a0743f"
  cream: "#f3e9d8"
  brand-500: "#d42a43"
  brand-600: "#bf2139"
typography:
  display:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.25
  headline:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1.25
  title:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  caption:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
  staff-display:
    fontFamily: "Bebas Neue, sans-serif"
    fontWeight: 400
  staff-body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
rounded:
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  panel: "32px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
components:
  button-miel:
    backgroundColor: "{colors.miel}"
    textColor: "{colors.fronda}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "12px 16px 12px 24px"
    height: "48px"
  button-miel-hover:
    backgroundColor: "{colors.miel-clara}"
    textColor: "{colors.fronda}"
  button-mesero:
    backgroundColor: "{colors.terracota}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "16px"
    height: "56px"
  button-mesero-hover:
    backgroundColor: "{colors.terracota-oscura}"
  button-mesero-avisado:
    backgroundColor: "{colors.hoja}"
    textColor: "{colors.fronda}"
  button-flecha:
    backgroundColor: "{colors.luz}"
    textColor: "{colors.fronda}"
    rounded: "{rounded.full}"
    size: "56px"
  chip-precio:
    backgroundColor: "{colors.miel}"
    textColor: "{colors.fronda}"
    typography: "{typography.headline}"
    rounded: "{rounded.2xl}"
    padding: "8px 16px"
  pagina-categoria:
    backgroundColor: "{colors.fronda}"
    textColor: "{colors.luz}"
    height: "100dvh"
  sheet-carta:
    backgroundColor: "{colors.fronda-alta}"
    textColor: "{colors.luz}"
    rounded: "{rounded.3xl}"
    padding: "24px"
  panel-plato:
    backgroundColor: "{colors.fronda}"
    textColor: "{colors.luz}"
    rounded: "{rounded.panel}"
    padding: "32px 24px"
---

# Design System: D'Katty Restaurant

## Overview

**Creative North Star: "Bajo la pérgola"**

La carta del cliente es el patio de D'Katty puesto en el celular: una foto real del patio llena el fondo, la sombra del follaje la oscurece desde abajo para poder leer, y encima viven la madera de pino color miel y la terracota de las paredes pintadas. No es una app de delivery con tarjetas blancas ni el rústico oscuro de madera genérica; es un lugar al aire libre, verde y cálido, con comida casera a la vista.

La densidad es baja y táctil: un tipo de comida por pantalla, un plato por pantalla, un solo botón fijo abajo para llamar al mesero. El nombre de cada plato va en una serif cálida en tipo oración; todo lo demás, lo que se lee, en una sans clara. La fotografía real (del patio y de los platos) es la superficie; los paneles son sombra de follaje sobre la foto. El movimiento es parte del lugar: el logo se enciende como el letrero de la entrada, la foto del patio se corre al deslizar como girar la cabeza, y pasan manchas de sol entre las hojas. Con movimiento reducido todo eso se apaga.

Las pantallas del personal (mesero, cocina, caja, admin) usan otra paleta, más antigua y operativa: madera oscura, rojo de marca y Bebas Neue. Este documento la registra tal cual, como sistema aparte; no se mezcla con la carta ni se rediseña aquí.

**Key Characteristics:**
- Fondo de sombra de follaje (fronda), nunca negro ni crema.
- Miel para precios y para la acción de avanzar; terracota solo para llamar al mesero; hoja solo para estados vivos.
- Young Serif para nombres (de plato, de tipo de comida, de pantalla); Figtree para todo lo que se lee.
- Fotografía real a sangre; paneles de follaje sobre la foto.
- Curvas suaves de madera gastada (24px en tarjetas, píldoras en botones).
- Movimiento ambiental con la curva ease-soft, apagado con prefers-reduced-motion.

## Colors

Paleta de un patio a la sombra: verdes profundos de follaje como suelo, madera miel y terracota como acentos, y una luz cálida para el texto.

### Primary
- **Pino Miel** (miel): la madera de la pérgola. Lleva los precios (chip de precio del plato, "desde $" en cada tarjeta, nombre del grupo de opciones), el botón "Desliza para ver la carta", el botón "Reintentar", la barra de avance del carrusel y el botón "Ver los platos". Texto encima siempre en fronda.
- **Miel Clara** (miel-clara): solo el hover de los botones miel.

### Secondary
- **Terracota de Pared** (terracota): la pared pintada del local. Exclusiva del botón fijo "Llamar mesero" y de los círculos de ícono en el panel "¿Qué necesitas?". Texto encima en blanco.
- **Terracota Honda** (terracota-oscura): hover del botón del mesero.

### Tertiary
- **Hoja al Sol** (hoja): estados vivos. El botón del mesero cambia a hoja cuando ya está avisado o en camino; el ícono de confirmación del aviso flotante es hoja.

### Neutral
- **Sombra de Fronda** (fronda): el suelo de toda la carta. Fondo de la página, del carrusel de platos y del panel de información del plato; color del degradado de follaje sobre las fotos; texto sobre miel y hoja; offset del anillo de foco.
- **Fronda Alta** (fronda-alta): una capa arriba de fronda. Panel deslizable (Sheet en tono carta), aviso flotante, tarjeta de estado (error o carta vacía), esqueletos de carga y tarjeta de tipo de comida sin foto.
- **Luz de Patio** (luz): todo el texto de la carta, en opacidades: 100% títulos, 85% texto de bienvenida y opciones, 75-80% texto secundario, 70% notas; 10% para los bordes finos (ring) de tarjetas y paneles; 90-95% para los círculos de flecha.

### Paleta del personal (sistema operativo, aparte)
Las pantallas de mesero, cocina, caja y admin usan los tokens anteriores, sin cambios: **night** (fondo del body), **deep**, **panel** (tarjetas, translúcido), **raised** (botón claro, inputs), **line** (bordes), **wood**, **cream**, y el rojo de marca **brand-500 / brand-600** (botón primario, foco por defecto). Sobre el body va la foto del local (`fondo-local.webp`) al 12%. Esta paleta sirve a la rapidez del personal y no se usa en la carta del cliente.

### Named Rules
**La Regla del Suelo de Follaje.** El fondo de la carta es fronda o una foto bajo sombra de fronda. Nunca negro, nunca crema, nunca blanco.

**La Regla de un Color por Trabajo.** Miel es precio y avance; terracota es el mesero; hoja es "ya está pasando". Un color no toma el trabajo de otro.

**La Regla de las Dos Paletas.** Lo que ve el cliente usa la paleta de la pérgola; lo que usa el personal, la de madera oscura. No se cruzan tokens entre una y otra.

## Typography

**Display Font:** Young Serif (con Georgia, serif), solo peso 400
**Body Font:** Figtree (con system-ui, sans-serif)

**Character:** Una serif redonda y cálida, como letrero pintado a mano en madera, para los nombres; una sans humanista y abierta para leer a la luz del día.

### Hierarchy
- **Display** (Young Serif 400, 2.25rem, interlineado ajustado): "Bienvenido" (3rem en la bienvenida), "Nuestra carta" y el nombre del plato en su pantalla (máximo 2 líneas).
- **Headline** (Young Serif 400, 1.875rem): nombre del tipo de comida en su tarjeta y en la tarjeta del almuerzo; cifra del chip de precio del plato.
- **Title** (Young Serif 400, 1.5rem): título del panel deslizable, nombre del tipo de comida arriba del carrusel, precio del almuerzo.
- **Body** (Figtree 400, 1rem, `text-wrap: pretty`): texto de bienvenida (máx. ~20rem de ancho).
- **Body pequeño** (Figtree 400, 0.875rem): descripciones de plato (máx. 3 líneas), ayudas y textos secundarios; Figtree 500 y 600 a 0.875rem para avisos y el pie de la tarjeta del almuerzo.
- **Label** (Figtree 600, 1rem): texto de botones.
- **Caption** (Figtree 600, 0.75rem): nombres de grupo del almuerzo (Sopa, Segundo). Figtree 400 a 0.875rem para "N platos · desde $" y la línea "Lleva:".

La escala de Figtree está codificada como utilidades de estilo de texto: heading-1 a heading-6, title-1 a title-4, body-1 a body-6, button-lg/md/sm y caption-1 a caption-5. Los precios usan cifras tabulares.

### Named Rules
**La Regla del Nombre en Serif.** Young Serif es para nombres: de plato, de tipo de comida, de pantalla y precios destacados. Siempre en tipo oración, nunca en mayúsculas, nunca en texto corrido.

**La Regla de Leer al Sol.** El texto de lectura es Figtree a 14px o más sobre fronda o fronda-alta; luz nunca baja de 70% en texto.

## Layout

La carta es una sola pantalla fija (sin desplazamiento del documento) con un paginador horizontal de dos páginas con snap: la bienvenida y la carta. La foto del patio mide 125% del ancho y se desplaza hasta -20% según el avance del deslizamiento (variable `--deslizado` de 0 a 1), mientras la sombra del follaje se espesa y las manchas de sol se apagan.

- **Bienvenida:** columna centrada, logo en el tercio superior, aire generoso entre bloques (32px logo-saludo, 40px antes del botón) y 144px libres abajo para el botón del mesero.
- **Carta:** una pantalla por tipo de comida en un carrusel horizontal con imán (snap); el contenido va abajo, en una columna de máximo 32rem (max-w-lg) con 24px de margen lateral, sobre el botón del mesero.
- **Carrusel de platos:** un plato por pantalla con snap horizontal. La foto llena todo lo que queda arriba; el panel de información mide lo que mide su texto (máximo 21rem) y se monta 32px sobre la foto. Arriba, barra de avance segmentada, botón volver a la izquierda y el nombre del tipo de comida centrado; flechas laterales a 38% de alto.
- **Botón del mesero:** fijo abajo, ancho completo hasta 32rem, respetando el área segura del celular.

El ritmo de espaciado es de 4px (12, 16, 20, 24, 32, 40). El único punto de quiebre usado es 640px, para agrandar el logo de la bienvenida. Todo es simétrico y centrado.

## Elevation & Depth

La profundidad viene de capas de luz y sombra sobre una foto, no de tarjetas flotando sobre un plano. La foto del patio está al fondo; encima, la sombra del follaje (un degradado de fronda que oscurece desde abajo y un velo radial arriba); encima, las manchas de sol en modo soft-light. Los paneles se separan con un borde fino de luz al 10% y un cambio de tono (fronda a fronda-alta). Las sombras son ambientales y suaves, siempre negras con dispersión negativa, solo en lo que flota sobre la foto: botones, chips de precio, la tarjeta del almuerzo y el aviso.

### Shadow Vocabulary
- **Flote de botón** (`box-shadow: 0 10px 30px -8px rgba(0,0,0,0.6)`): botón "Desliza para ver la carta".
- **Flote del timbre** (`box-shadow: 0 12px 32px -10px rgba(0,0,0,0.7)`): botón fijo del mesero.
- **Flote de flecha / precio** (`box-shadow: 0 10px 28px -8px rgba(0,0,0,0.7)` y `0 10px 24px -8px rgba(0,0,0,0.7)`): flechas del carrusel y chip de precio del plato.
- **Peso del almuerzo** (`box-shadow: 0 16px 40px -16px rgba(0,0,0,0.8)`): tarjeta del almuerzo de hoy.

### Named Rules
**La Regla de la Sombra del Follaje.** Todo texto sobre foto va sobre un degradado de fronda desde abajo (de fronda sólido a transparente). Nunca texto directo sobre una foto sin sombra.

## Shapes

Curvas suaves como madera gastada. Las tarjetas de tipo de comida, la del almuerzo, la tarjeta de estado y los esqueletos usan 24px; el panel del plato abre con 32px arriba; los chips de precio 16px; los botones, el aviso y las flechas son píldoras o círculos completos. El panel deslizable redondea solo arriba (24px). Las fotos se recortan dentro de su forma (object-cover), nunca se estiran. El logo es la única silueta propia: el logo real limpio, en un solo crema dorado.

## Components

### Buttons
Redondos, grandes y fáciles de tocar con el pulgar; se hunden un poco al presionar.
- **Shape:** píldora completa (9999px); mínimo 44px de alto, 48-56px en las acciones principales.
- **Miel (avanzar):** fondo miel, texto fronda, Figtree 600; "Desliza para ver la carta" lleva una flecha que empuja hacia la derecha.
- **Mesero:** fondo terracota, texto blanco, ícono de campana; ancho completo, fijo abajo. Avisado o en camino: fondo hoja, texto fronda, ícono de persona caminando.
- **Flecha (carrusel):** círculo de 56px en luz al 95% con flecha fronda; el izquierdo es la misma flecha volteada. Volver: círculo de 48px de fronda al 70% con desenfoque de fondo.
- **Hover / Focus:** transición de 300ms con ease-soft; miel pasa a miel-clara, terracota a terracota-oscura, los círculos de luz pasan a miel. Presionado: escala 0.98. Foco de teclado: anillo de 2px en miel con separación en fronda (dentro de `.carta`).

### Chips
- **Precio:** bloque de miel con 16px de curva, cifra en Young Serif tabular y texto fronda, montado sobre el borde del panel del plato. 

### Cards / Containers
- **Tipo de comida (una pantalla por tipo):** después de la bienvenida, cada tipo de comida ocupa la pantalla entera y se pasa deslizando a los lados (o con las flechas circulares). Foto de portada (de la categoría o del primer plato con foto) a pantalla completa bajo un degradado de fronda desde abajo; sin foto, se ve el patio oscurecido con el logo dorado al 20%. Abajo: nombre en Young Serif 3rem, "N platos · desde $" con el precio en miel y el botón miel "Ver los platos" a todo el ancho. Arriba, "Nuestra carta" y puntos de avance (el actual alargado en miel).
- **Almuerzo de hoy:** cuando está publicado va primero; su pantalla se titula "Almuerzo de hoy" y suma un panel de fronda al 70% con desenfoque que escribe la sopa y el segundo (o "se acabó por hoy").
- **Estado (error / vacía):** fronda-alta al 80%, 24px de curva, borde luz al 10%, contenido centrado.
- **Carga:** bloques de 144px en fronda-alta al 70% con pulso.

### Navigation
- **Paginador de la carta:** deslizamiento horizontal con snap, sin barra visible; la página oculta queda fuera del orden de tabulación.
- **Carrusel de platos:** barra de avance de segmentos de 4px (miel los vistos, luz al 30% los que faltan); el botón "atrás" del celular cierra el carrusel y vuelve a la carta.

### Panel deslizable (Sheet, tono carta)
Sube desde abajo sobre un velo negro al 60%. Tono `carta`: fondo fronda-alta, texto luz en Figtree, borde luz al 10%, asa de luz al 20%, título en Young Serif 1.5rem, botón cerrar circular de 40px. El tono `staff` del mismo componente conserva panel, raised y line para el personal. Las opciones del panel de ayuda son filas de 64px con un círculo terracota de 44px con el ícono.

### Letrero (logo encendido)
El logo real va en `public/logo-dkatty-dorado.webp`: el original limpio (sin las manchas semitransparentes que dejó el recorte), agrandado al triple y pintado en un solo crema dorado (crema-logo, #f2d08c), sin degradado ni brillo. Para la bienvenida está partido en dos capas que calzan exacto: `logo-cuerpo.webp` (letras) y `logo-gorro.webp` (el gorro de chef). Es lo más grande de la pantalla (hasta 88% del ancho, máximo 30rem), sobre un velo radial de fronda. La bienvenida no muestra el número de mesa: el QR ya lo sabe y al cliente no le importa. El mismo logo, como silueta al 20-50%, marca los espacios sin foto.

**Entrada de la bienvenida** (una sola vez, unos 2.5 s): la cámara entra al patio (la foto pasa de 118% a 100% y de 35% a 100% de opacidad en 2.8 s); el logo se escribe solo de izquierda a derecha (máscara que avanza, 1.5 s desde 0.25 s); el gorro cae girando un poco y se asienta sobre la D con un rebote corto (0.85 s desde 1.35 s); "Bienvenido" aparece letra por letra (45 ms entre letras desde 1.85 s, subiendo y saliendo de un desenfoque); el texto y el botón llegan a los 2.25 y 2.4 s. Con movimiento reducido todo aparece de una vez con un fundido de 300 ms.

### Plato a pantalla completa
La foto real del plato llena todo lo de arriba y aparece con un fundido de 500ms al cargar. Abajo, el panel de fronda con el chip de precio, el nombre (máx. 2 líneas), las opciones del día o presas que quedan con su recargo (nombre del grupo en miel), la descripción (máx. 3 líneas) y "Lleva:". Sin foto: el patio desenfocado al 60% con el letrero apagado al 50%. Sin descripción ni ingredientes: "Pregúntale al mesero cómo viene este plato."

## Do's and Don'ts

### Do:
- **Do** usar fronda (o la foto bajo sombra de fronda) como suelo de toda pantalla que vea el cliente.
- **Do** poner los precios en miel con cifras tabulares, y en Young Serif cuando el precio es el protagonista.
- **Do** reservar terracota para llamar al mesero y hoja para los estados "avisado" o "en camino".
- **Do** usar fotografía real del local y de los platos; la foto del patio actual (`public/ambiente/patio.webp`, de Unsplash) es temporal y se reemplaza por la del patio de D'Katty.
- **Do** usar ease-soft (`cubic-bezier(0.22, 1, 0.36, 1)`) en todas las transiciones, y dar a cada animación su versión con prefers-reduced-motion (sin desplazamiento, sin manchas de sol, fundidos de 300ms).
- **Do** usar íconos de Phosphor, en negrita para flechas y rellenos para campana y confirmación.
- **Do** mostrar un espacio sin foto como algo terminado: follaje y el letrero apagado.

### Don't:
- **Don't** usar fondos negros, crema o tarjetas blancas en la carta del cliente.
- **Don't** usar los tokens del personal (night, panel, raised, line, wood, cream, brand-500) ni Bebas Neue en la carta, ni los de la carta en las pantallas del personal.
- **Don't** escribir los nombres de plato en mayúsculas ni usar Young Serif para texto corrido.
- **Don't** poner texto directo sobre una foto sin la sombra del follaje.
- **Don't** usar emojis, ilustraciones ni dibujos; el único gráfico propio es el logo real.
- **Don't** inventar fotos, platos, precios, descripciones ni reseñas para llenar espacios.
