import { getLocale } from "next-intl/server";
import { ResultView } from "@/components/result/ResultView";
import type { ReportPayload } from "@/features/reports/createReport";
import { matchVerifiedResources } from "@/features/resources/matchResources";
import type { AppLocale } from "@/i18n/request";
import { connectToDatabase } from "@/lib/db/connect";
import { getEphemeralReport } from "@/lib/db/ephemeralStore";
import {
  AnalysisOutputSchema,
  type ReportStatus,
} from "@/lib/validation/schemas";
import { ReportModel } from "@/models/Report";

export const dynamic = "force-dynamic";

interface ResultPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}

async function loadReportFromDb(id: string): Promise<ReportPayload | null> {
  try {
    await connectToDatabase();
    const doc = await ReportModel.findOne({ reportId: id }).lean<{
      reportId: string;
      consentToSave: boolean;
      createdAt: Date;
      expiresAt: Date;
      inputText: string;
      analysis: unknown;
      sourceMode: "gemini" | "gemini_fallback" | "rules_fallback";
      urgencyFloor: "critical" | "high" | "medium" | "low";
      location?: { coordinates?: [number, number] };
      locationLabel?: string;
      status: ReportStatus;
      verificationNotes?: string;
      media?: {
        images?: { mimeType: string; dataUrl: string }[];
        audio?: { mimeType: string; dataUrl: string } | null;
      };
    } | null>();

    if (!doc) {
      return getEphemeralReport(id) ?? null;
    }

    const parsed = AnalysisOutputSchema.safeParse(doc.analysis);
    if (!parsed.success) {
      console.error("Report schema parse warning:", id, parsed.error.issues);
      return getEphemeralReport(id) ?? null;
    }

    const analysis = parsed.data;
    const { resources: contacts } = await matchVerifiedResources(
      analysis.resourceTags
    );
    const coords = doc.location?.coordinates;

    return {
      reportId: doc.reportId,
      saved: true,
      createdAt: new Date(doc.createdAt).toISOString(),
      expiresAt: new Date(doc.expiresAt).toISOString(),
      consentToSave: doc.consentToSave,
      inputText: doc.inputText,
      analysis,
      sourceMode: doc.sourceMode,
      urgencyFloor: doc.urgencyFloor,
      modelUsed: doc.sourceMode,
      contacts,
      location:
        Array.isArray(coords) && coords.length === 2
          ? { lng: coords[0], lat: coords[1] }
          : null,
      locationLabel: doc.locationLabel ?? null,
      status: doc.status ?? "new",
      verificationNotes: doc.verificationNotes ?? "",
      media: doc.media
        ? {
            images: (doc.media.images ?? []).map((img) => ({
              mimeType: String(img.mimeType),
              dataUrl: String(img.dataUrl),
            })),
            audio: doc.media.audio
              ? {
                  mimeType: String(doc.media.audio.mimeType),
                  dataUrl: String(doc.media.audio.dataUrl),
                }
              : null,
          }
        : undefined,
    };
  } catch (err) {
    console.error("loadReportFromDb error:", err);
    return getEphemeralReport(id) ?? null;
  }
}

export default async function ResultPage({
  params,
  searchParams,
}: ResultPageProps) {
  const { id } = await params;
  const { view } = await searchParams;
  const locale = (await getLocale()) as AppLocale;
  const initialReport = await loadReportFromDb(id);

  return (
    <ResultView
      reportId={id}
      initialReport={initialReport}
      locale={locale}
      isResponderView={view === "responder"}
    />
  );
}
