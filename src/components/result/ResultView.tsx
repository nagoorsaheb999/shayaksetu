"use client";

import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SharePanel } from "./SharePanel";
import { NearbySection } from "./NearbySection";
import { Call112Button } from "@/components/shared/Call112Button";
import { EmergencyMap } from "@/components/shared/EmergencyMap";
import { PhotoGallery } from "@/components/shared/PhotoLightbox";
import type { ReportPayload } from "@/features/reports/createReport";
import type { AppLocale } from "@/i18n/request";
import type { FactSource, UrgencyLevel } from "@/lib/validation/schemas";

interface ResultViewProps {
  reportId: string;
  initialReport: ReportPayload | null;
  locale: AppLocale;
  isResponderView?: boolean;
}

function pickText(
  item: { en: string; hi: string; te?: string },
  locale: AppLocale
): string {
  if (locale === "te" && item.te) return item.te;
  if (locale === "hi") return item.hi;
  return item.en;
}

function getUrgencyStyle(urgency: UrgencyLevel) {
  switch (urgency) {
    case "critical":
      return {
        wrapper:
          "border-[var(--urgency-critical-border)] bg-[var(--urgency-critical-bg)]",
        text: "text-[var(--urgency-critical)]",
        Icon: AlertOctagon,
      };
    case "high":
      return {
        wrapper:
          "border-[var(--urgency-high-border)] bg-[var(--urgency-high-bg)]",
        text: "text-[var(--urgency-high)]",
        Icon: AlertTriangle,
      };
    case "medium":
      return {
        wrapper:
          "border-[var(--urgency-medium-border)] bg-[var(--urgency-medium-bg)]",
        text: "text-[var(--urgency-medium)]",
        Icon: ShieldAlert,
      };
    case "low":
      return {
        wrapper:
          "border-[var(--urgency-low-border)] bg-[var(--urgency-low-bg)]",
        text: "text-[var(--urgency-low)]",
        Icon: CheckCircle2,
      };
  }
}

function subscribeNoop() {
  return () => {};
}

export function ResultView({
  reportId,
  initialReport,
  locale,
  isResponderView = false,
}: ResultViewProps) {
  const t = useTranslations("result");
  const tNav = useTranslations("nav");

  const sessionReportJson = useSyncExternalStore(
    subscribeNoop,
    () =>
      initialReport
        ? null
        : sessionStorage.getItem(`sahayak_report_${reportId}`),
    () => null
  );

  const [overrideReport, setOverrideReport] = useState<ReportPayload | null>(
    null
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [updatingFollowUp, setUpdatingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  let sessionReport: ReportPayload | null = null;
  if (sessionReportJson) {
    try {
      sessionReport = JSON.parse(sessionReportJson) as ReportPayload;
    } catch {
      sessionReport = null;
    }
  }

  const report = overrideReport ?? initialReport ?? sessionReport;

  // Poll for live responder status & verification notes updates
  useEffect(() => {
    if (!report?.saved) return;
    let cancelled = false;

    const refreshStatus = async () => {
      try {
        const res = await fetch(`/api/reports/${reportId}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          ok: boolean;
          data?: ReportPayload;
        };
        if (json.ok && json.data && !cancelled) {
          setOverrideReport(json.data);
        }
      } catch {
        // Ignore transient poll errors
      }
    };

    const onFocus = () => {
      if (document.visibilityState === "visible") {
        void refreshStatus();
      }
    };

    window.addEventListener("focus", onFocus);
    const timer = setInterval(refreshStatus, 15_000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, [report?.saved, reportId]);

  if (!report) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">
          {t("notFoundTitle")}
        </h1>
        <p className="text-base text-[var(--muted-foreground)]">
          {t("notFoundBody")}
        </p>
        <div className="flex flex-wrap gap-3">
          <Call112Button label={tNav("call112")} size="md" />
          <Link
            href="/report"
            className="inline-flex items-center justify-center rounded-lg bg-[var(--brand)] px-4 py-2.5 text-base font-semibold text-[var(--brand-foreground)] touch-target"
          >
            {t("newReport")}
          </Link>
        </div>
      </div>
    );
  }

  const { analysis, contacts } = report;
  const urgencyStyle = getUrgencyStyle(analysis.urgency);
  const UrgencyIcon = urgencyStyle.Icon;
  const isCritical = analysis.urgency === "critical";

  function sourceLabel(source: FactSource): string {
    return t(`sourceLabels.${source}`);
  }

  async function handleFollowUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!report) return;
    setFollowUpError(null);
    const payloadAnswers = analysis.followUpQuestions.map((q, idx) => ({
      question: q,
      answer: answers[idx] ?? "",
    }));
    if (payloadAnswers.every((a) => !a.answer.trim())) return;

    setUpdatingFollowUp(true);
    try {
      const res = await fetch(`/api/reports/${report.reportId}/follow-up`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputText: report.inputText,
          answers: payloadAnswers,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          analysis: ReportPayload["analysis"];
          sourceMode: ReportPayload["sourceMode"];
          urgencyFloor: ReportPayload["urgencyFloor"];
          modelUsed: string;
          notice?: string;
          contacts: ReportPayload["contacts"];
        };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setFollowUpError(json.error?.message || "Could not update analysis.");
        return;
      }

      const updated: ReportPayload = {
        ...report,
        analysis: json.data.analysis,
        sourceMode: json.data.sourceMode,
        urgencyFloor: json.data.urgencyFloor,
        modelUsed: json.data.modelUsed,
        notice: json.data.notice,
        contacts: json.data.contacts,
      };
      setOverrideReport(updated);
      setAnswers({});
      sessionStorage.setItem(
        `sahayak_report_${report.reportId}`,
        JSON.stringify(updated)
      );
    } catch {
      setFollowUpError("Network error updating analysis. Call 112 if urgent.");
    } finally {
      setUpdatingFollowUp(false);
    }
  }

  const ImmediateStepsBlock = (
    <section
      aria-labelledby="immediate-heading"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3.5"
    >
      <h2
        id="immediate-heading"
        className="text-lg font-bold text-[var(--foreground)]"
      >
        {t("immediateTitle")}
      </h2>
      <ol className="space-y-2.5 text-base text-[var(--foreground)]">
        {analysis.actionPlan.immediate.map((step, idx) => (
          <li
            key={idx}
            className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3"
          >
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-xs font-bold text-[var(--brand-foreground)]">
              {idx + 1}
            </span>
            <span className="font-medium leading-relaxed">
              {pickText(step, locale)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );

  return (
    <div className="space-y-6">
      {/* Urgency Banner */}
      <section
        aria-label="Emergency urgency status"
        className={`rounded-xl border p-5 space-y-3 ${urgencyStyle.wrapper}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={`flex items-center gap-2 font-bold ${urgencyStyle.text}`}>
            <UrgencyIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span className="text-base sm:text-lg">
              {t(`urgencyLabels.${analysis.urgency}`)}
            </span>
          </div>
          <span className="rounded-md border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-xs font-semibold text-[var(--muted-foreground)]">
            {t("badgeUnverified")} • {report.reportId}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
          {analysis.title}
        </h1>

        <p className="text-base text-[var(--foreground)]">
          {pickText(analysis.summary, locale)}
        </p>

        <p
          suppressHydrationWarning
          className="text-xs sm:text-sm text-[var(--muted-foreground)]"
        >
          {analysis.urgencyReason} •{" "}
          {new Intl.DateTimeFormat("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          }).format(new Date(report.createdAt))}
        </p>

        {isCritical && (
          <div className="pt-2">
            <Call112Button label={tNav("call112")} size="lg" />
          </div>
        )}
      </section>

      {report.saved && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-sm shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-semibold text-[var(--foreground)]">
              Responder Status:
            </span>
            <span className="rounded-md bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-bold uppercase text-[var(--brand)]">
              {report.status}
            </span>
            {report.verificationNotes && (
              <span className="text-sm text-[var(--foreground)]">
                — {report.verificationNotes}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch(`/api/reports/${reportId}`, {
                  cache: "no-store",
                });
                if (!res.ok) return;
                const json = (await res.json()) as {
                  ok: boolean;
                  data?: ReportPayload;
                };
                if (json.ok && json.data) setOverrideReport(json.data);
              } catch {
                // Ignore
              }
            }}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--brand)]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
            <span>Check status</span>
          </button>
        </div>
      )}

      {report.sourceMode === "rules_fallback" && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-[var(--urgency-high-border)] bg-[var(--urgency-high-bg)] p-4 text-sm text-[var(--urgency-high)]"
        >
          <Info className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t("fallbackNotice")}</span>
        </div>
      )}

      {/* Critical-first: show Immediate Steps right away on mobile & before details */}
      {isCritical && ImmediateStepsBlock}

      {/* Desktop 2-column grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Action Plan + Verified Contacts + Share */}
        <div className="space-y-6 lg:col-span-7">
          {!isCritical && ImmediateStepsBlock}

          {/* Verified Contacts */}
          <section
            aria-labelledby="contacts-heading"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-4"
          >
            <div>
              <h2
                id="contacts-heading"
                className="text-lg font-bold text-[var(--foreground)]"
              >
                {t("contactsTitle")}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                {t("contactsSubtitle")}
              </p>
            </div>

            <div className="space-y-3">
              {contacts.map((c) => (
                <div
                  key={`${c.phone}-${c.name}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-[var(--foreground)]">
                      {locale === "hi" && c.nameHi ? c.nameHi : c.name}
                    </div>
                    {c.stateNote && (
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {c.stateNote}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted-foreground)]">
                      <a
                        href={c.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--brand)] underline"
                      >
                        <span>{t("source")}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <span>
                        {t("checked")}: {c.lastVerifiedAt}
                      </span>
                    </div>
                  </div>

                  <a
                    href={`tel:${c.phone}`}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-base font-bold touch-target shrink-0 ${
                      c.phone === "112"
                        ? "bg-[#b91c1c] text-white hover:bg-[#991b1b]"
                        : "bg-[var(--brand)] text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)]"
                    }`}
                  >
                    <PhoneCall className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {t("callNow")} {c.phone}
                    </span>
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* Next Steps & What to Avoid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3">
              <h2 className="text-base font-bold text-[var(--foreground)]">
                {t("nextStepsTitle")}
              </h2>
              <ol className="space-y-2 text-sm text-[var(--foreground)]">
                {analysis.actionPlan.next.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand)]">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{pickText(step, locale)}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3">
              <h2 className="text-base font-bold text-[var(--foreground)]">
                {t("avoidTitle")}
              </h2>
              <ol className="space-y-2 text-sm text-[var(--foreground)]">
                {analysis.actionPlan.avoid.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--urgency-high-bg)] text-xs font-bold text-[var(--urgency-high)]">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{pickText(step, locale)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <SharePanel report={report} locale={locale} />
        </div>

        {/* Right column: Understanding, Risks, Follow-up */}
        <div className="space-y-6 lg:col-span-5">
          <section
            aria-labelledby="understanding-heading"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="understanding-heading"
                className="text-lg font-bold text-[var(--foreground)]"
              >
                {t("understandingTitle")}
              </h2>
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                {t("confidence")}: {Math.round(analysis.confidence * 100)}%
              </span>
            </div>

            {analysis.transcript && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">
                <span className="font-semibold text-[var(--foreground)]">
                  Transcript:{" "}
                </span>
                <span className="text-[var(--muted-foreground)]">
                  {analysis.transcript}
                </span>
              </div>
            )}

            <ul className="space-y-2.5">
              {analysis.facts.map((fact, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
                >
                  <span className="inline-block rounded bg-[var(--background)] px-2 py-0.5 text-xs font-semibold text-[var(--brand)] border border-[var(--border)] mb-1">
                    {sourceLabel(fact.source)}
                  </span>
                  <p className="text-[var(--foreground)]">{fact.text}</p>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-[var(--border)] pt-3 text-sm">
              <div>
                <span className="font-semibold text-[var(--foreground)]">
                  {t("peopleAtRisk")}:{" "}
                </span>
                <span className="text-[var(--muted-foreground)]">
                  {analysis.peopleAtRisk.count ?? "Unknown"}
                  {analysis.peopleAtRisk.vulnerable.length > 0
                    ? ` (${analysis.peopleAtRisk.vulnerable.join(", ")})`
                    : ""}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[var(--foreground)]">
                  {t("locationClues")}:{" "}
                </span>
                <span className="text-[var(--muted-foreground)]">
                  {analysis.locationClues.length > 0
                    ? analysis.locationClues.join(", ")
                    : "Not specified"}
                </span>
              </div>
            </div>
          </section>

          {analysis.risks.length > 0 && (
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-3">
              <h2 className="text-base font-bold text-[var(--foreground)]">
                {t("risksTitle")}
              </h2>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--foreground)]">
                {analysis.risks.map((risk, idx) => (
                  <li key={idx}>{risk}</li>
                ))}
              </ul>
            </section>
          )}

          {!isResponderView && analysis.followUpQuestions.length > 0 && (
            <section className="no-print rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-3">
              <h2 className="text-base font-bold text-[var(--foreground)]">
                {t("followUpTitle")}
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                {t("followUpHint")}
              </p>

              <form onSubmit={handleFollowUpSubmit} className="space-y-3">
                {analysis.followUpQuestions.map((q, idx) => (
                  <div key={idx} className="space-y-1">
                    <label
                      htmlFor={`followup-${idx}`}
                      className="block text-sm font-medium text-[var(--foreground)]"
                    >
                      {q}
                    </label>
                    <input
                      id={`followup-${idx}`}
                      type="text"
                      value={answers[idx] ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [idx]: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
                    />
                  </div>
                ))}

                {followUpError && (
                  <p className="text-xs text-[var(--urgency-critical)]">
                    {followUpError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={updatingFollowUp}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] touch-target disabled:opacity-60"
                >
                  {updatingFollowUp ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{t("followUpSubmit")}</span>
                </button>
              </form>
            </section>
          )}
          {isResponderView && (
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3.5">
              <h2 className="text-base font-bold text-[var(--foreground)]">
                Submitted Report Details & Media
              </h2>
              {report.inputText && (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">
                    Reporter Message
                  </p>
                  <p className="text-[var(--foreground)] whitespace-pre-wrap">
                    {report.inputText}
                  </p>
                </div>
              )}
              {report.media?.images && report.media.images.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                    Submitted Photos (tap to view full size)
                  </p>
                  <PhotoGallery
                    images={report.media.images}
                    thumbHeightClass="h-36"
                  />
                </div>
              )}
              {report.media?.audio && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                    Submitted Voice Note
                  </p>
                  <audio
                    controls
                    src={report.media.audio.dataUrl}
                    className="w-full"
                  />
                </div>
              )}
              {!report.inputText &&
                !report.media?.images?.length &&
                !report.media?.audio && (
                  <p className="text-sm text-[var(--muted-foreground)]">
                    No raw text or media attachments were saved with this report.
                  </p>
                )}
            </section>
          )}

          {isResponderView ? (
            report.location ? (
              <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-3">
                <h2 className="text-base font-bold text-[var(--foreground)]">
                  Reported Location
                </h2>
                <EmergencyMap
                  center={report.location}
                  markers={[
                    {
                      id: report.reportId,
                      lat: report.location.lat,
                      lng: report.location.lng,
                      label: analysis.title,
                      detail: `${analysis.urgency.toUpperCase()} • ${report.status}`,
                      tone: analysis.urgency,
                    },
                  ]}
                  heightClass="h-56"
                />
              </section>
            ) : null
          ) : (
            <NearbySection
              initialLocation={report.location}
              locale={locale}
            />
          )}
        </div>
      </div>
    </div>
  );
}
