import { createHmac, timingSafeEqual } from "node:crypto";

// Firma de tokens de entrada con HMAC-SHA256.
//
// El QR NO lleva datos personales: solo un identificador de entrada firmado.
// La firma garantiza que nadie pueda fabricar una entrada valida sin conocer
// la clave secreta del servidor (QR_SECRET). Esto es lo que hace que el QR sea
// infalsificable; un simple "checksum" no alcanzaria porque cualquiera podria
// recalcularlo.

const SECRET = process.env.QR_SECRET || "dev-qr-secret-cambiar-en-produccion";

export interface TicketTokenPayload {
  /** id de la entrada */
  t: string;
  /** tipo de sector */
  s: string;
  /** numero de noche (orden del evento) */
  e: number;
  /** valido hasta (epoch en segundos) */
  v: number;
}

function sign(data: string): string {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

/** Genera el token firmado que se codifica dentro del QR. */
export function signTicketToken(payload: TicketTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export type VerifyResult =
  | { ok: true; payload: TicketTokenPayload }
  | { ok: false; reason: "FORMATO" | "FIRMA" | "VENCIDO" };

/** Verifica la firma y la vigencia de un token de entrada. */
export function verifyTicketToken(token: string): VerifyResult {
  if (typeof token !== "string" || !token.includes(".")) {
    return { ok: false, reason: "FORMATO" };
  }
  const [body, sig] = token.split(".");
  if (!body || !sig) return { ok: false, reason: "FORMATO" };

  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  // Comparacion en tiempo constante para no filtrar informacion de la firma.
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "FIRMA" };
  }

  let payload: TicketTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "FORMATO" };
  }

  if (typeof payload.v === "number" && payload.v * 1000 < Date.now()) {
    return { ok: false, reason: "VENCIDO" };
  }

  return { ok: true, payload };
}
