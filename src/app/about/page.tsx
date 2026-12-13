import Link from "next/link";
import { AlertTriangle, Lock, ShieldCheck, ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Call112Button } from "@/components/shared/Call112Button";

export default async function AboutPage() {
  const t = await getTranslations("about");
  const tCommon = await getTranslations("common");
  const tNav = await getTranslations("nav");

  const howItems = t.raw("howItems") as string[];
  const limitsItems = t.raw("limitsItems") as string[];
  const privacyItems = t.raw("privacyItems") as string[];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand)] hover:underline touch-target"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tCommon("backHome")}</span>
        </Link>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--foreground)]">
          {t("title")}
        </h1>
        <p className="mt-2 text-base text-[var(--muted-foreground)]">
          {t("subtitle")}
        </p>
      </div>

      <section className="rounded-xl border border-[var(--urgency-critical-border)] bg-[var(--urgency-critical-bg)] p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--urgency-critical)]"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <h2 className="font-bold text-[var(--urgency-critical)]">
              {t("importantTitle")}
            </h2>
            <p className="text-sm sm:text-base text-[var(--foreground)]">
              {t("importantBody")}
            </p>
            <Call112Button label={tNav("call112")} size="sm" />
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--foreground)]">
          <ShieldCheck className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />
          <span>{t("howTitle")}</span>
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm sm:text-base text-[var(--muted-foreground)]">
          {howItems.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5">
        <h2 className="text-lg font-bold text-[var(--foreground)]">
          {t("limitsTitle")}
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm sm:text-base text-[var(--muted-foreground)]">
          {limitsItems.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--foreground)]">
          <Lock className="h-5 w-5 text-[var(--brand)]" aria-hidden="true" />
          <span>{t("privacyTitle")}</span>
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm sm:text-base text-[var(--muted-foreground)]">
          {privacyItems.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
