import { describe, expect, it } from "vitest";
import {
  createAdminSessionToken,
  verifyAdminSessionToken,
} from "@/lib/security/adminAuth";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { generateReportId, redactForSharing } from "@/lib/security/redact";
import { formatIstTimestamp, pickLocalizedText } from "@/lib/utils";

describe("security helpers", () => {
  it("enforces sliding-window rate limits", () => {
    const key = `test:${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("redacts phone numbers and personal names in shared summaries", () => {
    const raw =
      "My son Rahul Sharma is near the gate, call 9876543210 immediately.";
    const redacted = redactForSharing(raw);
    expect(redacted).not.toContain("9876543210");
    expect(redacted).not.toContain("Rahul Sharma");
  });

  it("generates long URL-safe report IDs", () => {
    const id1 = generateReportId();
    const id2 = generateReportId();
    expect(id1.length).toBeGreaterThanOrEqual(16);
    expect(id1).not.toBe(id2);
  });

  it("creates and verifies HMAC admin session tokens and rejects tampering", () => {
    const prev = process.env.ADMIN_SESSION_SECRET;
    process.env.ADMIN_SESSION_SECRET = "unit-test-secret-key";
    try {
      const token = createAdminSessionToken();
      expect(verifyAdminSessionToken(token)).toBe(true);
      expect(verifyAdminSessionToken(`${token}x`)).toBe(false);
      expect(verifyAdminSessionToken(undefined)).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_SESSION_SECRET;
      else process.env.ADMIN_SESSION_SECRET = prev;
    }
  });
});

describe("shared formatting helpers", () => {
  it("formats IST timestamps deterministically", () => {
    const formatted = formatIstTimestamp("2026-12-13T05:38:20.000Z");
    expect(formatted).toContain("2026");
  });

  it("picks localized text with English fallback", () => {
    const item = { en: "Stay safe", hi: "सुरक्षित रहें", te: "సురక్షితంగా ఉండండి" };
    expect(pickLocalizedText(item, "en")).toBe("Stay safe");
    expect(pickLocalizedText(item, "hi")).toBe("सुरक्षित रहें");
    expect(pickLocalizedText(item, "te")).toBe("సురక్షితంగా ఉండండి");
  });
});
