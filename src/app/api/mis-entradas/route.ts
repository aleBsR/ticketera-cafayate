import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";
import { tokenDeTicket } from "@/lib/tickets";

// Entradas pagadas del usuario, con su QR regenerado desde la firma.
export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Tenes que iniciar sesion." }, { status: 401 });
  }

  const tickets = await prisma.ticket.findMany({
    where: { userId: session.userId, estado: { in: ["PAGADA", "USADA"] } },
    include: { sector: true, event: true, seat: true },
    orderBy: [{ event: { orden: "asc" } }, { createdAt: "asc" }],
  });

  const entradas = await Promise.all(
    tickets.map(async (t) => {
      const token = tokenDeTicket(t);
      return {
        id: t.id,
        sector: t.sector.tipo,
        noche: t.event.orden,
        nocheNombre: t.event.nombre,
        fecha: t.event.fecha,
        estado: t.estado,
        precio: t.precio,
        butaca: t.seat ? `${t.seat.fila}${t.seat.numero}` : null,
        token,
        qr: await QRCode.toDataURL(token, { margin: 1, width: 320 }),
      };
    }),
  );

  return NextResponse.json({ entradas });
}
