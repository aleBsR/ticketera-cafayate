// Tipos de contenido editable que el admin maneja desde el panel.

export const TIPOS_PUBLICACION = ["ANUNCIO", "NOTICIA", "SPONSOR"] as const;
export type TipoPublicacion = (typeof TIPOS_PUBLICACION)[number];

export const TIPO_LABEL: Record<TipoPublicacion, string> = {
  ANUNCIO: "Anuncio destacado",
  NOTICIA: "Noticia",
  SPONSOR: "Sponsor",
};

export const TIPO_AYUDA: Record<TipoPublicacion, string> = {
  ANUNCIO: "Aviso corto y visible arriba del inicio (ej: 'Noche 2 agotada').",
  NOTICIA: "Novedad con titulo, texto e imagen.",
  SPONSOR: "Logo o banner con enlace al sitio del sponsor.",
};

export function esTipoValido(t: string): t is TipoPublicacion {
  return (TIPOS_PUBLICACION as readonly string[]).includes(t);
}
