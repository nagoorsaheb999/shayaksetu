import Link from "next/link";
import {
  ArrowRight,
  Camera,
  FilePlus2,
  Info,
  PhoneCall,
  Share2,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Call112Button } from "@/components/shared/Call112Button";

export default async function HomePage() {
  const t = await getTranslations("home");

  const examples = [
    {
      key: "flood",
      tag: t("examples.flood.tag"),
      title: t("examples.flood.title"),
      text: t("examples.flood.text"),
    },
    {
      key: "accident",
      tag: t("examples.accident.tag"),
      title: t("examples.accident.title"),
      text: t("examples.accident.text"),
    },
    {
      key: "medical",
      tag: t("examples.medical.tag"),
      title: t("examples.medical.title"),
      text: t("examples.medical.text"),
    },
  ];

  const quickHelplines = [
    { number: "112", label: "National Emergency" },
    { number: "102", label: "Ambulance" },
    { number: "1098", label: "Child Helpline" },
    { number: "181", label: "Women Helpline" },
  ];

  return (
    <div className="space-y-12 py-2">
      {/* Calm, high-contrast Emergency Action Hero */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 shadow-xs">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-8">
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1 text-xs sm:text-sm font-medium text-[var(--brand)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("badge")}</span>
            </p>

            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight text-[var(--foreground)]">
              {t("title")}
            </h1>

            <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-[var(--muted-foreground)]">
              {t("subtitle")}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/report"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-3.5 text-base sm:text-lg font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] touch-target"
              >
                <FilePlus2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t("primaryCta")}</span>
              </Link>

              <Call112Button label={t("callCta")} size="lg" className="rounded-xl shadow-xs" />
            </div>

            <p className="text-sm text-[var(--muted-foreground)]">
              {t("callNote")}
            </p>
          </div>

          {/* Quick Verified Helplines Card */}
          <aside className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--foreground)]">
                Verified Helplines
              </h2>
              <Link
                href="/offline"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)] hover:underline"
              >
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>All / Offline</span>
              </Link>
            </div>
            <ul className="divide-y divide-[var(--border)]">
              {quickHelplines.map((h) => (
                <li
                  key={h.number}
                  className="flex items-center justify-between py-2.5 first:pt-1 last:pb-1"
                >
                  <span className="text-sm font-medium text-[var(--foreground)]">
                    {h.label}
                  </span>
                  <a
                    href={`tel:${h.number}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-bold text-[var(--brand)] hover:border-[var(--brand)] transition-colors"
                  >
                    <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{h.number}</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      {/* How it helps */}
      <section aria-labelledby="how-it-works-heading" className="space-y-5">
        <h2
          id="how-it-works-heading"
          className="text-xl font-bold tracking-tight text-[var(--foreground)]"
        >
          {t("howItWorksTitle")}
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-xs space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold text-[var(--foreground)]">
              {t("step1Title")}
            </h3>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              {t("step1Desc")}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-xs space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold text-[var(--foreground)]">
              {t("step2Title")}
            </h3>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              {t("step2Desc")}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-xs space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="text-base font-semibold text-[var(--foreground)]">
              {t("step3Title")}
            </h3>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              {t("step3Desc")}
            </p>
          </div>
        </div>
      </section>

      {/* Example scenarios */}
      <section aria-labelledby="examples-heading" className="space-y-5">
        <div>
          <h2
            id="examples-heading"
            className="text-xl font-bold tracking-tight text-[var(--foreground)]"
          >
            {t("examplesTitle")}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            {t("examplesSubtitle")}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {examples.map((ex) => (
            <Link
              key={ex.key}
              href={`/report?scenario=${encodeURIComponent(ex.key)}`}
              className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-xs transition-all hover:border-[var(--brand)] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
            >
              <div>
                <span className="inline-block rounded-md bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)]">
                  {ex.tag}
                </span>
                <h3 className="mt-3.5 text-base font-semibold text-[var(--foreground)]">
                  {ex.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                  &ldquo;{ex.text}&rdquo;
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand)] group-hover:underline">
                <span>{t("useExample")}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="border-t border-[var(--border)] pt-6 flex flex-wrap items-center justify-between gap-4 text-sm text-[var(--muted-foreground)]">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
          <Link href="/about" className="hover:text-[var(--foreground)] underline">
            Safety guardrails, limitations & privacy
          </Link>
        </div>
        <Link href="/offline" className="hover:text-[var(--foreground)] underline">
          Offline helplines directory
        </Link>
      </footer>
    </div>
  );
}
