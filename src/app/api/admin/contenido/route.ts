import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

const schema = z.object({
  tipo: z.enum(["ANUNCIO", "NOTICIA", "SPONSOR"]),
  titulo: z.string().optional(),
  cuerpo: z.string().optional(),
  imagenUrl: z.string().optional(),
  enlace: z.string().optional(),
  orden: z.number().int().optional(),
  visible: z.boolean().optional(),
});

// Lista TODAS las publicaciones (visibles y ocultas). Solo admin.
export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }
  const publicaciones = await prisma.publicacion.findMany({
    orderBy: [{ tipo: "asc" }, { orden: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ publicaciones });
}

// Crea una publicacion. Solo admin.
export async function POST(req: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos invalidos." }, { status: 400 });
  }
  const pub = await prisma.publicacion.create({ data: parsed.data });
  return NextResponse.json({ ok: true, publicacion: pub });
}
