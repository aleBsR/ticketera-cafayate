export const pesos = (n: number) =>
  "$" + Math.round(n).toLocaleString("es-AR");

export const numero = (n: number) => Math.round(n).toLocaleString("es-AR");

export const fechaLarga = (d: Date | string) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(d));
