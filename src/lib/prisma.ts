import { PrismaClient } from "@prisma/client";

// Reutiliza una sola instancia de PrismaClient en desarrollo para evitar
// agotar las conexiones cuando Next.js recarga en caliente.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
