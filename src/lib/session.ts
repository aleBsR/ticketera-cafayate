import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken, type SessionData } from "./auth";

// Helpers que leen la sesion desde la cookie (solo para usar dentro de Next).

export async function getCurrentSession(): Promise<SessionData | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAdmin(): Promise<SessionData | null> {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") return null;
  return session;
}
