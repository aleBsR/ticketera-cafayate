import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionToken, hashPassword, SESSION_COOKIE } from "@/lib/auth";

const schema = z.object({
  dni: z.string().regex(/^\d{7,8}$/, "El DNI debe tener 7 u 8 numeros"),
  nombre: z.string().min(1, "Falta el nombre"),
  apellido: z.string().min(1, "Falta el apellido"),
  email: z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Email invalido"),
  password: z.string().min(6, "La contrasena debe tener al menos 6 caracteres"),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos invalidos" },
      { status: 400 },
    );
  }
  const { dni, nombre, apellido, email, password } = parsed.data;

  const existe = await prisma.user.findFirst({
    where: { OR: [{ dni }, { email }] },
  });
  if (existe) {
    return NextResponse.json(
      { error: "Ya existe una cuenta con ese DNI o email." },
      { status: 409 },
    );
  }

  const user = await prisma.user.create({
    data: {
      dni,
      nombre,
      apellido,
      email,
      passwordHash: await hashPassword(password),
      role: "user",
    },
  });

  const token = await createSessionToken({
    userId: user.id,
    role: user.role,
    nombre: user.nombre,
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({
    ok: true,
    user: { nombre: user.nombre, email: user.email, role: user.role },
  });
}
