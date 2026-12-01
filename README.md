# DKatty Restaurant · Fase 1

Carta digital por QR, pedidos a cocina en tiempo real, llamados al mesero y cobro por mesa.

**Stack:** Next.js 16 (TypeScript, Tailwind) + Supabase (PostgreSQL, Auth, Realtime).

## Cómo correrlo

```powershell
cd web
npm install
npm run dev
```

Abre http://localhost:3000. El archivo `.env.local` ya tiene la URL y la clave pública de Supabase.
Los usuarios de prueba están en `CREDENCIALES-PRUEBA.md` (no se sube a git).

## Pantallas

| Ruta | Quién | Qué hace |
|---|---|---|
| `/` | Cualquiera | Carta con fotos, ingredientes y precios para mirar (sin pedir y sin enlace al personal) |
| `/login` | Personal | Ingreso del personal. No hay enlace desde la carta: se entra escribiendo la dirección |
| `/mesa/<codigo>` | Cliente (por QR, sin cuenta) | Ver la carta, pedir, llamar al mesero, pedir la cuenta, ver el estado de sus pedidos |
| `/mesero` | Mesero / admin | Tablero de mesas por color (las que piden atención tiemblan), avisos con sonido |
| `/mesero/mesa/<id>` | Mesero / admin | Tomar pedido tocando productos, ver la cuenta, marcar entregado, cobrar y cerrar |
| `/cocina` | Cocina / admin | Pedidos en columnas: Nuevos → En preparación → A entregar |
| `/admin` | Admin | Ventas de hoy, carta, mesas y QR, usuarios |

## Cómo funcionan los QR

Cada mesa tiene un código secreto. El QR solo guarda la dirección `https://<dominio>/mesa/<codigo>`.
En **Admin → Mesas y QR** se ven, se descargan en PNG o se imprimen todos.
Antes de imprimir, pon en "Dirección de la app" el dominio final (o la IP de la PC para probar en el wifi local).
"Nuevo QR" invalida el anterior (por si alguien se lleva la dirección).

## Fotos de la carta

En **Admin → Carta → Editar** se sube la foto de cada plato y se escriben los ingredientes separados por coma.
La foto se achica en el navegador antes de subirla (máx. 1200 px) y se guarda en Supabase Storage (bucket `carta`).
Solo el admin puede subir o borrar fotos. Mientras un plato no tenga foto se muestra un dibujo de relleno.

## Base de datos

Las migraciones están en `supabase/migrations/`. Es PostgreSQL estándar: tablas, RLS y funciones.
Los precios y totales se calculan **en la base de datos**, nunca se confía en lo que manda el celular.
Para mudarse a otro PostgreSQL solo habría que reemplazar el login (Supabase Auth) y el tiempo real.

## Pendiente para las siguientes fases

- Fase 2: dashboard con reportes semanales y mensuales y gráficos.
- Fase 3: mapa del salón con las mesas animadas y editor para ubicarlas (las columnas `pos_x`, `pos_y` y `shape` ya existen).
