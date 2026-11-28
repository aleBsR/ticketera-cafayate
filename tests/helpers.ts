import path from "node:path";
import { PrismaClient } from "@prisma/client";

// Base de datos de prueba, separada de la de desarrollo. Usamos ruta absoluta
// para que resuelva igual desde el `prisma db push` y desde el cliente.
export const TEST_DB_URL =
  "file:" + path.join(process.cwd(), "prisma", "test.db");

export const testDb = new PrismaClient({
  datasources: { db: { url: TEST_DB_URL } },
});

export async function resetDb() {
  await testDb.ticket.deleteMany();
  await testDb.seat.deleteMany();
  await testDb.sector.deleteMany();
  await testDb.event.deleteMany();
  await testDb.user.deleteMany();
}

/** Crea una noche con 3 sectores numerados y sus butacas (grilla chica). */
export async function crearEventoDePrueba(opts?: {
  filas?: number;
  butacasPorFila?: number;
}) {
  const filas = opts?.filas ?? 5;
  const bpf = opts?.butacasPorFila ?? 5;
  const ev = await testDb.event.create({
    data: { orden: 1, nombre: "Noche de prueba", fecha: new Date("2027-02-25T22:00:00") },
  });
  const defs = [
    { tipo: "PREFERENCIAL", precio: 60000 },
    { tipo: "PLATEA", precio: 40000 },
    { tipo: "POPULAR", precio: 25000 },
  ];
  for (const d of defs) {
    const sector = await testDb.sector.create({
      data: {
        eventId: ev.id,
        tipo: d.tipo,
        precio: d.precio,
        capacidad: filas * bpf,
        numerado: true,
        filas,
        butacasPorFila: bpf,
      },
    });
    const seats = [];
    for (let f = 0; f < filas; f++) {
      const fila = String.fromCharCode(65 + f);
      for (let n = 1; n <= bpf; n++) {
        seats.push({ sectorId: sector.id, fila, numero: n });
      }
    }
    await testDb.seat.createMany({ data: seats });
  }
  return ev;
}

/** Devuelve los ids de las primeras `n` butacas de un sector. */
export async function butacasDe(
  sectorTipo: string,
  n: number,
): Promise<string[]> {
  const sector = await testDb.sector.findFirst({ where: { tipo: sectorTipo } });
  if (!sector) return [];
  const seats = await testDb.seat.findMany({
    where: { sectorId: sector.id },
    orderBy: [{ fila: "asc" }, { numero: "asc" }],
    take: n,
  });
  return seats.map((s) => s.id);
}
