import { DEMO } from "@/lib/demo";
import { OutputType, PlanTier } from "@/generated/prisma/enums";

export type ExportFormat = "md" | "pdf" | "csv";

export interface PlanLimits {
  label: string;
  priceMonthlyUsd: number;
  generationsPerMonth: number;
  maxProjects: number;
  maxMembers: number;
  fileUploads: boolean;
  allowedOutputTypes: OutputType[];
  /** Downloadable export formats. Copy-as-markdown is available on every plan. */
  exportFormats: ExportFormat[];
  auditLogView: boolean;
  customTemplates: boolean;
}

const ALL_OUTPUT_TYPES = Object.values(OutputType);

const FREE_OUTPUT_TYPES: OutputType[] = [
  OutputType.PRD,
  OutputType.USER_STORIES,
  OutputType.ACCEPTANCE_CRITERIA,
  OutputType.STAKEHOLDER_SUMMARY,
];

export const PLANS: Record<PlanTier, PlanLimits> = {
  [PlanTier.FREE]: {
    label: "Free",
    priceMonthlyUsd: 0,
    generationsPerMonth: DEMO.perAccount,
    maxProjects: 2,
    maxMembers: 1,
    fileUploads: false,
    allowedOutputTypes: FREE_OUTPUT_TYPES,
    exportFormats: [],
    auditLogView: false,
    customTemplates: false,
  },
  [PlanTier.PRO]: {
    label: "Pro",
    priceMonthlyUsd: 19,
    generationsPerMonth: DEMO.perAccount,
    maxProjects: 50,
    maxMembers: 1,
    fileUploads: true,
    allowedOutputTypes: ALL_OUTPUT_TYPES,
    exportFormats: ["md", "pdf", "csv"],
    auditLogView: false,
    customTemplates: false,
  },
  [PlanTier.TEAM]: {
    label: "Team",
    priceMonthlyUsd: 49,
    generationsPerMonth: DEMO.perAccount,
    maxProjects: Number.POSITIVE_INFINITY,
    maxMembers: 10,
    fileUploads: true,
    allowedOutputTypes: ALL_OUTPUT_TYPES,
    exportFormats: ["md", "pdf", "csv"],
    auditLogView: true,
    customTemplates: true,
  },
};

export function limitsFor(plan: PlanTier): PlanLimits {
  return PLANS[plan];
}

export function canUseOutputType(plan: PlanTier, type: OutputType): boolean {
  return PLANS[plan].allowedOutputTypes.includes(type);
}

export function canUploadFiles(plan: PlanTier): boolean {
  return PLANS[plan].fileUploads;
}

export function canExport(plan: PlanTier, format: ExportFormat): boolean {
  return PLANS[plan].exportFormats.includes(format);
}

export function withinProjectLimit(plan: PlanTier, currentCount: number): boolean {
  return currentCount < PLANS[plan].maxProjects;
}

export function withinMemberLimit(plan: PlanTier, currentCount: number): boolean {
  return currentCount < PLANS[plan].maxMembers;
}

export function withinMonthlyGenerationLimit(
  plan: PlanTier,
  usedThisMonth: number,
): boolean {
  return usedThisMonth < PLANS[plan].generationsPerMonth;
}

/** Start of the current calendar month (UTC) — the quota window. */
export function currentMonthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
