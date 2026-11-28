import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { pagar, ReglaNegocioError } from "@/lib/tickets";

const schema = z.object({ ticketIds: z.array(z.string()).min(1) });

// PAGO SIMULADO. Punto de integracion con Mercado Pago: en produccion, este
// endpoint se dispara desde el webhook de pago aprobado, no directamente.
export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Tenes que iniciar sesion." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Faltan las entradas a pagar." }, { status: 400 });
  }

  // Las entradas tienen que pertenecer al usuario logueado.
  const propias = await prisma.ticket.findMany({
    where: { id: { in: parsed.data.ticketIds }, userId: session.userId },
    select: { id: true },
  });
  if (propias.length !== parsed.data.ticketIds.length) {
    return NextResponse.json({ error: "Alguna entrada no es tuya." }, { status: 403 });
  }

  try {
    const tokens = await pagar(parsed.data.ticketIds);
    const entradas = await Promise.all(
      tokens.map(async (t) => {
        const info = await prisma.ticket.findUnique({
          where: { id: t.ticketId },
          include: { sector: true, event: true, seat: true },
        });
        const qr = await QRCode.toDataURL(t.token, { margin: 1, width: 320 });
        return {
          ticketId: t.ticketId,
          token: t.token,
          qr,
          sector: info?.sector.tipo,
          noche: info?.event.orden,
          butaca: info?.seat ? `${info.seat.fila}${info.seat.numero}` : null,
          precio: info?.precio,
        };
      }),
    );
    return NextResponse.json({ ok: true, entradas });
  } catch (e) {
    if (e instanceof ReglaNegocioError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 400 });
    }
    throw e;
  }
}
