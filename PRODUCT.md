# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Clientes del restaurante** que se sientan a la mesa y escanean el QR desde su propio celular, de cualquier marca y tamaño. Son familias (sobre todo fines de semana y feriados), trabajadores que vienen por el almuerzo del día entre semana, y turistas o gente de paso que no conoce la carta. Quieren ver qué hay, cuánto cuesta, pedir y llamar al mesero sin esperar.
- **Meseros** (2 en un día normal, 3 o 4 en un día lleno), sin mesas asignadas, que se coordinan entre ellos. Toman pedidos en el celular, de pie, con prisa y a veces con una mano. También preparan jugos y bebidas.
- **Cocina** (4 personas). Prefiere comandas impresas en papel, no una pantalla.
- **Caja**: la familia dueña (el dueño, Daniel, Doménica). Cobra en efectivo y por transferencia, divide cuentas y necesita cerrar caja.
- **Administrador**: mantiene la carta, las mesas con su QR y los usuarios del personal, y revisa las ventas. No cobra.

## Product Purpose

Sistema de pedidos y cobro del restaurante familiar D'Katty, en Ecuador, con precios en USD. Reemplaza la libreta de pedidos.

Problemas que resuelve hoy: la cocina olvida pedidos, se confunden de mesa y la mesera cree que pidió algo que no pidió. En caja no hay cierre, y se saca plata sin registrarla (quesero, gasolina, adelantos a empleados).

Hay éxito cuando todo el flujo funciona junto: el cliente ve y pide, el mesero y la cocina se coordinan sin errores, y la caja cobra y cierra con transparencia. Ninguna parte es secundaria. Si el mesero y la cocina no se coordinan, todo sale mal. La caja es indispensable para el cierre. La carta del cliente es lo que más uso tiene.

## Positioning

Un restaurante familiar de comida casera ecuatoriana, con asados (costilla, corvina, tilapia, concha), porciones bien servidas a buen precio, y un local de madera rodeado de naturaleza. El sistema está hecho a la medida de cómo trabaja esta familia, no es un POS genérico.

## Operating Context

- Atienden de 7:00 a 21:00. Los días más llenos son domingos, fines de semana, feriados y a veces lunes.
- Son 17 mesas, que pasarán a 19 (una en el barcito), con números fijos y todo en un solo piso. A veces juntan mesas para grupos.
- Tiempo normal de un plato: 10 a 15 min. Lleno, 20 a 25 min como máximo. Los asados tardan más.
- Cada mesa tiene un QR fijo. El cliente abre la carta en su celular, a veces con mala señal y con luz de día.
- La caja trabaja en una tablet o computadora, y la cocina recibe comandas impresas.
- No hay domicilio (se suspendió por las extorsiones). Sí hay para llevar, con un recargo de $0.25 por tarrina.
- La propina va directo al mesero, fuera del sistema.

## Capabilities and Constraints

Ya funciona:
- carta del cliente por QR
- llamar al mesero y pedir la cuenta
- toma de pedido del mesero
- pantalla de cocina
- cobro
- admin de carta, mesas con QR y usuarios con auditoría
- resumen de ventas

Stack: Next.js 16 y Supabase. La lógica y los precios se calculan en SQL, nunca se confía en el cliente.

La carta tiene:
- platos fijos, más un almuerzo con sopa que cambia a diario
- recargos (por ejemplo, "con moro" cuesta +$1)
- elección de presa en el seco de pollo y en el caldo de gallina (pierna, pospierna, rabadilla, ala), y las presas se acaban

Pendiente, sin decidir los detalles:
- en caja: calculadora de vuelto, dividir cuenta, movimientos de caja y cierre
- comanda impresa
- presas y modificadores
- juntar mesas
- PWA
- publicar en internet con dominio

## Brand Commitments

- Nombre: D'Katty. Logo en `web/public/logo-dkatty.webp` (y `.png`) y foto del local en `web/public/fondo-local.webp`.
- La carta del cliente transmite el local: un restaurante al aire libre, rodeado de vegetación y con madera, rústico y casero. Tiene vida y color de comida; nunca se ve apagada, hecha con IA ni con aspecto de software o SaaS. (Decidido con el usuario el 2026-12-07: estilo nuevo, pero del local; no atado a la madera oscura de antes.)
- Al escanear el QR, la carta abre con una animación del logo de D'Katty; luego el cliente desliza para ver las categorías.
- Se ve bien en todos los celulares, centrada y simétrica, y cuida los detalles.
- Sin emojis en la interfaz. Los íconos son de Phosphor.
- El panel del administrador es para leer datos: fondo liso, sin la foto del local.
- Todo el texto está en español de Ecuador, simple y directo.

## Evidence on Hand

- Logo y foto del local en `web/public/`.
- Las fotos actuales de los platos son pequeñas y horizontales, y la familia está por tomar fotos reales verticales con el celular. Hasta que lleguen, no inventar platos, precios, descripciones ni reseñas.
- No hay testimonios, premios ni cifras de clientes. No fabricarlos.

## Product Principles

1. **El flujo completo manda.** Una mejora en una pantalla no puede romper la coordinación entre cliente, mesero, cocina y caja.
2. **Cero pedidos perdidos.** Cada pedido debe ser visible, de una mesa inequívoca y con un estado claro.
3. **Rapidez bajo presión.** Las pantallas del personal se usan de pie, con prisa y en días llenos. Primero botones grandes, pocos pasos y lectura de un vistazo; la decoración va después.
4. **Transparencia en el dinero.** Todo cobro y todo movimiento de caja queda registrado con quién y cuándo.
5. **La comida y el lugar son la marca.** La carta del cliente muestra la comida casera y el ambiente del local, no adornos de plantilla.

## Accessibility & Inclusion

- Los clientes usan celulares de todas las gamas y tamaños, con letra legible a la luz del día.
- El personal no es técnico: textos claros, sin jerga y con objetivos táctiles grandes.
