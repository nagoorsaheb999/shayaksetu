import { z } from "zod";

export const URGENCY_LEVELS = ["critical", "high", "medium", "low"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const EMERGENCY_CATEGORIES = [
  "road_accident",
  "flood",
  "medical",
  "fire",
  "missing_person",
  "food_shortage",
  "public_safety",
  "other",
] as const;
export type EmergencyCategory = (typeof EMERGENCY_CATEGORIES)[number];

export const RESOURCE_TAGS = [
  "police",
  "ambulance",
  "fire",
  "disaster",
  "child",
  "women",
  "cyber",
  "hospital",
  "shelter",
  "food",
] as const;
export type ResourceTag = (typeof RESOURCE_TAGS)[number];

export const FACT_SOURCES = [
  "user_text",
  "image",
  "audio",
  "inference",
] as const;
export type FactSource = (typeof FACT_SOURCES)[number];

export const BilingualStepSchema = z.object({
  en: z.string().min(1),
  hi: z.string().min(1),
  te: z.string().min(1).optional(),
});

export const FactSchema = z.object({
  text: z.string().min(1),
  source: z.enum(FACT_SOURCES),
});

export const AnalysisOutputSchema = z.object({
  detectedLanguage: z.enum(["en", "hi", "hinglish", "te", "tenglish"]),
  transcript: z.string().nullable(),
  title: z.string().min(1),
  summary: z.object({
    en: z.string().min(1),
    hi: z.string().min(1),
    te: z.string().min(1).optional(),
  }),
  categories: z.array(z.enum(EMERGENCY_CATEGORIES)).min(1),
  urgency: z.enum(URGENCY_LEVELS),
  urgencyReason: z.string().min(1),
  confidence: z.number().min(0).max(1),
  facts: z.array(FactSchema),
  peopleAtRisk: z.object({
    count: z.number().int().nonnegative().nullable(),
    vulnerable: z.array(z.string()),
  }),
  locationClues: z.array(z.string()),
  risks: z.array(z.string()),
  actionPlan: z.object({
    immediate: z.array(BilingualStepSchema),
    next: z.array(BilingualStepSchema),
    avoid: z.array(BilingualStepSchema),
  }),
  followUpQuestions: z.array(z.string()).max(3),
  resourceTags: z.array(z.enum(RESOURCE_TAGS)),
});

export type AnalysisOutput = z.infer<typeof AnalysisOutputSchema>;

export const ResourceRecordSchema = z.object({
  name: z.string().min(1),
  nameHi: z.string().min(1).optional(),
  phone: z.string().min(2),
  tags: z.array(z.enum(RESOURCE_TAGS)).min(1),
  coverage: z.enum(["national", "state", "district"]),
  stateNote: z.string().optional(),
  sourceUrl: z.string().url(),
  lastVerifiedAt: z.string().min(1),
  status: z.enum(["verified", "unverified", "inactive"]),
  isAdminVerified: z.boolean().default(false),
});

export type ResourceRecord = z.infer<typeof ResourceRecordSchema>;

export const REPORT_STATUSES = [
  "new",
  "checking",
  "verified",
  "resolved",
  "false",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
