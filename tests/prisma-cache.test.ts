import { afterEach, expect, it, vi } from "vitest";

afterEach(async () => {
  const cache = globalThis as typeof globalThis & {
    prisma?: { $disconnect(): Promise<void> };
  };
  await cache.prisma?.$disconnect();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("replaces a cached client from before DemoUsage and reuses the new one on hot reload", async () => {
  vi.stubEnv("NODE_ENV", "development");
  // Instantiating a client and inspecting delegates doesn't need a database.
  vi.stubEnv("DATABASE_URL", "postgresql://localhost:5432/pmdeck_test");
  const stale = { $disconnect: vi.fn().mockResolvedValue(undefined) };
  vi.stubGlobal("prisma", stale);
  vi.stubGlobal("prismaModels", "User,Workspace,UsageEvent");

  const { prisma } = await import("@/lib/prisma");
  expect(prisma).not.toBe(stale);
  expect(stale.$disconnect).toHaveBeenCalledOnce();
  expect(prisma.demoUsage.findMany).toBeTypeOf("function");
  expect(prisma.demoUsage.upsert).toBeTypeOf("function");

  vi.resetModules();
  const reloaded = await import("@/lib/prisma");
  expect(reloaded.prisma).toBe(prisma);
});
