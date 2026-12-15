import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  prismaModels?: string;
};

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

function getClient() {
  if (process.env.NODE_ENV === "production") return createClient();

  // Next.js keeps globals across hot reloads, even after prisma generate adds models.
  const models = Object.keys(Prisma.ModelName).join(",");
  const cached = globalForPrisma.prisma;
  if (cached && globalForPrisma.prismaModels === models) return cached;

  const client = createClient();
  globalForPrisma.prisma = client;
  globalForPrisma.prismaModels = models;
  if (cached) void cached.$disconnect().catch(() => console.warn("Failed to close stale Prisma client"));
  return client;
}

export const prisma = getClient();
