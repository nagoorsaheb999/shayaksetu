import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div className="space-y-6 py-4" role="status" aria-live="polite">
      <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--muted-foreground)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" aria-hidden="true" />
        <span>Loading responder dashboard...</span>
      </div>
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-40 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
