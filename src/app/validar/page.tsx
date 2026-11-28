"use client";

import { useRef, useState } from "react";

type Resultado = {
  ok: boolean;
  estado: string;
  sector?: string;
  noche?: number;
  butaca?: string | null;
  usedAt?: string | null;
  usedGate?: string | null;
} | null;

type Scanner = {
  stop: () => Promise<void>;
  clear: () => void;
};

const MENSAJES: Record<string, { titulo: string; tono: "ok" | "bad" | "warn" }> = {
  VALIDA: { titulo: "Ingreso autorizado", tono: "ok" },
  YA_USADA: { titulo: "Entrada ya utilizada", tono: "bad" },
  FIRMA_INVALIDA: { titulo: "QR invalido o falsificado", tono: "bad" },
  VENCIDO: { titulo: "QR vencido", tono: "bad" },
  NO_EXISTE: { titulo: "Entrada inexistente", tono: "bad" },
  NO_PAGADA: { titulo: "Entrada sin pagar", tono: "warn" },
};

const TONOS = {
  ok: "bg-green-50 border-green-200 text-green-800",
  bad: "bg-red-50 border-red-200 text-red-800",
  warn: "bg-amber-50 border-amber-200 text-amber-800",
};

export default function ValidarPage() {
  const [gate, setGate] = useState("Puerta 1");
  const [resultado, setResultado] = useState<Resultado>(null);
  const [count, setCount] = useState(0);
  const [manual, setManual] = useState("");
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const scannerRef = useRef<Scanner | null>(null);
  const bloqueado = useRef(false);

  async function validarToken(token: string) {
    if (!token.trim()) return;
    const res = await fetch("/api/validar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, gate }),
    });
    const data = await res.json();
    setResultado(data);
    if (data.ok) setCount((c) => c + 1);
  }

  async function startCamera() {
    setCamError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("reader");
      scannerRef.current = scanner as unknown as Scanner;
      setScanning(true);
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 240 },
        async (text) => {
          if (bloqueado.current) return;
          bloqueado.current = true;
          await validarToken(text);
          setTimeout(() => {
            bloqueado.current = false;
          }, 1500);
        },
        () => {},
      );
    } catch {
      setCamError(
        "No se pudo abrir la camara. Usa la validacion manual (pegar el token).",
      );
      setScanning(false);
    }
  }

  async function stopCamera() {
    const s = scannerRef.current;
    if (s) {
      try {
        await s.stop();
        s.clear();
      } catch {
        /* ignorar */
      }
    }
    scannerRef.current = null;
    setScanning(false);
  }

  const msg = resultado ? MENSAJES[resultado.estado] : null;

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-stone-900">Control de acceso</h1>
        <span className="text-sm text-stone-500">
          Ingresos: <strong className="text-stone-800">{count}</strong>
        </span>
      </div>

      <label className="mt-3 block text-sm text-stone-600">
        Puerta asignada
        <input
          className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2"
          value={gate}
          onChange={(e) => setGate(e.target.value)}
        />
      </label>

      <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 bg-black">
        <div id="reader" className="min-h-[220px] w-full" />
      </div>

      <div className="mt-3 flex gap-2">
        {!scanning ? (
          <button
            onClick={startCamera}
            className="flex-1 rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white hover:bg-brand-700"
          >
            Activar camara
          </button>
        ) : (
          <button
            onClick={stopCamera}
            className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-2.5 font-medium text-stone-700"
          >
            Detener camara
          </button>
        )}
      </div>
      {camError && <p className="mt-2 text-sm text-amber-700">{camError}</p>}

      {msg && resultado && (
        <div className={`mt-4 rounded-xl border p-4 text-center ${TONOS[msg.tono]}`}>
          <p className="text-lg font-semibold">{msg.titulo}</p>
          {resultado.sector && (
            <p className="mt-1 text-sm">
              {resultado.sector}
              {resultado.butaca ? ` · Butaca ${resultado.butaca}` : ""} · Noche{" "}
              {resultado.noche}
            </p>
          )}
          {resultado.estado === "YA_USADA" && resultado.usedGate && (
            <p className="mt-1 text-xs">Registrada en {resultado.usedGate}</p>
          )}
        </div>
      )}

      <details className="mt-6">
        <summary className="cursor-pointer text-sm text-stone-500">
          Validacion manual (pegar token del QR)
        </summary>
        <div className="mt-2 flex gap-2">
          <input
            className="flex-1 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
            placeholder="Pega el contenido del QR"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <button
            onClick={() => validarToken(manual)}
            className="rounded-md bg-stone-800 px-3 py-2 text-sm text-white"
          >
            Validar
          </button>
        </div>
      </details>
    </div>
  );
}
