import { PrismaClient } from "@prisma/client";

declare global {
  var __localPrisma: PrismaClient | undefined;
}

export const localDb =
  globalThis.__localPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__localPrisma = localDb;
}
