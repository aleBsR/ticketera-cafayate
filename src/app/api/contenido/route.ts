import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Publicaciones visibles, para la landing. Publico.
export async function GET() {
  const publicaciones = await prisma.publicacion.findMany({
    where: { visible: true },
    orderBy: [{ orden: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ publicaciones });
}
