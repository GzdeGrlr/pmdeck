import { beforeEach, describe, expect, it, vi } from "vitest";

const { HttpError } = vi.hoisted(() => {
  class HttpError extends Error {
    constructor(
      public readonly status: number,
      message: string,
    ) {
      super(message);
      this.name = "HttpError";
    }
  }
  return { HttpError };
});

vi.mock("@/lib/authz", () => ({
  HttpError,
  requireUser: vi.fn(),
  requireWorkspaceMember: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    project: { findFirst: vi.fn() },
    document: { findFirst: vi.fn(), create: vi.fn() },
    generatedOutput: { create: vi.fn() },
  },
}));

vi.mock("@/lib/rate-limit", () => ({
  checkGenerationRateLimit: vi.fn(),
  recordGenerationAttempt: vi.fn(),
  recordGeneration: vi.fn(),
  generationsUsedThisMonth: vi.fn(),
}));

vi.mock("@/lib/crypto", () => ({
  encryptText: vi.fn((text: string) => `enc:${text}`),
  decryptText: vi.fn((payload: string) => payload.replace(/^enc:/, "")),
  sha256: vi.fn(() => "hash"),
}));

const { mockStreamGenerate } = vi.hoisted(() => ({
  mockStreamGenerate: vi.fn(),
}));

vi.mock("@/lib/llm", () => ({
  getLLMProvider: vi.fn(() => ({
    name: "mock",
    model: "mock-1",
    streamGenerate: mockStreamGenerate,
  })),
  LLMRefusalError: class LLMRefusalError extends Error {},
}));

vi.mock("@/lib/audit", () => ({
  audit: vi.fn(),
  clientIp: vi.fn(() => null),
}));

import { POST } from "@/app/api/generate/route";
import { requireUser, requireWorkspaceMember } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import {
  checkGenerationRateLimit,
  generationsUsedThisMonth,
  recordGeneration,
} from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { PlanTier } from "@/generated/prisma/enums";

const mockedRequireUser = vi.mocked(requireUser);
const mockedRequireMember = vi.mocked(requireWorkspaceMember);
const mockedRateLimit = vi.mocked(checkGenerationRateLimit);
const mockedUsed = vi.mocked(generationsUsedThisMonth);
const mockedRecordGeneration = vi.mocked(recordGeneration);
const mockedDocCreate = vi.mocked(prisma.document.create);
const mockedOutputCreate = vi.mocked(prisma.generatedOutput.create);
const mockedAudit = vi.mocked(audit);

function request(body: unknown) {
  return new Request("http://localhost/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) as any;
}

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    workspaceId: "ws1",
    text: "Meeting notes: we need CSV import for admins.",
    type: "PRD",
    tone: "DETAILED",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedRequireUser.mockResolvedValue({ userId: "u1", email: null, name: null });
  mockedRequireMember.mockResolvedValue({
    plan: PlanTier.PRO,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  mockedRateLimit.mockResolvedValue({ ok: true });
  mockedUsed.mockResolvedValue(0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mockedDocCreate.mockResolvedValue({ id: "doc1" } as any);
  mockedOutputCreate.mockResolvedValue({
    id: "out1",
    model: "mock/mock-1",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  mockStreamGenerate.mockImplementation(async function* () {
    yield "# CSV Import PRD\n\n";
    yield "## Problem\nOps teams email spreadsheets.";
  });
});

describe("POST /api/generate", () => {
  it("rejects an invalid body with 400", async () => {
    const res = await POST(request({ workspaceId: "ws1", type: "PRD" }));
    expect(res.status).toBe(400);
  });

  it("returns 429 with Retry-After when rate limited", async () => {
    mockedRateLimit.mockResolvedValue({
      ok: false,
      reason: "Too fast.",
      retryAfterSeconds: 60,
    });
    const res = await POST(request(validBody()));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("60");
  });

  it("blocks gated output types on the Free plan with 403", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedRequireMember.mockResolvedValue({ plan: PlanTier.FREE } as any);
    const res = await POST(request(validBody({ type: "JIRA_TICKETS" })));
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toMatch(/Free plan/i);
  });

  it("blocks generation when the monthly quota is exhausted", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedRequireMember.mockResolvedValue({ plan: PlanTier.FREE } as any);
    mockedUsed.mockResolvedValue(3);
    const res = await POST(request(validBody()));
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toMatch(/3 generations/);
  });

  it("propagates the 404 from a failed workspace membership check", async () => {
    mockedRequireMember.mockRejectedValue(new HttpError(404, "Workspace not found."));
    const res = await POST(request(validBody()));
    expect(res.status).toBe(404);
  });

  it("streams SSE, persists the output, and records usage on the happy path", async () => {
    const res = await POST(request(validBody()));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/event-stream");

    const text = await res.text();
    expect(text).toContain("CSV Import PRD");
    expect(text).toContain('"done":true');
    expect(text).toContain('"outputId":"out1"');

    // Pasted text is persisted encrypted as a Document.
    expect(mockedDocCreate).toHaveBeenCalledTimes(1);
    const docData = mockedDocCreate.mock.calls[0]![0]!.data;
    expect(String(docData.contentEncrypted)).toMatch(/^enc:/);

    // Output row, quota usage, and audit trail are all written.
    expect(mockedOutputCreate).toHaveBeenCalledTimes(1);
    const outputData = mockedOutputCreate.mock.calls[0]![0]!.data;
    expect(outputData.type).toBe("PRD");
    expect(outputData.title).toBe("CSV Import PRD");
    expect(mockedRecordGeneration).toHaveBeenCalledWith("u1", "ws1");
    expect(mockedAudit).toHaveBeenCalledTimes(1);
  });

  it("reports a generic error over SSE when the model fails mid-stream", async () => {
    mockStreamGenerate.mockImplementation(async function* () {
      yield "partial";
      throw new Error("provider exploded");
    });
    const res = await POST(request(validBody()));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("Generation failed");
    expect(text).not.toContain("provider exploded");
    expect(mockedRecordGeneration).not.toHaveBeenCalled();
  });
});
