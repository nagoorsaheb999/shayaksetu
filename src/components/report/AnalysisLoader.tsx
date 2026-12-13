"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Call112Button } from "@/components/shared/Call112Button";

interface AnalysisLoaderProps {
  stage1: string;
  stage2: string;
  stage3: string;
  stageNote: string;
  call112Label: string;
}

export function AnalysisLoader({
  stage1,
  stage2,
  stage3,
  stageNote,
  call112Label,
}: AnalysisLoaderProps) {
  const [step, setStep] = useState(1);

  useEffect(() => {
    const t1 = setTimeout(() => setStep(2), 900);
    const t2 = setTimeout(() => setStep(3), 2600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const stages = [
    { id: 1, label: stage1 },
    { id: 2, label: stage2 },
    { id: 3, label: stage3 },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
    >
      <div className="space-y-3">
        {stages.map((s) => {
          const done = step > s.id;
          const active = step === s.id;
          return (
            <div key={s.id} className="flex items-center gap-3">
              {done ? (
                <CheckCircle2
                  className="h-5 w-5 shrink-0 text-[var(--brand)]"
                  aria-hidden="true"
                />
              ) : active ? (
                <Loader2
                  className="h-5 w-5 shrink-0 animate-spin text-[var(--brand)]"
                  aria-hidden="true"
                />
              ) : (
                <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--border)]" />
              )}
              <span
                className={
                  active || done
                    ? "text-sm sm:text-base font-medium text-[var(--foreground)]"
                    : "text-sm sm:text-base text-[var(--muted-foreground)]"
                }
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="border-t border-[var(--border)] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--foreground)]">
          {stageNote}
        </p>
        <Call112Button label={call112Label} size="md" />
      </div>
    </div>
  );
}
