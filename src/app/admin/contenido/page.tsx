"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  TIPOS_PUBLICACION,
  TIPO_AYUDA,
  TIPO_LABEL,
  type TipoPublicacion,
} from "@/lib/contenido";

type Pub = {
  id: string;
  tipo: TipoPublicacion;
  titulo: string | null;
  cuerpo: string | null;
  imagenUrl: string | null;
  enlace: string | null;
  orden: number;
  visible: boolean;
};

const input =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

const vacio = {
  tipo: "NOTICIA" as TipoPublicacion,
  titulo: "",
  cuerpo: "",
  imagenUrl: "",
  enlace: "",
  orden: 0,
  visible: true,
};

export default function AdminContenidoPage() {
  const [pubs, setPubs] = useState<Pub[] | null>(null);
  const [noAutorizado, setNoAutorizado] = useState(false);
  const [form, setForm] = useState({ ...vacio });
  const [editId, setEditId] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    const r = await fetch("/api/admin/contenido");
    if (r.status === 403) {
      setNoAutorizado(true);
      return;
    }
    const d = await r.json();
    setPubs(d.publicaciones ?? []);
  }

  useEffect(() => {
    cargar();
  }, []);

  function resetForm() {
    setForm({ ...vacio });
    setEditId(null);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const url = editId
      ? `/api/admin/contenido/${editId}`
      : "/api/admin/contenido";
    const method = editId ? "PATCH" : "POST";
    await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orden: Number(form.orden) || 0,
      }),
    });
    setGuardando(false);
    resetForm();
    cargar();
  }

  function editar(p: Pub) {
    setEditId(p.id);
    setForm({
      tipo: p.tipo,
      titulo: p.titulo ?? "",
      cuerpo: p.cuerpo ?? "",
      imagenUrl: p.imagenUrl ?? "",
      enlace: p.enlace ?? "",
      orden: p.orden,
      visible: p.visible,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleVisible(p: Pub) {
    await fetch(`/api/admin/contenido/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !p.visible }),
    });
    cargar();
  }

  async function eliminar(p: Pub) {
    if (!confirm("Eliminar esta publicacion?")) return;
    await fetch(`/api/admin/contenido/${p.id}`, { method: "DELETE" });
    cargar();
  }

  if (noAutorizado) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-stone-600">Necesitas ser administrador.</p>
        <Link href="/login" className="mt-4 inline-block rounded-md bg-brand-600 px-4 py-2 text-white">
          Ingresar
        </Link>
      </div>
    );
  }

  const esNoticia = form.tipo === "NOTICIA";
  const esSponsor = form.tipo === "SPONSOR";
  const esAnuncio = form.tipo === "ANUNCIO";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-stone-900">Contenido del inicio</h1>
        <Link href="/admin" className="text-sm text-brand-600 hover:underline">
          ← Volver al panel
        </Link>
      </div>

      <form
        onSubmit={guardar}
        className="mt-5 space-y-3 rounded-xl border border-stone-200 bg-white p-5"
      >
        <h2 className="font-medium text-stone-800">
          {editId ? "Editar publicacion" : "Nueva publicacion"}
        </h2>

        <div>
          <label className="mb-1 block text-sm text-stone-600">Tipo</label>
          <select
            className={input}
            value={form.tipo}
            onChange={(e) =>
              setForm({ ...form, tipo: e.target.value as TipoPublicacion })
            }
          >
            {TIPOS_PUBLICACION.map((t) => (
              <option key={t} value={t}>
                {TIPO_LABEL[t]}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-stone-400">{TIPO_AYUDA[form.tipo]}</p>
        </div>

        {(esNoticia || esSponsor) && (
          <input
            className={input}
            placeholder={esSponsor ? "Nombre del sponsor" : "Titulo"}
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
          />
        )}

        {(esNoticia || esAnuncio) && (
          <textarea
            className={`${input} min-h-20`}
            placeholder={esAnuncio ? "Mensaje del anuncio" : "Texto de la noticia"}
            value={form.cuerpo}
            onChange={(e) => setForm({ ...form, cuerpo: e.target.value })}
          />
        )}

        {(esNoticia || esSponsor) && (
          <input
            className={input}
            placeholder={esSponsor ? "URL del logo" : "URL de la imagen (opcional)"}
            value={form.imagenUrl}
            onChange={(e) => setForm({ ...form, imagenUrl: e.target.value })}
          />
        )}

        {(esNoticia || esSponsor || esAnuncio) && (
          <input
            className={input}
            placeholder={esSponsor ? "Enlace al sitio del sponsor" : "Enlace (opcional)"}
            value={form.enlace}
            onChange={(e) => setForm({ ...form, enlace: e.target.value })}
          />
        )}

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Orden
            <input
              type="number"
              className="w-20 rounded-md border border-stone-300 px-2 py-1"
              value={form.orden}
              onChange={(e) =>
                setForm({ ...form, orden: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={form.visible}
              onChange={(e) => setForm({ ...form, visible: e.target.checked })}
            />
            Visible
          </label>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={guardando}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {guardando ? "Guardando..." : editId ? "Guardar cambios" : "Crear"}
          </button>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-md border border-stone-300 px-4 py-2 text-sm text-stone-600"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="mt-6 space-y-2">
        {pubs === null && <p className="text-stone-500">Cargando...</p>}
        {pubs?.length === 0 && (
          <p className="text-stone-500">Todavia no hay publicaciones.</p>
        )}
        {pubs?.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white p-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                  {TIPO_LABEL[p.tipo]}
                </span>
                {!p.visible && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">
                    Oculto
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-sm text-stone-800">
                {p.titulo || p.cuerpo || "(sin titulo)"}
              </p>
            </div>
            <div className="flex shrink-0 gap-2 text-sm">
              <button
                onClick={() => toggleVisible(p)}
                className="rounded-md border border-stone-300 px-2 py-1 text-stone-600"
              >
                {p.visible ? "Ocultar" : "Mostrar"}
              </button>
              <button
                onClick={() => editar(p)}
                className="rounded-md border border-stone-300 px-2 py-1 text-stone-600"
              >
                Editar
              </button>
              <button
                onClick={() => eliminar(p)}
                className="rounded-md border border-red-200 px-2 py-1 text-red-600"
              >
                Borrar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
