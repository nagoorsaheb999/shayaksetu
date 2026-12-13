import { describe, expect, it } from "vitest";
import { buildRulesFallbackAnalysis } from "@/lib/ai/guardrails";
import { CATEGORY_PLAYBOOKS } from "@/lib/ai/playbooks";
import {
  AnalysisOutputSchema,
  EMERGENCY_CATEGORIES,
} from "@/lib/validation/schemas";

describe("category playbooks & rules fallback", () => {
  it("provides 4+ multilingual steps and 4+ risks for every category", () => {
    for (const category of EMERGENCY_CATEGORIES) {
      const pb = CATEGORY_PLAYBOOKS[category];
      expect(pb.immediate.length).toBeGreaterThanOrEqual(4);
      expect(pb.next.length).toBeGreaterThanOrEqual(4);
      expect(pb.avoid.length).toBeGreaterThanOrEqual(4);
      expect(pb.risks.length).toBeGreaterThanOrEqual(4);
      for (const step of [...pb.immediate, ...pb.next, ...pb.avoid]) {
        expect(step.en.length).toBeGreaterThan(5);
        expect(step.hi.length).toBeGreaterThan(5);
        expect(step.te.length).toBeGreaterThan(5);
      }
    }
  });

  it("never assigns low urgency to active road accidents or fires in rules fallback", () => {
    const accident = buildRulesFallbackAnalysis("Car crash on highway");
    expect(accident.categories).toContain("road_accident");
    expect(["high", "critical"]).toContain(accident.urgency);
    expect(AnalysisOutputSchema.safeParse(accident).success).toBe(true);

    const fire = buildRulesFallbackAnalysis("Fire in apartment kitchen");
    expect(fire.categories).toContain("fire");
    expect(fire.urgency).toBe("critical");
    expect(AnalysisOutputSchema.safeParse(fire).success).toBe(true);
  });
});
