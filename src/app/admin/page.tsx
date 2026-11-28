"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SECTORES, type SectorTipo } from "@/lib/config";
import { numero, pesos } from "@/lib/format";

type SectorStat = {
  tipo: SectorTipo;
  capacidad: number;
  vendidas: number;
  usadas: number;
  disponibles: number;
  recaudacion: number;
};
type Stats = {
  orden: number;
  nombre: string;
  porSector: SectorStat[];
  totales: {
    vendidas: number;
    usadas: number;
    capacidad: number;
    recaudacion: number;
  };
};

export default function AdminPage() {
  const [orden, setOrden] = useState(1);
  const [stats, setStats] = useState<Stats | null>(null);
  const [noAutorizado, setNoAutorizado] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/stats?orden=${orden}`)
      .then(async (r) => {
        if (r.status === 403) {
          setNoAutorizado(true);
          return null;
        }
        return r.json();
      })
      .then((d) => d && setStats(d))
      .catch(() => {});
  }, [orden]);

  if (noAutorizado) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-stone-600">
          Necesitas una cuenta de administrador para ver este panel.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-md bg-brand-600 px-4 py-2 text-white"
        >
          Ingresar como admin
        </Link>
        <p className="mt-3 text-xs text-stone-400">
          Demo: admin@serenata.local / admin1234
        </p>
      </div>
    );
  }

  const maxVendidas = stats
    ? Math.max(1, ...stats.porSector.map((s) => s.vendidas))
    : 1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-stone-900">Panel de administracion</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/contenido"
            className="text-sm text-brand-600 hover:underline"
          >
            Gestionar contenido →
          </Link>
          <div className="flex gap-1">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                onClick={() => setOrden(n)}
                className={`rounded-full px-3 py-1 text-sm ${
                  n === orden
                    ? "bg-brand-600 text-white"
                    : "border border-stone-300 bg-white text-stone-700"
                }`}
              >
                Noche {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!stats ? (
        <p className="mt-6 text-stone-500">Cargando...</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metrica label="Vendidas" valor={numero(stats.totales.vendidas)} />
            <Metrica label="Recaudacion" valor={pesos(stats.totales.recaudacion)} />
            <Metrica label="Ingresaron" valor={numero(stats.totales.usadas)} />
            <Metrica
              label="Disponibles"
              valor={numero(stats.totales.capacidad - stats.totales.vendidas)}
            />
          </div>

          <div className="mt-6 rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="mb-3 font-medium text-stone-800">Ventas por sector</h2>
            <div className="space-y-3">
              {stats.porSector.map((s) => {
                const meta = SECTORES[s.tipo];
                return (
                  <div key={s.tipo} className="flex items-center gap-3 text-sm">
                    <span className="w-24 text-stone-600">{meta.label}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(s.vendidas / maxVendidas) * 100}%`,
                          backgroundColor: meta.color,
                        }}
                      />
                    </div>
                    <span className="w-16 text-right">{numero(s.vendidas)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="mb-3 font-medium text-stone-800">Recaudacion por sector</h2>
            <table className="w-full text-sm">
              <tbody>
                {stats.porSector.map((s) => (
                  <tr key={s.tipo} className="border-t border-stone-100">
                    <td className="py-2 text-stone-600">{SECTORES[s.tipo].label}</td>
                    <td className="py-2 text-right text-stone-500">
                      {numero(s.vendidas)} vend.
                    </td>
                    <td className="py-2 text-right font-medium">
                      {pesos(s.recaudacion)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Metrica({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rounded-lg bg-stone-100 p-4">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-stone-900">{valor}</p>
    </div>
  );
}
