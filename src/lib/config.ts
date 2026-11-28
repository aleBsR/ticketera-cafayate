// Reglas de negocio y metadatos de sectores, en un solo lugar para poder
// ajustarlos facil cuando la organizacion defina los numeros finales.

/** Maximo de entradas por DNI y por noche. */
export const MAX_TICKETS_POR_DNI = 2;

/** Minutos que dura la reserva temporal antes de liberarse. */
export const HOLD_MINUTES = 10;

/** Descuento para residentes de Cafayate (se validara con RENAPER). */
export const DESCUENTO_CAFAYATE = 0.3;

export const SECTORES = {
  PREFERENCIAL: {
    label: "Preferencial",
    color: "#378ADD",
    descripcion: "Frente al escenario",
  },
  PLATEA: {
    label: "Platea",
    color: "#639922",
    descripcion: "Sector con asientos",
  },
  POPULAR: {
    label: "Popular",
    color: "#E24B4A",
    descripcion: "Campo general",
  },
} as const;

export type SectorTipo = keyof typeof SECTORES;

export const SECTOR_TIPOS = Object.keys(SECTORES) as SectorTipo[];

export function esSectorValido(tipo: string): tipo is SectorTipo {
  return tipo in SECTORES;
}
