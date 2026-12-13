import { describe, expect, it } from "vitest";
import {
  computeUrgencyFloor,
  enforceUrgencyFloor,
  sanitizeAnalysisOutput,
  sanitizeModelText,
  stripPhonesAndUrls,
} from "@/lib/ai/guardrails";
import type { AnalysisOutput } from "@/lib/validation/schemas";

describe("computeUrgencyFloor", () => {
  it("marks critical for English, Hindi, and Hinglish life-safety keywords", () => {
    expect(
      computeUrgencyFloor(
        "Children are stuck near the school, roads are blocked and water levels are rising."
      )
    ).toBe("critical");
    expect(computeUrgencyFloor("स्कूल में बच्चे फंसे हैं, पानी बढ़ रहा है")).toBe(
      "critical"
    );
    expect(computeUrgencyFloor("Dadaji behosh ho gaye hain, bachao")).toBe(
      "critical"
    );
    expect(computeUrgencyFloor("गली में आग लगी है")).toBe("critical");
    expect(computeUrgencyFloor("అతను పడిపోయాడు, లేవట్లేదు, రక్తం వస్తోంది")).toBe(
      "critical"
    );
    expect(computeUrgencyFloor("levatledu raktham")).toBe("critical");
  });

  it("marks high for bleeding/accident/flood without critical keywords", () => {
    expect(computeUrgencyFloor("Road accident near highway, rider injured")).toBe(
      "high"
    );
    expect(computeUrgencyFloor("Car crash on road")).toBe("high");
    expect(computeUrgencyFloor("सड़क पर दुर्घटना हुई है, घायल व्यक्ति")).toBe("high");
  });

  it("marks medium for food/shelter/sick keywords", () => {
    expect(computeUrgencyFloor("No food or water in our colony")).toBe("medium");
  });

  it("marks low for benign/vague text", () => {
    expect(computeUrgencyFloor("Hello, testing the app")).toBe("low");
  });
});

describe("enforceUrgencyFloor", () => {
  it("prevents AI from lowering urgency below deterministic floor", () => {
    expect(enforceUrgencyFloor("low", "critical")).toBe("critical");
    expect(enforceUrgencyFloor("medium", "high")).toBe("high");
  });

  it("allows AI to raise urgency above deterministic floor", () => {
    expect(enforceUrgencyFloor("critical", "medium")).toBe("critical");
    expect(enforceUrgencyFloor("high", "low")).toBe("high");
  });
});

describe("stripPhonesAndUrls & sanitizeModelText", () => {
  it("strips phone numbers and URLs from model text", () => {
    const cleaned = stripPhonesAndUrls(
      "Call +91 98765 43210 or 100 and visit https://fake-rescue.in/help"
    );
    expect(cleaned).not.toContain("98765");
    expect(cleaned).not.toContain("100");
    expect(cleaned).not.toContain("https://fake-rescue.in");
  });

  it("removes dispatch claims and medicine doses", () => {
    const cleaned = sanitizeModelText(
      "Help has been dispatched. Give 500mg paracetamol tablets."
    );
    expect(cleaned.toLowerCase()).not.toContain("help has been dispatched");
    expect(cleaned.toLowerCase()).not.toContain("500mg");
  });

  it("sanitizes full analysis output and enforces urgency floor", () => {
    const sample: AnalysisOutput = {
      detectedLanguage: "en",
      transcript: null,
      title: "Flooding at https://example.com",
      summary: {
        en: "Help has been dispatched. Call 9876543210.",
        hi: "मदद भेज दी गई है।",
      },
      categories: ["flood"],
      urgency: "low",
      urgencyReason: "Looks mild",
      confidence: 0.8,
      facts: [{ text: "Water rising", source: "user_text" }],
      peopleAtRisk: { count: 4, vulnerable: ["children"] },
      locationClues: ["Near school"],
      risks: ["Drowning risk"],
      actionPlan: {
        immediate: [{ en: "Move up", hi: "ऊपर जाएं" }],
        next: [{ en: "Wait safely", hi: "सुरक्षित प्रतीक्षा करें" }],
        avoid: [{ en: "Do not swim", hi: "तैरने न जाएं" }],
      },
      followUpQuestions: ["Q1", "Q2", "Q3"],
      resourceTags: ["disaster", "child"],
    };

    const out = sanitizeAnalysisOutput(sample, "critical");
    expect(out.urgency).toBe("critical");
    expect(out.title).not.toContain("https://example.com");
    expect(out.summary.en).not.toContain("9876543210");
    expect(out.summary.en.toLowerCase()).not.toContain("help has been dispatched");
  });
});
