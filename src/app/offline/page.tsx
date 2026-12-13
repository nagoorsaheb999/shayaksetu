import { PhoneCall, WifiOff } from "lucide-react";
import { getStaticVerifiedResources } from "@/features/resources/matchResources";
import { Call112Button } from "@/components/shared/Call112Button";

export default function OfflinePage() {
  const resources = getStaticVerifiedResources();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-xl border border-[var(--urgency-high-border)] bg-[var(--urgency-high-bg)] p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-[var(--urgency-high)]">
          <WifiOff className="h-5 w-5" aria-hidden="true" />
          <h1>You are offline</h1>
        </div>
        <p className="text-sm sm:text-base text-[var(--foreground)]">
          AI analysis requires an internet connection, but phone calls work on
          cellular signal. Call 112 immediately if someone is in danger.
        </p>
        <Call112Button label="Call 112 Now" size="lg" />
      </div>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-3">
        <h2 className="text-lg font-bold text-[var(--foreground)]">
          Verified Indian Emergency Helplines
        </h2>
        <div className="space-y-2.5">
          {resources.map((r) => (
            <div
              key={`${r.phone}-${r.name}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5"
            >
              <div>
                <p className="font-semibold text-[var(--foreground)]">{r.name}</p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Verified: {r.lastVerifiedAt}
                </p>
              </div>
              <a
                href={`tel:${r.phone}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-sm font-bold text-[var(--brand-foreground)] touch-target shrink-0"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>{r.phone}</span>
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
