import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { ReglaNegocioError, reservar } from "@/lib/tickets";

const schema = z.object({
  eventOrden: z.number().int().positive(),
  seatIds: z.array(z.string()).min(1),
  cafayate: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Tenes que iniciar sesion." }, { status: 401 });
  }
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) {
    return NextResponse.json({ error: "Sesion invalida." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de reserva invalidos." }, { status: 400 });
  }

  try {
    const creados = await reservar({
      dni: user.dni,
      userId: user.id,
      eventOrden: parsed.data.eventOrden,
      seatIds: parsed.data.seatIds,
      cafayate: parsed.data.cafayate ?? false,
    });
    return NextResponse.json({
      ok: true,
      ticketIds: creados.map((t) => t.id),
      holdExpiresAt: creados[0]?.holdExpiresAt,
      total: creados.reduce((s, t) => s + t.precio, 0),
    });
  } catch (e) {
    if (e instanceof ReglaNegocioError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    throw e;
  }
}
