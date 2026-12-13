import { describe, expect, it } from "vitest";
import { analyzeEmergency } from "@/lib/ai/analyze";
import { AnalysisOutputSchema } from "@/lib/validation/schemas";

describe("analyzeEmergency fallback path", () => {
  it("returns valid rules_fallback output with critical urgency when API key is unset", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const result = await analyzeEmergency({
        text: "Children are stuck near the school, roads are blocked and water levels are rising.",
      });

      expect(result.sourceMode).toBe("rules_fallback");
      expect(result.analysis.urgency).toBe("critical");
      expect(result.analysis.categories).toContain("flood");
      expect(result.analysis.resourceTags).toContain("disaster");
      expect(result.analysis.resourceTags).toContain("child");
      expect(result.analysis.actionPlan.immediate.length).toBeGreaterThanOrEqual(4);
      expect(result.analysis.actionPlan.next.length).toBeGreaterThanOrEqual(4);
      expect(result.analysis.actionPlan.avoid.length).toBeGreaterThanOrEqual(4);
      expect(result.analysis.risks.length).toBeGreaterThanOrEqual(4);
      expect(result.analysis.actionPlan.immediate[0]?.te).toBeTruthy();
      expect(AnalysisOutputSchema.safeParse(result.analysis).success).toBe(true);
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });
});
