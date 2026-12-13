import {
  getFallbackModel,
  getGeminiClient,
  getPrimaryModel,
  withTimeout,
  type MediaPart,
} from "./client";
import {
  buildRulesFallbackAnalysis,
  computeUrgencyFloor,
  sanitizeAnalysisOutput,
} from "./guardrails";
import { buildUserPrompt, EMERGENCY_SYSTEM_INSTRUCTION } from "./prompts";
import {
  AnalysisOutputSchema,
  getAnalysisResponseJsonSchema,
  type AnalysisOutput,
} from "./schema";
import type { UrgencyLevel } from "@/lib/validation/schemas";

export interface AnalyzeInput {
  text: string;
  images?: MediaPart[];
  audio?: MediaPart | null;
  followUpContext?: string;
}

export interface AnalyzeResult {
  analysis: AnalysisOutput;
  sourceMode: "gemini" | "gemini_fallback" | "rules_fallback";
  urgencyFloor: UrgencyLevel;
  modelUsed: string;
  notice?: string;
}

function buildContents(input: AnalyzeInput) {
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: buildUserPrompt(input.text, input.followUpContext) }];

  const safeImages = (input.images ?? []).slice(0, 3);
  for (const img of safeImages) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64Data,
      },
    });
  }

  if (input.audio) {
    parts.push({
      inlineData: {
        mimeType: input.audio.mimeType,
        data: input.audio.base64Data,
      },
    });
  }

  return parts;
}

async function callModelOnce(
  model: string,
  input: AnalyzeInput
): Promise<AnalysisOutput> {
  const ai = getGeminiClient();
  const hasMedia = Boolean((input.images && input.images.length > 0) || input.audio);
  const timeoutMs = hasMedia ? 20000 : 12000;
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: buildContents(input),
      config: {
        systemInstruction: EMERGENCY_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseJsonSchema: getAnalysisResponseJsonSchema(),
        temperature: 0.1,
      },
    }),
    timeoutMs
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Empty response from Gemini");
  }

  const parsedJson = JSON.parse(rawText) as unknown;
  const validated = AnalysisOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(`Schema validation failed: ${validated.error.message}`);
  }

  return validated.data;
}

function logGeminiError(model: string, err: unknown) {
  const e = err as { status?: number; code?: string; message?: string };
  const status = e?.status ?? e?.code ?? "unknown";
  const rawMsg = err instanceof Error ? err.message : String(err);
  const safeMsg = rawMsg
    .replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED_KEY]")
    .replace(/AQ\.[0-9A-Za-z_-]+/g, "[REDACTED_KEY]")
    .slice(0, 400);
  console.error(
    `[Gemini Error] model=${model} status=${status} message=${safeMsg}`
  );
}

export async function analyzeEmergency(
  input: AnalyzeInput
): Promise<AnalyzeResult> {
  const combinedText = [input.text, input.followUpContext ?? ""].join(" ").trim();
  const urgencyFloor = computeUrgencyFloor(combinedText);

  const primaryModel = getPrimaryModel();
  const fallbackModel = getFallbackModel();

  if (!process.env.GEMINI_API_KEY) {
    return {
      analysis: sanitizeAnalysisOutput(
        buildRulesFallbackAnalysis(combinedText),
        urgencyFloor
      ),
      sourceMode: "rules_fallback",
      urgencyFloor,
      modelUsed: "rules-only",
      notice: "GEMINI_API_KEY not configured; using deterministic safety rules.",
    };
  }

  // Attempt 1 & 2: primary model (retry once on invalid output or transient error)
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = await callModelOnce(primaryModel, input);
      const sanitized = sanitizeAnalysisOutput(raw, urgencyFloor);
      return {
        analysis: sanitized,
        sourceMode: "gemini",
        urgencyFloor,
        modelUsed: primaryModel,
      };
    } catch (err) {
      logGeminiError(primaryModel, err);
      const msg = err instanceof Error ? err.message : String(err);
      if (
        /429|503|unavailable|overloaded|high demand|quota|rate|permission|safety|blocked|401|403|404|not found|400|invalid|timed out/i.test(
          msg
        )
      ) {
        break;
      }
    }
  }

  // Attempt 3+: fallback model chain (configured fallback, then gemini-2.5-flash)
  const fallbackCandidates = Array.from(
    new Set([fallbackModel, "gemini-3.5-flash-lite", "gemini-2.5-flash"])
  ).filter((m) => m !== primaryModel);

  let lastErrMsg = "AI service unavailable";
  for (const candidate of fallbackCandidates) {
    try {
      const raw = await callModelOnce(candidate, input);
      const sanitized = sanitizeAnalysisOutput(raw, urgencyFloor);
      return {
        analysis: sanitized,
        sourceMode: "gemini_fallback",
        urgencyFloor,
        modelUsed: candidate,
      };
    } catch (err) {
      logGeminiError(candidate, err);
      lastErrMsg = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    analysis: sanitizeAnalysisOutput(
      buildRulesFallbackAnalysis(combinedText),
      urgencyFloor
    ),
    sourceMode: "rules_fallback",
    urgencyFloor,
    modelUsed: "rules-only",
    notice: `AI service unavailable (${lastErrMsg.slice(0, 80)}); using deterministic safety rules.`,
  };
}
