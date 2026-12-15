import { describe, expect, it } from "vitest";
import {
  PLANS,
  canExport,
  canUploadFiles,
  canUseOutputType,
  currentMonthStart,
  limitsFor,
  withinMemberLimit,
  withinMonthlyGenerationLimit,
  withinProjectLimit,
} from "@/lib/plans";
import { OutputType, PlanTier } from "@/generated/prisma/enums";

describe("plan limits", () => {
  it("keeps the same demo allowance after either test upgrade", () => {
    expect(PLANS.FREE.generationsPerMonth).toBe(3);
    expect(PLANS.PRO.generationsPerMonth).toBe(3);
    expect(PLANS.TEAM.generationsPerMonth).toBe(3);
  });

  it("enforces the monthly generation quota boundary", () => {
    expect(withinMonthlyGenerationLimit(PlanTier.FREE, 2)).toBe(true);
    expect(withinMonthlyGenerationLimit(PlanTier.FREE, 3)).toBe(false);
    expect(withinMonthlyGenerationLimit(PlanTier.FREE, 4)).toBe(false);
    expect(withinMonthlyGenerationLimit(PlanTier.PRO, 2)).toBe(true);
    expect(withinMonthlyGenerationLimit(PlanTier.PRO, 3)).toBe(false);
  });

  it("gates output types on the Free plan", () => {
    expect(canUseOutputType(PlanTier.FREE, OutputType.PRD)).toBe(true);
    expect(canUseOutputType(PlanTier.FREE, OutputType.USER_STORIES)).toBe(true);
    expect(canUseOutputType(PlanTier.FREE, OutputType.JIRA_TICKETS)).toBe(false);
    expect(canUseOutputType(PlanTier.FREE, OutputType.QA_TEST_CASES)).toBe(false);
    expect(canUseOutputType(PlanTier.FREE, OutputType.FIGMA_PROMPT)).toBe(false);
  });

  it("allows every output type on Pro and Team", () => {
    for (const type of Object.values(OutputType)) {
      expect(canUseOutputType(PlanTier.PRO, type)).toBe(true);
      expect(canUseOutputType(PlanTier.TEAM, type)).toBe(true);
    }
  });

  it("gates file uploads to paid plans", () => {
    expect(canUploadFiles(PlanTier.FREE)).toBe(false);
    expect(canUploadFiles(PlanTier.PRO)).toBe(true);
    expect(canUploadFiles(PlanTier.TEAM)).toBe(true);
  });

  it("gates export formats", () => {
    expect(canExport(PlanTier.FREE, "md")).toBe(false);
    expect(canExport(PlanTier.FREE, "pdf")).toBe(false);
    expect(canExport(PlanTier.PRO, "pdf")).toBe(true);
    expect(canExport(PlanTier.TEAM, "csv")).toBe(true);
  });

  it("enforces project limits (Team is unlimited)", () => {
    expect(withinProjectLimit(PlanTier.FREE, 1)).toBe(true);
    expect(withinProjectLimit(PlanTier.FREE, 2)).toBe(false);
    expect(withinProjectLimit(PlanTier.PRO, 49)).toBe(true);
    expect(withinProjectLimit(PlanTier.PRO, 50)).toBe(false);
    expect(withinProjectLimit(PlanTier.TEAM, 10_000)).toBe(true);
  });

  it("enforces member limits", () => {
    expect(withinMemberLimit(PlanTier.FREE, 1)).toBe(false);
    expect(withinMemberLimit(PlanTier.PRO, 1)).toBe(false);
    expect(withinMemberLimit(PlanTier.TEAM, 9)).toBe(true);
    expect(withinMemberLimit(PlanTier.TEAM, 10)).toBe(false);
  });

  it("computes the UTC month start for the quota window", () => {
    const now = new Date(Date.UTC(2026, 6, 15, 13, 45));
    expect(currentMonthStart(now).toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });

  it("returns limits for every tier", () => {
    for (const tier of Object.values(PlanTier)) {
      expect(limitsFor(tier)).toBe(PLANS[tier]);
    }
  });
});
