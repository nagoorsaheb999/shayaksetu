import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { AppLocale } from "@/i18n/request";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats an ISO timestamp deterministically in IST so SSR and client hydration always match.
 */
export function formatIstTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

/**
 * Selects the localized string for the active app locale, falling back to English.
 */
export function pickLocalizedText(
  item: { en: string; hi: string; te?: string },
  locale: AppLocale
): string {
  if (locale === "te" && item.te) return item.te;
  if (locale === "hi") return item.hi;
  return item.en;
}
