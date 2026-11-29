import type { PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import {
  DESCUENTO_CAFAYATE,
  HOLD_MINUTES,
  MAX_TICKETS_POR_DNI,
} from "./config";
import { signTicketToken, verifyTicketToken } from "./qr";

// Logica de negocio del sistema de entradas. Las funciones aceptan el cliente
// de Prisma como parametro (por defecto el singleton), para poder testearlas
// contra una base de datos de prueba.

export class ReglaNegocioError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "ReglaNegocioError";
  }
}

/** Precio final aplicando (o no) el descuento cafayateno. */
export function precioFinal(precioBase: number, cafayate: boolean): number {
  const factor = cafayate ? 1 - DESCUENTO_CAFAYATE : 1;
  return Math.round(precioBase * factor);
}

// Una entrada "activa" ocupa lugar y cuenta para el limite: esta pagada, usada,
// o reservada con el hold todavia vigente.
function activosWhere(now: Date) {
  return {
    OR: [
      { estado: { in: ["PAGADA", "USADA"] } },
      { estado: "RESERVADA", holdExpiresAt: { gt: now } },
    ],
  };
}

/** Marca como EXPIRADA toda reserva cuyo hold ya vencio. Devuelve cuantas. */
export async function liberarVencidas(
  db: PrismaClient = prisma,
): Promise<number> {
  const res = await db.ticket.updateMany({
    where: { estado: "RESERVADA", holdExpiresAt: { lte: new Date() } },
    data: { estado: "EXPIRADA" },
  });
  return res.count;
}

export interface ReservaInput {
  dni: string;
  userId?: string | null;
  eventOrden: number;
  seatIds: string[];
  cafayate?: boolean;
}

/**
 * Reserva butacas puntuales de forma temporal (hold de HOLD_MINUTES). Valida el
 * limite por DNI y que cada butaca siga libre antes de tomarla.
 */
export async function reservar(input: ReservaInput, db: PrismaClient = prisma) {
  const { dni, userId = null, eventOrden, seatIds, cafayate = false } = input;
  const now = new Date();

  if (!seatIds || seatIds.length === 0) {
    throw new ReglaNegocioError("SIN_ITEMS", "No elegiste butacas.");
  }

  const event = await db.event.findUnique({ where: { orden: eventOrden } });
  if (!event) {
    throw new ReglaNegocioError("EVENTO", "La noche seleccionada no existe.");
  }

  await liberarVencidas(db);

  const yaTiene = await db.ticket.count({
    where: { dni, eventId: event.id, ...activosWhere(now) },
  });
  if (yaTiene + seatIds.length > MAX_TICKETS_POR_DNI) {
    throw new ReglaNegocioError(
      "LIMITE",
      `Maximo ${MAX_TICKETS_POR_DNI} entradas por DNI y por noche.`,
    );
  }

  const holdExpiresAt = new Date(now.getTime() + HOLD_MINUTES * 60_000);
  const creados = await db.$transaction(async (tx) => {
    const out = [];
    for (const seatId of seatIds) {
      const seat = await tx.seat.findUnique({
        where: { id: seatId },
        include: { sector: true },
      });
      if (!seat || seat.sector.eventId !== event.id) {
        throw new ReglaNegocioError("BUTACA", "Butaca invalida.");
      }
      const tomada = await tx.ticket.count({
        where: { seatId, ...activosWhere(now) },
      });
      if (tomada > 0) {
        throw new ReglaNegocioError(
          "OCUPADA",
          `La butaca ${seat.fila}${seat.numero} ya no esta disponible.`,
        );
      }
      const t = await tx.ticket.create({
        data: {
          userId,
          eventId: event.id,
          sectorId: seat.sectorId,
          seatId: seat.id,
          dni,
          estado: "RESERVADA",
          precio: precioFinal(seat.sector.precio, cafayate),
          holdExpiresAt,
        },
      });
      out.push(t);
    }
    return out;
  });

  return creados;
}

export interface TicketToken {
  ticketId: string;
  token: string;
}

/**
 * Confirma el pago de las reservas y genera el token firmado de cada entrada.
 * Punto de integracion con Mercado Pago: hoy se invoca tras un pago simulado;
 * en produccion se llama cuando el webhook de pago confirma la transaccion.
 */
export async function pagar(
  ticketIds: string[],
  db: PrismaClient = prisma,
): Promise<TicketToken[]> {
  const now = new Date();
  return db.$transaction(async (tx) => {
    const tokens: TicketToken[] = [];
    for (const id of ticketIds) {
      const t = await tx.ticket.findUnique({
        where: { id },
        include: { event: true, sector: true },
      });
      if (!t) throw new ReglaNegocioError("NO_EXISTE", "La entrada no existe.");
      // Idempotencia: si ya esta pagada o usada, devolvemos su token sin
      // re-procesar (cubre el reintento tras una respuesta perdida).
      if (t.estado === "PAGADA" || t.estado === "USADA") {
        tokens.push({ ticketId: t.id, token: tokenDeTicket(t) });
        continue;
      }
      const vencida =
        t.estado === "EXPIRADA" ||
        (t.estado === "RESERVADA" && t.holdExpiresAt != null && t.holdExpiresAt < now);
      if (vencida) {
        throw new ReglaNegocioError("VENCIDA", "La reserva vencio. Volve a empezar.");
      }
      if (t.estado !== "RESERVADA") {
        throw new ReglaNegocioError("ESTADO", "La entrada no esta reservada.");
      }
      await tx.ticket.update({
        where: { id },
        data: { estado: "PAGADA", holdExpiresAt: null },
      });
      tokens.push({ ticketId: t.id, token: tokenDeTicket(t) });
    }
    return tokens;
  });
}

export type EstadoValidacion =
  | "VALIDA"
  | "FIRMA_INVALIDA"
  | "VENCIDO"
  | "NO_EXISTE"
  | "YA_USADA"
  | "NO_PAGADA";

export interface ValidacionResult {
  ok: boolean;
  estado: EstadoValidacion;
  sector?: string;
  noche?: number;
  butaca?: string | null;
  usedAt?: Date | null;
  usedGate?: string | null;
}

/**
 * Valida un QR en la puerta. Verifica la firma, consulta el estado en la base
 * y marca la entrada como USADA de forma atomica (una sola vez, aunque dos
 * porteros escaneen al mismo tiempo).
 */
export async function validar(
  token: string,
  gate: string,
  db: PrismaClient = prisma,
): Promise<ValidacionResult> {
  const v = verifyTicketToken(token);
  if (!v.ok) {
    return { ok: false, estado: v.reason === "VENCIDO" ? "VENCIDO" : "FIRMA_INVALIDA" };
  }

  const t = await db.ticket.findUnique({
    where: { id: v.payload.t },
    include: { event: true, sector: true, seat: true },
  });
  if (!t) return { ok: false, estado: "NO_EXISTE" };

  const butaca = t.seat ? `${t.seat.fila}${t.seat.numero}` : null;

  if (t.estado === "USADA") {
    return {
      ok: false,
      estado: "YA_USADA",
      sector: t.sector.tipo,
      noche: t.event.orden,
      butaca,
      usedAt: t.usedAt,
      usedGate: t.usedGate,
    };
  }
  if (t.estado !== "PAGADA") {
    return {
      ok: false,
      estado: "NO_PAGADA",
      sector: t.sector.tipo,
      noche: t.event.orden,
      butaca,
    };
  }

  // Marcado atomico: solo pasa si sigue en PAGADA. Si otro dispositivo la uso
  // un instante antes, count === 0 y se rechaza como ya usada.
  const upd = await db.ticket.updateMany({
    where: { id: t.id, estado: "PAGADA" },
    data: { estado: "USADA", usedAt: new Date(), usedGate: gate },
  });
  if (upd.count === 0) {
    return {
      ok: false,
      estado: "YA_USADA",
      sector: t.sector.tipo,
      noche: t.event.orden,
      butaca,
    };
  }

  return {
    ok: true,
    estado: "VALIDA",
    sector: t.sector.tipo,
    noche: t.event.orden,
    butaca,
  };
}

// Genera el token firmado a partir de un ticket con su evento y sector.
export function tokenDeTicket(t: {
  id: string;
  sector: { tipo: string };
  event: { orden: number; fecha: Date };
}): string {
  return signTicketToken({
    t: t.id,
    s: t.sector.tipo,
    e: t.event.orden,
    v: Math.floor(t.event.fecha.getTime() / 1000) + 86_400,
  });
}

/** Disponibilidad por sector de una noche (para la web publica y la compra). */
export async function disponibilidadEvento(
  eventOrden: number,
  db: PrismaClient = prisma,
) {
  const now = new Date();
  await liberarVencidas(db);
  const event = await db.event.findUnique({
    where: { orden: eventOrden },
    include: { sectores: { orderBy: { precio: "desc" } } },
  });
  if (!event) return null;
  const sectores = await Promise.all(
    event.sectores.map(async (s) => {
      const ocupados = await db.ticket.count({
        where: { sectorId: s.id, ...activosWhere(now) },
      });
      return {
        tipo: s.tipo,
        precio: s.precio,
        capacidad: s.capacidad,
        disponibles: Math.max(0, s.capacidad - ocupados),
      };
    }),
  );
  return {
    orden: event.orden,
    nombre: event.nombre,
    fecha: event.fecha,
    sectores,
  };
}

/** Estadisticas de ventas e ingresos de una noche (para el panel admin). */
export async function statsEvento(
  eventOrden: number,
  db: PrismaClient = prisma,
) {
  const event = await db.event.findUnique({
    where: { orden: eventOrden },
    include: { sectores: { orderBy: { precio: "desc" } } },
  });
  if (!event) return null;

  const porSector = await Promise.all(
    event.sectores.map(async (s) => {
      const [vendidas, usadas, agg] = await Promise.all([
        db.ticket.count({
          where: { sectorId: s.id, estado: { in: ["PAGADA", "USADA"] } },
        }),
        db.ticket.count({ where: { sectorId: s.id, estado: "USADA" } }),
        db.ticket.aggregate({
          where: { sectorId: s.id, estado: { in: ["PAGADA", "USADA"] } },
          _sum: { precio: true },
        }),
      ]);
      return {
        tipo: s.tipo,
        capacidad: s.capacidad,
        vendidas,
        usadas,
        disponibles: s.capacidad - vendidas,
        recaudacion: agg._sum.precio ?? 0,
      };
    }),
  );

  const totales = porSector.reduce(
    (acc, s) => ({
      vendidas: acc.vendidas + s.vendidas,
      usadas: acc.usadas + s.usadas,
      capacidad: acc.capacidad + s.capacidad,
      recaudacion: acc.recaudacion + s.recaudacion,
    }),
    { vendidas: 0, usadas: 0, capacidad: 0, recaudacion: 0 },
  );

  return {
    orden: event.orden,
    nombre: event.nombre,
    fecha: event.fecha,
    porSector,
    totales,
  };
}

/** Mapa de butacas de un sector: filas con cada butaca y si esta ocupada. */
export async function mapaButacas(
  eventOrden: number,
  sectorTipo: string,
  db: PrismaClient = prisma,
) {
  const now = new Date();
  await liberarVencidas(db);

  const event = await db.event.findUnique({ where: { orden: eventOrden } });
  if (!event) return null;
  const sector = await db.sector.findUnique({
    where: { eventId_tipo: { eventId: event.id, tipo: sectorTipo } },
  });
  if (!sector) return null;

  const [seats, ocupadas] = await Promise.all([
    db.seat.findMany({
      where: { sectorId: sector.id },
      orderBy: [{ fila: "asc" }, { numero: "asc" }],
    }),
    db.ticket.findMany({
      where: { sectorId: sector.id, seatId: { not: null }, ...activosWhere(now) },
      select: { seatId: true },
    }),
  ]);

  const tomadas = new Set(ocupadas.map((t) => t.seatId));
  const filasMap = new Map<
    string,
    { id: string; numero: number; ocupada: boolean }[]
  >();
  for (const s of seats) {
    const arr = filasMap.get(s.fila) ?? [];
    arr.push({ id: s.id, numero: s.numero, ocupada: tomadas.has(s.id) });
    filasMap.set(s.fila, arr);
  }

  return {
    sector: sector.tipo,
    precio: sector.precio,
    filas: [...filasMap.entries()].map(([fila, butacas]) => ({ fila, butacas })),
  };
}
