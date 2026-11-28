"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SECTORES, type SectorTipo } from "@/lib/config";
import { pesos } from "@/lib/format";

type Entrada = {
  id: string;
  sector: SectorTipo;
  noche: number;
  nocheNombre: string;
  estado: string;
  precio: number;
  butaca: string | null;
  qr: string;
};

export default function MisEntradasPage() {
  const [entradas, setEntradas] = useState<Entrada[] | null>(null);
  const [noAuth, setNoAuth] = useState(false);

  useEffect(() => {
    fetch("/api/mis-entradas")
      .then(async (r) => {
        if (r.status === 401) {
          setNoAuth(true);
          return { entradas: [] };
        }
        return r.json();
      })
      .then((d) => setEntradas(d.entradas ?? []))
      .catch(() => setEntradas([]));
  }, []);

  if (noAuth) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-stone-600">Tenes que iniciar sesion para ver tus entradas.</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-md bg-brand-600 px-4 py-2 text-white"
        >
          Ingresar
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-stone-900">Mis entradas</h1>

      {entradas === null && <p className="mt-4 text-stone-500">Cargando...</p>}

      {entradas && entradas.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 p-8 text-center text-stone-500">
          Todavia no tenes entradas.{" "}
          <Link href="/reservar" className="text-brand-600 hover:underline">
            Conseguí las tuyas
          </Link>
          .
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {entradas?.map((e) => {
          const meta = SECTORES[e.sector];
          const usada = e.estado === "USADA";
          return (
            <div
              key={e.id}
              className="rounded-xl border border-stone-200 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                  style={{ backgroundColor: meta.color }}
                >
                  {meta.label}
                </span>
                {usada && (
                  <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-600">
                    Usada
                  </span>
                )}
              </div>
              <Image
                src={e.qr}
                alt="QR de la entrada"
                width={200}
                height={200}
                className={`mx-auto my-3 h-44 w-44 ${usada ? "opacity-30" : ""}`}
                unoptimized
              />
              <p className="text-sm text-stone-600">{e.nocheNombre}</p>
              {e.butaca && (
                <p className="text-sm text-stone-500">Butaca {e.butaca}</p>
              )}
              <p className="text-sm text-stone-500">{pesos(e.precio)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
