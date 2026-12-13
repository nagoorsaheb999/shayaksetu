"use client";

import { Check, Copy, MessageCircle, Printer, Share2 } from "lucide-react";
import { useState } from "react";
import type { ReportPayload } from "@/features/reports/createReport";
import type { AppLocale } from "@/i18n/request";
import { redactForSharing } from "@/lib/security/redact";

interface SharePanelProps {
  report: ReportPayload;
  locale: AppLocale;
}

function pickLocalized(
  item: { en: string; hi: string; te?: string },
  locale: AppLocale
): string {
  if (locale === "te" && item.te) return item.te;
  if (locale === "hi") return item.hi;
  return item.en;
}

function buildInitialShareText(report: ReportPayload, locale: AppLocale): string {
  const { analysis, reportId, createdAt, contacts } = report;
  const summary = pickLocalized(analysis.summary, locale);
  const steps = analysis.actionPlan.immediate
    .map((s, i) => `${i + 1}. ${pickLocalized(s, locale)}`)
    .join("\n");
  const contactLines = contacts
    .slice(0, 4)
    .map((c) => `- ${locale === "hi" && c.nameHi ? c.nameHi : c.name}: ${c.phone}`)
    .join("\n");

  const locLine = report.location
    ? `Location: ${report.location.lat}, ${report.location.lng}`
    : analysis.locationClues.length > 0
      ? `Location clues: ${analysis.locationClues.join(", ")}`
      : "Location: Not specified";

  const raw = [
    `[Sahayak Setu | Unverified Summary]`,
    `Report ID: ${reportId}`,
    `Time: ${new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(createdAt))}`,
    `Urgency: ${analysis.urgency.toUpperCase()}`,
    `Title: ${analysis.title}`,
    `Summary: ${summary}`,
    locLine,
    steps ? `\nImmediate Steps:\n${steps}` : "",
    contactLines ? `\nVerified Helplines:\n${contactLines}` : "",
    `\nNote: Sahayak Setu does not dispatch help. Call 112 directly in an emergency.`,
  ]
    .filter(Boolean)
    .join("\n");

  return redactForSharing(raw);
}

export function SharePanel({ report, locale }: SharePanelProps) {
  const [shareText, setShareText] = useState(() =>
    buildInitialShareText(report, locale)
  );
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked
    }
  }

  async function handleWebShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Sahayak Setu Report (${report.analysis.urgency.toUpperCase()})`,
          text: shareText,
          url: window.location.href,
        });
      } catch {
        // User cancelled share
      }
    } else {
      await handleCopy();
    }
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <section
      aria-labelledby="share-heading"
      className="no-print rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="share-heading"
          className="text-lg font-bold text-[var(--foreground)]"
        >
          {locale === "hi"
            ? "रिपोर्ट संपादित और साझा करें"
            : locale === "te"
              ? "రిపోర్ట్ సవరించండి & షేర్ చేయండి"
              : "Edit & Share Report"}
        </h2>
        <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--muted-foreground)]">
          ID: {report.reportId} • Unverified Summary
        </span>
      </div>

      <p className="text-xs text-[var(--muted-foreground)]">
        {locale === "hi"
          ? "साझा करने से पहले व्यक्तिगत नाम और फ़ोन नंबर स्वतः हटा दिए गए हैं। आप इसे संपादित कर सकते हैं।"
          : locale === "te"
            ? "షేర్ చేసే ముందు వ్యక్తుల పేర్లు మరియు ఫోన్ నంబర్లు స్వయంగా తొలగించబడ్డాయి. మీరు దీన్ని సవరించవచ్చు."
            : "Personal names and phone numbers are automatically redacted. You can edit this summary before sharing."}
      </p>

      <textarea
        aria-label="Editable shareable report text"
        rows={8}
        value={shareText}
        onChange={(e) => setShareText(e.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--foreground)] focus:border-[var(--brand)] focus:outline-2 focus:outline-[var(--brand)]"
      />

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-elevated)] touch-target"
        >
          {copied ? (
            <Check className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          )}
          <span>{copied ? (locale === "hi" ? "कॉपी हो गया" : "Copied") : (locale === "hi" ? "कॉपी करें" : "Copy")}</span>
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-[#15803d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] touch-target"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>

        <button
          type="button"
          onClick={handleWebShare}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-elevated)] touch-target"
        >
          <Share2 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <span>{locale === "hi" ? "शेयर करें" : "Share"}</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] touch-target"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{locale === "hi" ? "प्रिंट / PDF" : "Print / Save PDF"}</span>
        </button>
      </div>
    </section>
  );
}
