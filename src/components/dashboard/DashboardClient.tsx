"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmergencyMap } from "@/components/shared/EmergencyMap";
import { PhotoGallery } from "@/components/shared/PhotoLightbox";
import { REPORT_STATUSES, URGENCY_LEVELS } from "@/lib/validation/schemas";

interface DashboardReport {
  reportId: string;
  title: string;
  summary?: string;
  inputText?: string;
  transcript?: string | null;
  locationClues?: string[];
  peopleAtRisk?: { count?: number | null; vulnerable?: string[] };
  media?: {
    images?: { mimeType: string; dataUrl: string }[];
    audio?: { mimeType: string; dataUrl: string } | null;
  };
  urgency: "critical" | "high" | "medium" | "low";
  categories: string[];
  status: string;
  sourceMode: string;
  verificationNotes: string;
  possibleDuplicateOf: string | null;
  location: { lat: number; lng: number } | null;
  createdAt: string;
}

interface DashboardClientProps {
  initiallyAuthenticated: boolean;
}

export function DashboardClient({
  initiallyAuthenticated,
}: DashboardClientProps) {
  const [authed, setAuthed] = useState(initiallyAuthenticated);
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [reports, setReports] = useState<DashboardReport[]>([]);
  const [loading, setLoading] = useState(initiallyAuthenticated);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [urgencyFilter, setUrgencyFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "urgency">("newest");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (urgencyFilter !== "all") params.set("urgency", urgencyFilter);
      params.set("sort", sortBy);
      const res = await fetch(`/api/admin/reports?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: { reports: DashboardReport[] };
      };
      if (res.ok && json.ok && json.data) {
        setReports(json.data.reports);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, urgencyFilter, sortBy]);

  useEffect(() => {
    if (!authed) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (urgencyFilter !== "all") params.set("urgency", urgencyFilter);
    params.set("sort", sortBy);

    fetch(`/api/admin/reports?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          setAuthed(false);
          return;
        }
        const json = (await res.json()) as {
          ok: boolean;
          data?: { reports: DashboardReport[] };
        };
        if (res.ok && json.ok && json.data) {
          setReports(json.data.reports);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        void loadReports();
      }
    };
    window.addEventListener("focus", refreshIfVisible);
    const interval = setInterval(refreshIfVisible, 15_000);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshIfVisible);
      clearInterval(interval);
    };
  }, [authed, statusFilter, urgencyFilter, sortBy, loadReports]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setAuthError(json.error?.message || "Invalid password");
        return;
      }
      setLoading(true);
      setAuthed(true);
      setPassword("");
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setReports([]);
  }

  async function updateReport(
    reportId: string,
    patch: { status?: string; verificationNotes?: string }
  ) {
    setSavingId(reportId);
    setActionError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { status?: string; verificationNotes?: string };
        error?: { message: string };
      };

      if (res.status === 401) {
        setAuthed(false);
        setActionError("Session expired. Please sign in again.");
        return;
      }

      if (!res.ok || !json.ok) {
        setActionError(json.error?.message || "Failed to save update.");
        return;
      }

      setReports((prev) =>
        prev.map((item) =>
          item.reportId === reportId
            ? {
                ...item,
                ...(patch.status ? { status: patch.status } : {}),
                ...(patch.verificationNotes !== undefined
                  ? { verificationNotes: patch.verificationNotes }
                  : {}),
              }
            : item
        )
      );
      setSavedId(reportId);
      setTimeout(() => {
        setSavedId((curr) => (curr === reportId ? null : curr));
      }, 2000);
    } catch {
      setActionError("Network error while saving update.");
    } finally {
      setSavingId(null);
    }
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-[var(--foreground)]">
          <Lock className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />
          <h1>Responder Dashboard Login</h1>
        </div>
        <p className="text-sm text-[var(--muted-foreground)]">
          Enter the responder password to view incoming reports, verify details,
          and mark statuses.
        </p>
        <form onSubmit={handleLogin} className="space-y-3">
          <label className="block text-sm font-medium text-[var(--foreground)]">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2.5 text-base text-[var(--foreground)]"
            />
          </label>
          {authError && (
            <p className="text-sm text-[var(--urgency-critical)]">{authError}</p>
          )}
          <button
            type="submit"
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2.5 text-base font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] touch-target disabled:opacity-60"
          >
            {signingIn && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{signingIn ? "Signing in..." : "Sign in"}</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            Responder Dashboard
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            {sortBy === "newest"
              ? "Sorted by latest date & time first."
              : "Sorted by urgency (Critical first) then latest."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadReports()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-medium touch-target"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm font-medium touch-target"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <label className="text-sm font-medium">
          Urgency:{" "}
          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="ml-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5"
          >
            <option value="all">All</option>
            {URGENCY_LEVELS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium">
          Status:{" "}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ml-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5"
          >
            <option value="all">All</option>
            {REPORT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium">
          Order:{" "}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "newest" | "urgency")}
            className="ml-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5"
          >
            <option value="newest">Latest time first</option>
            <option value="urgency">Urgency first</option>
          </select>
        </label>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--urgency-critical-border)] bg-[var(--urgency-critical-bg)] p-3.5 text-sm font-medium text-[var(--urgency-critical)]"
        >
          {actionError}
        </div>
      )}

      {/* Reports list */}
      {loading && reports.length === 0 ? (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" aria-hidden="true" />
            <span>Loading reports...</span>
          </div>
          <div className="h-36 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
          <div className="h-36 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted-foreground)]">
          No reports match the current filters.
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <div
              key={r.reportId}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold uppercase text-[var(--foreground)]">
                    {r.urgency}
                  </span>
                  <span
                    suppressHydrationWarning
                    className="text-xs text-[var(--muted-foreground)]"
                  >
                    {r.categories.join(", ")} •{" "}
                    {new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    }).format(new Date(r.createdAt))}
                  </span>
                  {r.possibleDuplicateOf && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--urgency-medium-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--urgency-medium)]">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      Possible duplicate of {r.possibleDuplicateOf}
                    </span>
                  )}
                </div>

                <Link
                  href={`/r/${r.reportId}?view=responder`}
                  onClick={() => setOpeningId(r.reportId)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand)] hover:underline"
                >
                  {openingId === r.reportId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {openingId === r.reportId ? "Opening..." : "Open report"}
                  </span>
                </Link>
              </div>

              <h2 className="text-base font-bold text-[var(--foreground)]">
                {r.title}
              </h2>

              {(r.summary || r.inputText || r.transcript) && (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 text-sm space-y-1.5">
                  {r.summary && (
                    <p className="text-[var(--foreground)]">{r.summary}</p>
                  )}
                  {r.inputText && (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      <span className="font-semibold">Reporter message:</span>{" "}
                      {r.inputText}
                    </p>
                  )}
                  {r.transcript && (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      <span className="font-semibold">Voice transcript:</span>{" "}
                      {r.transcript}
                    </p>
                  )}
                  {(r.locationClues?.length || r.peopleAtRisk?.count || r.peopleAtRisk?.vulnerable?.length) ? (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {r.locationClues && r.locationClues.length > 0
                        ? `Location clues: ${r.locationClues.join(", ")}`
                        : ""}
                      {r.locationClues?.length && (r.peopleAtRisk?.count || r.peopleAtRisk?.vulnerable?.length)
                        ? " • "
                        : ""}
                      {r.peopleAtRisk?.count
                        ? `People at risk: ${r.peopleAtRisk.count}`
                        : ""}
                      {r.peopleAtRisk?.vulnerable && r.peopleAtRisk.vulnerable.length > 0
                        ? ` (${r.peopleAtRisk.vulnerable.join(", ")})`
                        : ""}
                    </p>
                  ) : null}
                </div>
              )}

              {/* Attached photos, voice note, and per-report location map */}
              {(r.media?.images?.length || r.media?.audio || r.location) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(r.media?.images?.length || r.media?.audio) && (
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5">
                      {r.media?.images && r.media.images.length > 0 && (
                        <PhotoGallery
                          images={r.media.images}
                          thumbHeightClass="h-24"
                        />
                      )}
                      {r.media?.audio && (
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-[var(--muted-foreground)]">
                            Voice note:
                          </span>
                          <audio
                            controls
                            src={r.media.audio.dataUrl}
                            className="w-full h-9"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {r.location && (
                    <div className="space-y-1">
                      <EmergencyMap
                        center={r.location}
                        markers={[
                          {
                            id: r.reportId,
                            lat: r.location.lat,
                            lng: r.location.lng,
                            label: r.title,
                            detail: `${r.urgency.toUpperCase()} • ${r.status}`,
                            tone: r.urgency,
                          },
                        ]}
                        heightClass="h-40"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-[var(--border)]">
                <label className="text-sm font-medium">
                  Status:
                  <select
                    value={r.status}
                    disabled={savingId === r.reportId}
                    onChange={(e) =>
                      void updateReport(r.reportId, { status: e.target.value })
                    }
                    className="ml-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5"
                  >
                    {REPORT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-1 gap-2">
                  <input
                    type="text"
                    aria-label="Human verification notes"
                    placeholder="Add human verification notes..."
                    value={notesDraft[r.reportId] ?? r.verificationNotes}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({
                        ...prev,
                        [r.reportId]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void updateReport(r.reportId, {
                          verificationNotes:
                            notesDraft[r.reportId] ?? r.verificationNotes,
                        });
                      }
                    }}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    disabled={savingId === r.reportId}
                    onClick={() =>
                      void updateReport(r.reportId, {
                        verificationNotes:
                          notesDraft[r.reportId] ?? r.verificationNotes,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-1.5 text-sm font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
                  >
                    {savingId === r.reportId ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : savedId === r.reportId ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : null}
                    <span>{savedId === r.reportId ? "Saved" : "Save note"}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
