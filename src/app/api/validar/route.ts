import { NextResponse } from "next/server";
import { z } from "zod";
import { validar } from "@/lib/tickets";

const schema = z.object({
  token: z.string().min(1),
  gate: z.string().optional(),
});

// Validacion de un QR en la puerta. En produccion este endpoint deberia exigir
// que el portero este autenticado (rol "portero").
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Falta el token del QR." }, { status: 400 });
  }
  const res = await validar(parsed.data.token, parsed.data.gate ?? "Puerta");
  return NextResponse.json(res);
}
