import { describe, expect, it } from "vitest";
import {
  filterAndPrioritizeResources,
  getStaticVerifiedResources,
} from "@/features/resources/matchResources";
import type { ResourceRecord } from "@/lib/validation/schemas";

describe("filterAndPrioritizeResources", () => {
  it("always keeps 112 first and matches requested tags", () => {
    const all = getStaticVerifiedResources();
    const matched = filterAndPrioritizeResources(all, ["fire"]);
    expect(matched[0]?.phone).toBe("112");
    expect(matched.some((r) => r.phone === "101")).toBe(true);
    expect(matched.some((r) => r.phone === "1930")).toBe(false);
  });

  it("excludes unverified food/NGO records", () => {
    const sample: ResourceRecord[] = [
      ...getStaticVerifiedResources(),
      {
        name: "Unverified Food NGO",
        phone: "9999999999",
        tags: ["food"],
        coverage: "district",
        sourceUrl: "https://example.org",
        lastVerifiedAt: "2026-12-13",
        status: "verified",
        isAdminVerified: false,
      },
    ];
    const matched = filterAndPrioritizeResources(sample, ["food"]);
    expect(matched.some((r) => r.name === "Unverified Food NGO")).toBe(false);
  });
});
