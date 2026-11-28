import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { disponibilidadEvento } from "@/lib/tickets";

// Lista las noches con la disponibilidad actual por sector.
export async function GET() {
  const eventos = await prisma.event.findMany({ orderBy: { orden: "asc" } });
  const data = await Promise.all(
    eventos.map((e) => disponibilidadEvento(e.orden)),
  );
  return NextResponse.json({ eventos: data.filter(Boolean) });
}
