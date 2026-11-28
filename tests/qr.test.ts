import { describe, expect, it } from "vitest";
import { signTicketToken, verifyTicketToken } from "../src/lib/qr";

const futuro = Math.floor(Date.now() / 1000) + 3600;

describe("firma de QR (HMAC)", () => {
  it("firma y verifica un token valido, preservando el payload", () => {
    const token = signTicketToken({ t: "abc123", s: "PLATEA", e: 1, v: futuro });
    const res = verifyTicketToken(token);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.t).toBe("abc123");
      expect(res.payload.s).toBe("PLATEA");
      expect(res.payload.e).toBe(1);
    }
  });

  it("rechaza un token con el cuerpo adulterado", () => {
    const token = signTicketToken({ t: "abc123", s: "PLATEA", e: 1, v: futuro });
    const [, sig] = token.split(".");
    const otroBody = Buffer.from(
      JSON.stringify({ t: "HACKEADO", s: "PREFERENCIAL", e: 1, v: futuro }),
    ).toString("base64url");
    const res = verifyTicketToken(`${otroBody}.${sig}`);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("FIRMA");
  });

  it("rechaza un token con la firma adulterada", () => {
    const token = signTicketToken({ t: "abc123", s: "PLATEA", e: 1, v: futuro });
    const [body] = token.split(".");
    const res = verifyTicketToken(`${body}.firmafalsa`);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("FIRMA");
  });

  it("rechaza un token vencido", () => {
    const pasado = Math.floor(Date.now() / 1000) - 10;
    const token = signTicketToken({ t: "abc123", s: "PLATEA", e: 1, v: pasado });
    const res = verifyTicketToken(token);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("VENCIDO");
  });

  it("rechaza un token con formato invalido", () => {
    expect(verifyTicketToken("cualquier-cosa").ok).toBe(false);
    expect(verifyTicketToken("").ok).toBe(false);
  });
});
