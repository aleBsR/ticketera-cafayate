# Serenata de Cafayate — Sistema de entradas

Venta, gestión y validación de entradas para la Serenata de Cafayate, con QR
firmado anti-fraude. Incluye la web pública, el flujo de compra, el panel de
administración y la app de control de acceso (portero) — todo en un solo
proyecto.

## Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript** — web y API.
- **Tailwind CSS v4** — estilos.
- **Prisma 6 + SQLite** — base de datos (en producción se migra a PostgreSQL /
  Supabase cambiando el `provider`).
- **HMAC-SHA256** — firma de los QR (infalsificables).
- **jose** (JWT en cookie) + **bcrypt** — autenticación.
- **Vitest** — tests.

## Cómo correr

Requisitos: Node 20+ y npm.

```bash
npm install
npm run db:push     # crea la base de datos (prisma/dev.db)
npm run db:seed     # carga las 3 noches, los sectores y el admin
npm run dev         # arranca en http://localhost:3000
```

Si todavía no existe `.env`, copialo de `.env.example` y completá las claves
(`QR_SECRET`, `SESSION_SECRET`). Para generarlas:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Usuario admin de demo

```
admin@serenata.local  /  admin1234
```

## Páginas

| Ruta | Qué es |
|------|--------|
| `/` | Landing pública con info, sectores y precios |
| `/reservar` | Flujo de compra: cola → selección → cuenta → pago → QR |
| `/mis-entradas` | Entradas del usuario con su QR |
| `/validar` | App del portero: escaneo con cámara + validación manual |
| `/admin` | Panel con ventas, recaudación e ingresos (solo admin) |
| `/admin/contenido` | Gestión de noticias, sponsors y anuncios del inicio (admin) |

## Scripts

```bash
npm run dev         # desarrollo
npm run build       # build de producción
npm run start       # servir el build
npm run test        # correr los tests (Vitest)
npm run db:push     # aplicar el esquema a la base
npm run db:seed     # cargar datos iniciales
npm run db:studio   # explorar la base en el navegador
```

## Reglas de negocio (en `src/lib/config.ts`)

- Máximo **2 entradas por DNI y por noche**.
- **Reserva temporal de 10 minutos** (si no se paga, se libera).
- **Descuento del 30%** para residentes de Cafayate (pendiente integrar RENAPER).
- QR firmado con HMAC; cada entrada se valida **una sola vez** (marcado atómico,
  resiste dos porteros escaneando a la vez).

## Tests

```bash
npm run test
```

Cubren la firma del QR (válida, adulterada, vencida, formato) y las reglas de
negocio (tope por DNI, capacidad, hold que vence, pago, validación, doble uso,
firma inválida, entrada inexistente / no pagada).

## Qué falta para producción

Esto es una base funcional. Para salir a producción:

1. **Pagos reales:** integrar Mercado Pago (hoy el pago está simulado en
   `src/app/api/pagar/route.ts`). El flujo debe dispararse desde el webhook de
   pago aprobado.
2. **Base de datos:** migrar a PostgreSQL / Supabase (cambiar `provider` en
   `prisma/schema.prisma`). Supabase además habilita la sincronización en tiempo
   real entre porteros.
3. **RENAPER:** validar identidad y domicilio para el descuento cafayateño
   (acceso restringido, vía proveedor de KYC).
4. **Auth del portero:** el endpoint `/api/validar` hoy es abierto; debe exigir
   un usuario con rol "portero".
5. **Entrega real:** envío del QR por email / WhatsApp.
6. **Cola de espera:** la cola es simulada; una real necesita infraestructura
   aparte (p. ej. Redis).
7. **Deploy:** subir a Vercel (web) + Supabase (datos) para tener un link vivo.

## Decisiones técnicas

- **Prisma 6** (no 7/8): las versiones nuevas cambiaron la arquitectura (driver
  adapters, `prisma.config.ts`). La 6 usa el flujo clásico, estable y muy
  documentado.
- **SQLite en desarrollo:** base real, sin configuración, migrable a Postgres.
- **El QR no lleva datos personales:** solo un identificador firmado. El DNI y
  demás datos quedan protegidos en la base.
