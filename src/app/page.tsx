import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { disponibilidadEvento } from "@/lib/tickets";
import { SECTORES, type SectorTipo } from "@/lib/config";
import { fechaLarga, numero, pesos } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [eventos, publicaciones] = await Promise.all([
    prisma.event.findMany({ orderBy: { orden: "asc" } }),
    prisma.publicacion.findMany({
      where: { visible: true },
      orderBy: [{ orden: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const primera = eventos[0]
    ? await disponibilidadEvento(eventos[0].orden)
    : null;

  const anuncios = publicaciones.filter((p) => p.tipo === "ANUNCIO");
  const noticias = publicaciones.filter((p) => p.tipo === "NOTICIA");
  const sponsors = publicaciones.filter((p) => p.tipo === "SPONSOR");

  return (
    <div className="mx-auto max-w-5xl px-4">
      {anuncios.length > 0 && (
        <div className="space-y-2 pt-4">
          {anuncios.map((a) => (
            <div
              key={a.id}
              className="rounded-lg border border-brand-100 bg-brand-50 px-4 py-2 text-sm text-brand-700"
            >
              {a.enlace ? (
                <a href={a.enlace} className="hover:underline">
                  {a.cuerpo}
                </a>
              ) : (
                a.cuerpo
              )}
            </div>
          ))}
        </div>
      )}

      <section className="py-14 text-center">
        <p className="text-sm font-medium uppercase tracking-wider text-brand-600">
          Valles Calchaquies · Salta
        </p>
        <h1 className="mt-3 text-4xl font-bold text-stone-900 sm:text-5xl">
          Serenata de Cafayate
        </h1>
        <p className="mt-3 text-lg text-stone-600">
          Tres noches de folclore bajo el cielo de los Valles Calchaquies.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {eventos.map((e) => (
            <span
              key={e.id}
              className="rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm capitalize text-stone-700"
            >
              {fechaLarga(e.fecha)}
            </span>
          ))}
        </div>

        <div className="mt-8">
          <Link
            href="/reservar"
            className="inline-flex items-center rounded-lg bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700"
          >
            Reservar entradas
          </Link>
          <p className="mt-2 text-sm text-stone-500">
            Maximo 2 entradas por persona (se valida por DNI).
          </p>
        </div>
      </section>

      {primera && (
        <section className="pb-12">
          <h2 className="mb-4 text-xl font-semibold text-stone-800">
            Sectores y precios
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {primera.sectores.map((s) => {
              const meta = SECTORES[s.tipo as SectorTipo];
              return (
                <div
                  key={s.tipo}
                  className="rounded-xl border border-stone-200 bg-white p-5"
                >
                  <span
                    className="inline-block rounded-full px-3 py-1 text-xs font-medium text-white"
                    style={{ backgroundColor: meta.color }}
                  >
                    {meta.label}
                  </span>
                  <p className="mt-3 text-2xl font-bold text-stone-900">
                    {pesos(s.precio)}
                  </p>
                  <p className="mt-1 text-sm text-stone-500">
                    {meta.descripcion}
                  </p>
                  <p className="mt-3 text-sm text-stone-600">
                    {numero(s.disponibles)} disponibles
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {noticias.length > 0 && (
        <section className="pb-12">
          <h2 className="mb-4 text-xl font-semibold text-stone-800">Novedades</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {noticias.map((n) => (
              <article
                key={n.id}
                className="overflow-hidden rounded-xl border border-stone-200 bg-white"
              >
                {n.imagenUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={n.imagenUrl}
                    alt={n.titulo ?? "Noticia"}
                    className="h-40 w-full object-cover"
                  />
                )}
                <div className="p-4">
                  <h3 className="font-semibold text-stone-900">{n.titulo}</h3>
                  {n.cuerpo && (
                    <p className="mt-1 text-sm text-stone-600">{n.cuerpo}</p>
                  )}
                  {n.enlace && (
                    <a
                      href={n.enlace}
                      className="mt-2 inline-block text-sm text-brand-600 hover:underline"
                    >
                      Leer mas →
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {sponsors.length > 0 && (
        <section className="border-t border-stone-200 py-10">
          <h2 className="mb-4 text-center text-sm font-medium uppercase tracking-wider text-stone-500">
            Con el apoyo de
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-6">
            {sponsors.map((s) => {
              const contenido = s.imagenUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={s.imagenUrl}
                  alt={s.titulo ?? "Sponsor"}
                  className="h-12 w-auto object-contain grayscale transition hover:grayscale-0"
                />
              ) : (
                <span className="text-stone-600">{s.titulo}</span>
              );
              return s.enlace ? (
                <a key={s.id} href={s.enlace} title={s.titulo ?? undefined}>
                  {contenido}
                </a>
              ) : (
                <div key={s.id}>{contenido}</div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
