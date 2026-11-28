import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

async function main() {
  const noches = [
    { orden: 1, nombre: "Noche 1 - Jueves", fecha: new Date("2027-02-25T22:00:00") },
    { orden: 2, nombre: "Noche 2 - Viernes", fecha: new Date("2027-02-26T22:00:00") },
    { orden: 3, nombre: "Noche 3 - Sabado", fecha: new Date("2027-02-27T22:00:00") },
  ];

  // Cada sector es numerado: capacidad = filas x butacas por fila.
  const sectores = [
    { tipo: "PREFERENCIAL", precio: 60000, filas: 6, butacasPorFila: 16 },
    { tipo: "PLATEA", precio: 40000, filas: 10, butacasPorFila: 24 },
    { tipo: "POPULAR", precio: 25000, filas: 16, butacasPorFila: 30 },
  ];

  for (const n of noches) {
    const ev = await prisma.event.upsert({
      where: { orden: n.orden },
      update: { nombre: n.nombre, fecha: n.fecha },
      create: n,
    });
    for (const s of sectores) {
      const capacidad = s.filas * s.butacasPorFila;
      const datos = {
        precio: s.precio,
        capacidad,
        numerado: true,
        filas: s.filas,
        butacasPorFila: s.butacasPorFila,
      };
      const sector = await prisma.sector.upsert({
        where: { eventId_tipo: { eventId: ev.id, tipo: s.tipo } },
        update: datos,
        create: { eventId: ev.id, tipo: s.tipo, ...datos },
      });

      // Generar las butacas solo si el sector no las tiene (idempotente).
      const yaTiene = await prisma.seat.count({ where: { sectorId: sector.id } });
      if (yaTiene === 0) {
        const butacas = [];
        for (let f = 0; f < s.filas; f++) {
          const fila = String.fromCharCode(65 + f); // A, B, C...
          for (let num = 1; num <= s.butacasPorFila; num++) {
            butacas.push({ sectorId: sector.id, fila, numero: num });
          }
        }
        await prisma.seat.createMany({ data: butacas });
      }
    }
  }

  const passwordHash = await hashPassword("admin1234");
  await prisma.user.upsert({
    where: { email: "admin@serenata.local" },
    update: { passwordHash, role: "admin" },
    create: {
      dni: "00000000",
      nombre: "Admin",
      apellido: "Serenata",
      email: "admin@serenata.local",
      passwordHash,
      role: "admin",
    },
  });

  const contenido = [
    {
      id: "seed-anuncio-1",
      tipo: "ANUNCIO",
      cuerpo: "Ya estan a la venta las entradas para las tres noches.",
      orden: 0,
    },
    {
      id: "seed-noticia-1",
      tipo: "NOTICIA",
      titulo: "Se suma el Chaqueno Palavecino a la grilla",
      cuerpo: "El cantante salteno cerrara la segunda noche de la Serenata.",
      imagenUrl: "https://picsum.photos/seed/serenata1/600/400",
      orden: 1,
    },
    {
      id: "seed-noticia-2",
      tipo: "NOTICIA",
      titulo: "Como llegar a Cafayate",
      cuerpo: "A 180 km de Salta capital por la RN 68, en pleno Valle Calchaqui.",
      imagenUrl: "https://picsum.photos/seed/serenata2/600/400",
      orden: 2,
    },
    {
      id: "seed-sponsor-1",
      tipo: "SPONSOR",
      titulo: "Bodega El Torrontes",
      imagenUrl: "https://placehold.co/200x80?text=Bodega",
      enlace: "https://example.com",
      orden: 1,
    },
    {
      id: "seed-sponsor-2",
      tipo: "SPONSOR",
      titulo: "Turismo Salta",
      imagenUrl: "https://placehold.co/200x80?text=Turismo+Salta",
      enlace: "https://example.com",
      orden: 2,
    },
  ];
  for (const c of contenido) {
    await prisma.publicacion.upsert({
      where: { id: c.id },
      update: c,
      create: c,
    });
  }

  console.log(
    "Seed completo: 3 noches, 3 sectores c/u, contenido de ejemplo. Admin: admin@serenata.local / admin1234",
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
