import { describe, expect, it } from "vitest";
import { AnalysisOutputSchema } from "@/lib/validation/schemas";

describe("AnalysisOutputSchema", () => {
  it("accepts a valid structured emergency output", () => {
    const valid = {
      detectedLanguage: "en",
      transcript: null,
      title: "Flooded street with children stranded near school",
      summary: {
        en: "Children are reported stuck near a school with rising floodwater.",
        hi: "स्कूल के पास बढ़ते बाढ़ के पानी में बच्चों के फंसे होने की सूचना है।",
      },
      categories: ["flood"],
      urgency: "critical",
      urgencyReason: "Children are stranded with rising water.",
      confidence: 0.85,
      facts: [
        { text: "Children stuck near school", source: "user_text" },
        { text: "Flooded street visible", source: "image" },
      ],
      peopleAtRisk: { count: null, vulnerable: ["children"] },
      locationClues: ["Near school"],
      risks: ["Rising water level", "Blocked road access"],
      actionPlan: {
        immediate: [
          {
            en: "Move children to higher ground away from floodwater.",
            hi: "बच्चों को बाढ़ के पानी से दूर ऊंचे स्थान पर ले जाएं।",
          },
        ],
        next: [
          {
            en: "Keep phone charged and share landmark with 112.",
            hi: "फ़ोन चार्ज रखें और 112 को सटीक स्थान बताएं।",
          },
        ],
        avoid: [
          {
            en: "Do not walk or drive through moving floodwater.",
            hi: "बहते पानी में पैदल या वाहन से न जाएं।",
          },
        ],
      },
      followUpQuestions: ["Which school or area is this near?"],
      resourceTags: ["disaster", "child", "police"],
    };

    const parsed = AnalysisOutputSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid urgency or too many followUpQuestions", () => {
    const invalid = {
      detectedLanguage: "en",
      transcript: null,
      title: "Test",
      summary: { en: "Test", hi: "परीक्षण" },
      categories: ["other"],
      urgency: "extreme",
      urgencyReason: "Test",
      confidence: 0.5,
      facts: [],
      peopleAtRisk: { count: null, vulnerable: [] },
      locationClues: [],
      risks: [],
      actionPlan: { immediate: [], next: [], avoid: [] },
      followUpQuestions: ["1", "2", "3", "4"],
      resourceTags: [],
    };

    const parsed = AnalysisOutputSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });
});
