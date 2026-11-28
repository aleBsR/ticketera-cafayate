import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

const schema = z.object({
  titulo: z.string().nullable().optional(),
  cuerpo: z.string().nullable().optional(),
  imagenUrl: z.string().nullable().optional(),
  enlace: z.string().nullable().optional(),
  orden: z.number().int().optional(),
  visible: z.boolean().optional(),
});

type Ctx = { params: Promise<{ id: string }> };

// Edita campos de una publicacion (incluye mostrar/ocultar y reordenar).
export async function PATCH(req: Request, { params }: Ctx) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos invalidos." }, { status: 400 });
  }
  const pub = await prisma.publicacion
    .update({ where: { id }, data: parsed.data })
    .catch(() => null);
  if (!pub) {
    return NextResponse.json({ error: "No existe." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, publicacion: pub });
}

// Elimina una publicacion.
export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }
  const { id } = await params;
  await prisma.publicacion.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
