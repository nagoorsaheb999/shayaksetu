"use client";

import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { AppLocale } from "@/i18n/request";
import { cn } from "@/lib/utils";

interface LanguageToggleProps {
  currentLocale: AppLocale;
  ariaLabel: string;
  className?: string;
}

const LOCALE_OPTIONS: { value: AppLocale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिंदी" },
  { value: "te", label: "తెలుగు" },
];

export function LanguageToggle({
  currentLocale,
  ariaLabel,
  className,
}: LanguageToggleProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const nextLocale = e.target.value as AppLocale;
    document.cookie = `sahayak_locale=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div
      className={cn(
        "relative inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--brand)] transition-colors touch-target",
        className
      )}
    >
      <Languages
        className="pointer-events-none absolute left-2.5 h-4 w-4 text-[var(--brand)]"
        aria-hidden="true"
      />
      <select
        aria-label={ariaLabel}
        value={currentLocale}
        onChange={handleChange}
        disabled={isPending}
        className="h-full w-full appearance-none bg-transparent pl-8 pr-6 py-2 text-sm font-medium text-[var(--foreground)] focus:outline-none cursor-pointer disabled:opacity-60"
      >
        {LOCALE_OPTIONS.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-[var(--background)] text-[var(--foreground)]"
          >
            {opt.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 text-[10px] text-[var(--muted-foreground)]"
      >
        ▾
      </span>
    </div>
  );
}
