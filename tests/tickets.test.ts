import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { testDb, resetDb, crearEventoDePrueba, butacasDe } from "./helpers";
import {
  liberarVencidas,
  pagar,
  precioFinal,
  reservar,
  validar,
} from "../src/lib/tickets";
import { signTicketToken } from "../src/lib/qr";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testDb.$disconnect();
});

describe("precioFinal", () => {
  it("sin descuento devuelve el precio base", () => {
    expect(precioFinal(60000, false)).toBe(60000);
  });
  it("con descuento cafayateno aplica 30%", () => {
    expect(precioFinal(60000, true)).toBe(42000);
  });
});

describe("reservar butacas", () => {
  it("crea una entrada por cada butaca elegida", async () => {
    await crearEventoDePrueba();
    const seatIds = await butacasDe("POPULAR", 2);
    const creados = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds },
      testDb,
    );
    expect(creados).toHaveLength(2);
    expect(creados.every((t) => t.estado === "RESERVADA")).toBe(true);
    expect(creados.every((t) => t.seatId !== null)).toBe(true);
  });

  it("rechaza superar el limite de 2 por DNI", async () => {
    await crearEventoDePrueba();
    const dos = await butacasDe("PLATEA", 2);
    const [tercera] = await butacasDe("POPULAR", 1);
    await reservar({ dni: "30111222", eventOrden: 1, seatIds: dos }, testDb);
    await expect(
      reservar({ dni: "30111222", eventOrden: 1, seatIds: [tercera] }, testDb),
    ).rejects.toMatchObject({ code: "LIMITE" });
  });

  it("permite combinar butacas de distintos sectores (1 + 1)", async () => {
    await crearEventoDePrueba();
    const [a] = await butacasDe("PLATEA", 1);
    const [b] = await butacasDe("POPULAR", 1);
    const creados = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [a, b] },
      testDb,
    );
    expect(creados).toHaveLength(2);
  });

  it("rechaza tomar una butaca ya ocupada (doble reserva)", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("PLATEA", 1);
    await reservar({ dni: "30111222", eventOrden: 1, seatIds: [seat] }, testDb);
    await expect(
      reservar({ dni: "40333444", eventOrden: 1, seatIds: [seat] }, testDb),
    ).rejects.toMatchObject({ code: "OCUPADA" });
  });

  it("rechaza una butaca inexistente", async () => {
    await crearEventoDePrueba();
    await expect(
      reservar({ dni: "30111222", eventOrden: 1, seatIds: ["noexiste"] }, testDb),
    ).rejects.toMatchObject({ code: "BUTACA" });
  });

  it("aplica el descuento cafayateno al precio de la butaca", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("PREFERENCIAL", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat], cafayate: true },
      testDb,
    );
    expect(t.precio).toBe(42000);
  });
});

describe("reserva temporal (hold)", () => {
  it("una reserva vencida libera la butaca y deja de contar para el limite", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("POPULAR", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    await testDb.ticket.update({
      where: { id: t.id },
      data: { holdExpiresAt: new Date(Date.now() - 1000) },
    });
    const liberadas = await liberarVencidas(testDb);
    expect(liberadas).toBe(1);
    // La misma butaca vuelve a estar disponible.
    const nuevo = await reservar(
      { dni: "40333444", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    expect(nuevo).toHaveLength(1);
  });

  it("no se puede pagar una reserva vencida", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("POPULAR", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    await testDb.ticket.update({
      where: { id: t.id },
      data: { holdExpiresAt: new Date(Date.now() - 1000) },
    });
    await expect(pagar([t.id], testDb)).rejects.toMatchObject({ code: "VENCIDA" });
  });
});

describe("pagar y validar", () => {
  it("pagar marca PAGADA y genera un token verificable", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("PLATEA", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    const tokens = await pagar([t.id], testDb);
    expect(tokens).toHaveLength(1);
    const actualizado = await testDb.ticket.findUnique({ where: { id: t.id } });
    expect(actualizado?.estado).toBe("PAGADA");
    expect(actualizado?.holdExpiresAt).toBeNull();
  });

  it("validar un QR pagado lo autoriza, devuelve la butaca y lo marca USADA", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("PLATEA", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    const [{ token }] = await pagar([t.id], testDb);
    const res = await validar(token, "Puerta 1", testDb);
    expect(res.ok).toBe(true);
    expect(res.estado).toBe("VALIDA");
    expect(res.sector).toBe("PLATEA");
    expect(res.butaca).toBe("A1");
    const actualizado = await testDb.ticket.findUnique({ where: { id: t.id } });
    expect(actualizado?.estado).toBe("USADA");
  });

  it("rechaza el segundo escaneo del mismo QR (ya usada)", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("PLATEA", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    const [{ token }] = await pagar([t.id], testDb);
    await validar(token, "Puerta 1", testDb);
    const segundo = await validar(token, "Puerta 2", testDb);
    expect(segundo).toMatchObject({ ok: false, estado: "YA_USADA" });
  });

  it("rechaza un QR con firma invalida", async () => {
    const res = await validar("tokenfalso.firmafalsa", "Puerta 1", testDb);
    expect(res).toMatchObject({ ok: false, estado: "FIRMA_INVALIDA" });
  });

  it("rechaza un QR cuyo ticket no existe", async () => {
    const token = signTicketToken({
      t: "noexiste",
      s: "PLATEA",
      e: 1,
      v: Math.floor(Date.now() / 1000) + 3600,
    });
    const res = await validar(token, "Puerta 1", testDb);
    expect(res).toMatchObject({ ok: false, estado: "NO_EXISTE" });
  });

  it("rechaza un QR de una entrada no pagada", async () => {
    await crearEventoDePrueba();
    const [seat] = await butacasDe("PLATEA", 1);
    const [t] = await reservar(
      { dni: "30111222", eventOrden: 1, seatIds: [seat] },
      testDb,
    );
    const token = signTicketToken({
      t: t.id,
      s: "PLATEA",
      e: 1,
      v: Math.floor(Date.now() / 1000) + 3600,
    });
    const res = await validar(token, "Puerta 1", testDb);
    expect(res).toMatchObject({ ok: false, estado: "NO_PAGADA" });
  });
});
