import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ReportForm } from "@/components/report/ReportForm";

interface ReportPageProps {
  searchParams: Promise<{ scenario?: string }>;
}

export default async function ReportPage({ searchParams }: ReportPageProps) {
  const { scenario } = await searchParams;
  const t = await getTranslations("report");
  const tCommon = await getTranslations("common");
  const tHome = await getTranslations("home");

  let initialText = "";
  if (
    scenario === "flood" ||
    scenario === "accident" ||
    scenario === "medical"
  ) {
    initialText = tHome(`examples.${scenario}.text`);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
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

      <ReportForm initialText={initialText} />
    </div>
  );
}
