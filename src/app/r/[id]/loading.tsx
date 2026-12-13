import { Loader2 } from "lucide-react";

export default function ResultLoading() {
  return (
    <div className="space-y-6 py-4" role="status" aria-live="polite">
      <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--muted-foreground)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" aria-hidden="true" />
        <span>Opening report details...</span>
      </div>
      <div className="h-36 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse lg:col-span-7" />
        <div className="h-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse lg:col-span-5" />
      </div>
    </div>
  );
}
