import { NextResponse } from "next/server";
import { mapaButacas } from "@/lib/tickets";

// Mapa de butacas de un sector en una noche. Publico (para dibujar el plano).
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const orden = Number(searchParams.get("orden") ?? "1");
  const sector = searchParams.get("sector") ?? "";
  const mapa = await mapaButacas(Number.isFinite(orden) ? orden : 1, sector);
  if (!mapa) {
    return NextResponse.json({ error: "Sector no encontrado." }, { status: 404 });
  }
  return NextResponse.json(mapa);
}
