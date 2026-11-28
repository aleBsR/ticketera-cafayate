import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import { statsEvento } from "@/lib/tickets";

export async function GET(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const orden = Number(searchParams.get("orden") ?? "1");
  const stats = await statsEvento(Number.isFinite(orden) ? orden : 1);
  if (!stats) {
    return NextResponse.json({ error: "Noche no encontrada." }, { status: 404 });
  }
  return NextResponse.json(stats);
}
