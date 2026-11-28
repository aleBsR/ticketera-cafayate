import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

// Autenticacion: hash de contrasenas (bcrypt) y sesiones firmadas (JWT en
// cookie httpOnly). Este modulo no depende de Next, asi se puede testear en
// Node puro.

const SESSION_SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET || "dev-session-secret-cambiar-en-produccion",
);

export const SESSION_COOKIE = "serenata_session";

export async function hashPassword(plano: string): Promise<string> {
  return bcrypt.hash(plano, 10);
}

export async function verifyPassword(
  plano: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plano, hash);
}

export interface SessionData {
  userId: string;
  role: string;
  nombre: string;
}

export async function createSessionToken(data: SessionData): Promise<string> {
  return new SignJWT({ ...data })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SESSION_SECRET);
}

export async function verifySessionToken(
  token: string,
): Promise<SessionData | null> {
  try {
    const { payload } = await jwtVerify(token, SESSION_SECRET);
    if (
      typeof payload.userId !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.nombre !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      role: payload.role,
      nombre: payload.nombre,
    };
  } catch {
    return null;
  }
}
