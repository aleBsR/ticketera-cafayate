"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MAX_TICKETS_POR_DNI,
  SECTORES,
  SECTOR_TIPOS,
  type SectorTipo,
} from "@/lib/config";
import { pesos } from "@/lib/format";

type Noche = { orden: number; nombre: string };
type Butaca = { id: string; numero: number; ocupada: boolean };
type Fila = { fila: string; butacas: Butaca[] };
type Mapa = { sector: SectorTipo; precio: number; filas: Fila[] };
type Seleccion = { id: string; sector: SectorTipo; label: string; precio: number };
type EntradaPagada = {
  ticketId: string;
  qr: string;
  sector: SectorTipo;
  noche: number;
  butaca: string | null;
};
type Paso = "cola" | "seleccion" | "auth" | "pago" | "listo";

const input =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function ReservarPage() {
  const [paso, setPaso] = useState<Paso>("cola");
  const [noches, setNoches] = useState<Noche[]>([]);
  const [ordenSel, setOrdenSel] = useState<number | null>(null);
  const [sectorSel, setSectorSel] = useState<SectorTipo>("PREFERENCIAL");
  const [mapa, setMapa] = useState<Mapa | null>(null);
  const [cargandoMapa, setCargandoMapa] = useState(false);
  const [seleccionadas, setSeleccionadas] = useState<Seleccion[]>([]);
  const [cafayate, setCafayate] = useState(false);
  const [user, setUser] = useState<{ nombre: string } | null>(null);
  const [reserva, setReserva] = useState<{
    ticketIds: string[];
    holdExpiresAt: string;
    total: number;
  } | null>(null);
  const [entradas, setEntradas] = useState<EntradaPagada[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .catch(() => {});
    fetch("/api/eventos")
      .then((r) => r.json())
      .then((d) => {
        const ns: Noche[] = (d.eventos ?? []).map((e: Noche) => ({
          orden: e.orden,
          nombre: e.nombre,
        }));
        setNoches(ns);
        if (ns[0]) setOrdenSel(ns[0].orden);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (paso !== "cola") return;
    const t = setTimeout(() => setPaso("seleccion"), 2500);
    return () => clearTimeout(t);
  }, [paso]);

  // Carga el mapa de butacas del sector/noche elegidos.
  useEffect(() => {
    if (ordenSel == null) return;
    setCargandoMapa(true);
    fetch(`/api/butacas?orden=${ordenSel}&sector=${sectorSel}`)
      .then((r) => r.json())
      .then((d) => setMapa(d.filas ? d : null))
      .catch(() => setMapa(null))
      .finally(() => setCargandoMapa(false));
  }, [ordenSel, sectorSel]);

  const totalQty = seleccionadas.length;
  const totalEstimado = useMemo(() => {
    const bruto = seleccionadas.reduce((s, x) => s + x.precio, 0);
    return Math.round(bruto * (cafayate ? 0.7 : 1));
  }, [seleccionadas, cafayate]);

  const toggleSeat = useCallback(
    (fila: string, b: Butaca) => {
      if (b.ocupada || !mapa) return;
      setSeleccionadas((prev) => {
        if (prev.some((s) => s.id === b.id)) {
          return prev.filter((s) => s.id !== b.id);
        }
        if (prev.length >= MAX_TICKETS_POR_DNI) return prev;
        return [
          ...prev,
          {
            id: b.id,
            sector: mapa.sector,
            label: `${fila}${b.numero}`,
            precio: mapa.precio,
          },
        ];
      });
    },
    [mapa],
  );

  function mejorDisponible() {
    if (!mapa) return;
    const restantes = MAX_TICKETS_POR_DNI - totalQty;
    if (restantes <= 0) return;
    const nuevas: Seleccion[] = [];
    for (const f of mapa.filas) {
      for (const b of f.butacas) {
        if (nuevas.length >= restantes) break;
        if (!b.ocupada && !seleccionadas.some((s) => s.id === b.id)) {
          nuevas.push({
            id: b.id,
            sector: mapa.sector,
            label: `${f.fila}${b.numero}`,
            precio: mapa.precio,
          });
        }
      }
      if (nuevas.length >= restantes) break;
    }
    setSeleccionadas((prev) => [...prev, ...nuevas]);
  }

  async function crearReserva() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/reservar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventOrden: ordenSel,
          seatIds: seleccionadas.map((s) => s.id),
          cafayate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "No se pudo reservar. Proba de nuevo.");
        return;
      }
      setReserva(data);
      setPaso("pago");
    } catch {
      setError("Hubo un problema de conexion. Proba de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  function continuar() {
    if (totalQty === 0) {
      setError("Elegi al menos una butaca.");
      return;
    }
    setError(null);
    if (!user) setPaso("auth");
    else crearReserva();
  }

  async function pagar() {
    if (!reserva) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/pagar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketIds: reserva.ticketIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "No se pudo completar el pago. Proba de nuevo.");
        return;
      }
      setEntradas(data.entradas);
      setPaso("listo");
    } catch {
      setError("Hubo un problema de conexion. Proba de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Pasos actual={paso} />

      {error && paso !== "seleccion" && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {paso === "cola" && <Cola onSkip={() => setPaso("seleccion")} />}

      {paso === "seleccion" && (
        <section>
          <h1 className="text-2xl font-bold text-stone-900">Elegi tus butacas</h1>
          <p className="mt-1 text-sm text-stone-500">
            Tocá las butacas en el plano. Maximo {MAX_TICKETS_POR_DNI} en total.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {noches.map((n) => (
              <button
                key={n.orden}
                onClick={() => {
                  setOrdenSel(n.orden);
                  setSeleccionadas([]);
                }}
                className={`rounded-full px-4 py-1.5 text-sm ${
                  n.orden === ordenSel
                    ? "bg-brand-600 text-white"
                    : "border border-stone-300 bg-white text-stone-700"
                }`}
              >
                {n.nombre}
              </button>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            {SECTOR_TIPOS.map((tipo) => (
              <button
                key={tipo}
                onClick={() => setSectorSel(tipo)}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm ${
                  tipo === sectorSel
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-stone-200 bg-white text-stone-600"
                }`}
              >
                <span
                  className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle"
                  style={{ backgroundColor: SECTORES[tipo].color }}
                />
                {SECTORES[tipo].label}
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
            {cargandoMapa && <p className="text-sm text-stone-400">Cargando plano...</p>}
            {!cargandoMapa && mapa && (
              <MapaButacas
                mapa={mapa}
                seleccionadas={seleccionadas}
                onToggle={toggleSeat}
              />
            )}
            <div className="mt-3 flex items-center justify-between">
              <p className="text-sm text-stone-500">
                {SECTORES[sectorSel].label} · {mapa ? pesos(mapa.precio) : ""}
              </p>
              <button
                onClick={mejorDisponible}
                disabled={totalQty >= MAX_TICKETS_POR_DNI}
                className="text-sm text-brand-600 hover:underline disabled:opacity-40"
              >
                Elegir la mejor disponible
              </button>
            </div>
          </div>

          {seleccionadas.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {seleccionadas.map((s) => (
                <span
                  key={s.id}
                  className="flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700"
                >
                  {SECTORES[s.sector].label} {s.label}
                  <button
                    onClick={() =>
                      setSeleccionadas((prev) => prev.filter((x) => x.id !== s.id))
                    }
                    aria-label="quitar"
                    className="text-brand-500"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-white p-3 text-sm">
            <input
              type="checkbox"
              checked={cafayate}
              onChange={(e) => setCafayate(e.target.checked)}
            />
            <span>
              Soy residente de Cafayate (se valida con RENAPER) —{" "}
              <strong>30% off</strong>
            </span>
          </label>

          <div className="mt-4 flex items-center justify-between border-t border-stone-200 pt-4">
            <span className="text-stone-500">Total estimado</span>
            <strong className="text-xl">{pesos(totalEstimado)}</strong>
          </div>

          {error && (
            <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            onClick={continuar}
            disabled={loading}
            className="mt-4 w-full rounded-lg bg-brand-600 px-4 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? "Procesando..." : "Continuar"}
          </button>
        </section>
      )}

      {paso === "auth" && (
        <AuthInline
          onAuth={(nombre) => {
            setUser({ nombre });
            crearReserva();
          }}
        />
      )}

      {paso === "pago" && reserva && (
        <Pago
          reserva={reserva}
          loading={loading}
          onPagar={pagar}
          onExpirar={() => {
            setReserva(null);
            setSeleccionadas([]);
            setPaso("seleccion");
            setError("La reserva vencio. Volve a elegir tus butacas.");
          }}
        />
      )}

      {paso === "listo" && (
        <section className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-stone-900">Compra confirmada</h1>
          <p className="mt-1 text-stone-600">
            Guarda tus entradas. Cada QR es unico y se valida una sola vez.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {entradas.map((e) => {
              const meta = SECTORES[e.sector];
              return (
                <div
                  key={e.ticketId}
                  className="rounded-xl border border-stone-200 bg-white p-4"
                >
                  <Image
                    src={e.qr}
                    alt="QR de la entrada"
                    width={200}
                    height={200}
                    className="mx-auto h-44 w-44"
                    unoptimized
                  />
                  <p className="mt-2 text-sm font-medium" style={{ color: meta.color }}>
                    {meta.label}
                    {e.butaca ? ` · Butaca ${e.butaca}` : ""}
                  </p>
                  <p className="text-xs text-stone-500">Noche {e.noche}</p>
                </div>
              );
            })}
          </div>
          <Link
            href="/mis-entradas"
            className="mt-6 inline-block rounded-lg border border-stone-300 bg-white px-5 py-2.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            Ver mis entradas
          </Link>
        </section>
      )}
    </div>
  );
}

function MapaButacas({
  mapa,
  seleccionadas,
  onToggle,
}: {
  mapa: Mapa;
  seleccionadas: Seleccion[];
  onToggle: (fila: string, b: Butaca) => void;
}) {
  const sel = new Set(seleccionadas.map((s) => s.id));
  return (
    <div>
      <div className="mb-3 rounded bg-stone-800 py-1 text-center text-xs tracking-widest text-white">
        ESCENARIO
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-block space-y-1">
          {mapa.filas.map((f) => (
            <div key={f.fila} className="flex items-center gap-1">
              <span className="w-4 text-right text-[10px] text-stone-400">
                {f.fila}
              </span>
              {f.butacas.map((b) => {
                const elegida = sel.has(b.id);
                const cls = b.ocupada
                  ? "cursor-not-allowed bg-stone-300"
                  : elegida
                    ? "bg-brand-600"
                    : "border border-stone-300 bg-white hover:border-brand-500";
                return (
                  <button
                    key={b.id}
                    disabled={b.ocupada}
                    onClick={() => onToggle(f.fila, b)}
                    title={`${f.fila}${b.numero}`}
                    className={`h-5 w-5 shrink-0 rounded-sm ${cls}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex gap-4 text-xs text-stone-500">
        <span className="flex items-center gap-1">
          <i className="inline-block h-3 w-3 rounded-sm border border-stone-300 bg-white" />{" "}
          Libre
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-3 w-3 rounded-sm bg-brand-600" /> Elegida
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-3 w-3 rounded-sm bg-stone-300" /> Ocupada
        </span>
      </div>
    </div>
  );
}

function Pasos({ actual }: { actual: Paso }) {
  const pasos: { id: Paso; label: string }[] = [
    { id: "cola", label: "Cola" },
    { id: "seleccion", label: "Butacas" },
    { id: "auth", label: "Cuenta" },
    { id: "pago", label: "Pago" },
    { id: "listo", label: "Listo" },
  ];
  const idx = pasos.findIndex((p) => p.id === actual);
  return (
    <div className="mb-6 flex gap-1 text-xs">
      {pasos.map((p, i) => (
        <span
          key={p.id}
          className={`flex-1 rounded-md py-1.5 text-center ${
            i === idx
              ? "bg-brand-100 text-brand-700"
              : i < idx
                ? "text-green-700"
                : "text-stone-400"
          }`}
        >
          {p.label}
        </span>
      ))}
    </div>
  );
}

function Cola({ onSkip }: { onSkip: () => void }) {
  return (
    <section className="py-10 text-center">
      <h1 className="text-xl font-semibold text-stone-800">
        Estas en la cola de espera
      </h1>
      <p className="mt-1 text-stone-500">
        Organizamos el ingreso para que el sistema no se sature. Esperando tu
        turno...
      </p>
      <div className="mx-auto mt-5 h-2 w-64 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-brand-500" />
      </div>
      <button
        onClick={onSkip}
        className="mt-5 text-sm text-stone-500 underline hover:text-brand-600"
      >
        Saltar (demo)
      </button>
    </section>
  );
}

function AuthInline({ onAuth }: { onAuth: (nombre: string) => void }) {
  const [modo, setModo] = useState<"login" | "registro">("login");
  const [form, setForm] = useState({
    dni: "",
    nombre: "",
    apellido: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set(campo: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [campo]: e.target.value });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const url = modo === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload =
      modo === "login" ? { email: form.email, password: form.password } : form;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "No se pudo continuar.");
      return;
    }
    onAuth(data.user.nombre);
  }

  return (
    <section>
      <h1 className="text-2xl font-bold text-stone-900">
        {modo === "login" ? "Ingresa para continuar" : "Crea tu cuenta"}
      </h1>
      <p className="mt-1 text-sm text-stone-500">
        Necesitamos tu DNI para validar el limite de entradas.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        {modo === "registro" && (
          <>
            <input
              className={input}
              placeholder="DNI"
              inputMode="numeric"
              value={form.dni}
              onChange={set("dni")}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className={input}
                placeholder="Nombre"
                value={form.nombre}
                onChange={set("nombre")}
                required
              />
              <input
                className={input}
                placeholder="Apellido"
                value={form.apellido}
                onChange={set("apellido")}
                required
              />
            </div>
          </>
        )}
        <input
          className={input}
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={set("email")}
          required
        />
        <input
          className={input}
          type="password"
          placeholder="Contrasena"
          value={form.password}
          onChange={set("password")}
          required
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-brand-600 px-4 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {loading
            ? "Procesando..."
            : modo === "login"
              ? "Ingresar y continuar"
              : "Crear cuenta y continuar"}
        </button>
      </form>
      <button
        onClick={() => {
          setModo(modo === "login" ? "registro" : "login");
          setError(null);
        }}
        className="mt-3 text-sm text-brand-600 hover:underline"
      >
        {modo === "login"
          ? "No tenes cuenta? Registrate"
          : "Ya tenes cuenta? Ingresa"}
      </button>
    </section>
  );
}

function Pago({
  reserva,
  loading,
  onPagar,
  onExpirar,
}: {
  reserva: { ticketIds: string[]; holdExpiresAt: string; total: number };
  loading: boolean;
  onPagar: () => void;
  onExpirar: () => void;
}) {
  const [restante, setRestante] = useState(0);

  useEffect(() => {
    const fin = new Date(reserva.holdExpiresAt).getTime();
    const tick = () => {
      const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
      setRestante(s);
      if (s <= 0) onExpirar();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [reserva, onExpirar]);

  const mm = Math.floor(restante / 60);
  const ss = String(restante % 60).padStart(2, "0");

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-stone-900">Pago</h1>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-800">
          {mm}:{ss}
        </span>
      </div>
      <p className="mt-1 text-sm text-stone-500">
        Tenes este tiempo para completar la compra o se liberan las butacas.
      </p>

      <div className="mt-5 rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex justify-between">
          <span className="text-stone-500">
            {reserva.ticketIds.length} butaca(s)
          </span>
          <strong>{pesos(reserva.total)}</strong>
        </div>
      </div>

      <button
        onClick={onPagar}
        disabled={loading}
        className="mt-4 w-full rounded-lg bg-[#009ee3] px-4 py-3 font-medium text-white hover:brightness-95 disabled:opacity-50"
      >
        {loading ? "Procesando..." : "Pagar con Mercado Pago (simulado)"}
      </button>
      <p className="mt-2 text-center text-xs text-stone-400">
        Pago simulado para la demo. Se integra Mercado Pago real mas adelante.
      </p>
    </section>
  );
}
