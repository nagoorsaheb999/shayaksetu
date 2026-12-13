import { NextRequest } from "next/server";
import { connectToDatabase } from "@/lib/db/connect";
import { listEphemeralReports } from "@/lib/db/ephemeralStore";
import { isAdminAuthenticated } from "@/lib/security/adminAuth";
import { errorResponse, okResponse } from "@/lib/validation/api";
import { ReportModel } from "@/models/Report";

export const dynamic = "force-dynamic";

const URGENCY_ORDER: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return errorResponse("UNAUTHORIZED", "Admin login required.", 401);
  }

  try {
    await connectToDatabase();
    const status = req.nextUrl.searchParams.get("status");
    const urgency = req.nextUrl.searchParams.get("urgency");
    const category = req.nextUrl.searchParams.get("category");
    const sortBy = req.nextUrl.searchParams.get("sort") || "newest";

    const filter: Record<string, unknown> = {};
    if (status && status !== "all") filter.status = status;
    if (urgency && urgency !== "all") filter.urgency = urgency;
    if (category && category !== "all") filter.categories = category;

    const docs = await ReportModel.find(filter)
      .select(
        "reportId urgency categories status sourceMode verificationNotes possibleDuplicateOf location createdAt inputText transcript analysis.title analysis.summary.en analysis.locationClues analysis.peopleAtRisk media"
      )
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const sorted =
      sortBy === "urgency"
        ? [...docs].sort((a, b) => {
            const rankA = URGENCY_ORDER[String(a.urgency)] ?? 9;
            const rankB = URGENCY_ORDER[String(b.urgency)] ?? 9;
            if (rankA !== rankB) return rankA - rankB;
            return (
              new Date(b.createdAt as Date).getTime() -
              new Date(a.createdAt as Date).getTime()
            );
          })
        : docs;

    const items = sorted.map((d) => {
      const coords = (d.location as { coordinates?: [number, number] } | undefined)
        ?.coordinates;
      const analysis = d.analysis as
        | {
            title?: string;
            summary?: { en?: string };
            locationClues?: string[];
            peopleAtRisk?: { count?: number | null; vulnerable?: string[] };
          }
        | undefined;
      return {
        reportId: d.reportId as string,
        title: analysis?.title ?? "Emergency report",
        summary: analysis?.summary?.en ?? "",
        inputText: (d.inputText as string) ?? "",
        transcript: (d.transcript as string | null) ?? null,
        locationClues: analysis?.locationClues ?? [],
        peopleAtRisk: analysis?.peopleAtRisk ?? { count: null, vulnerable: [] },
        media: (d.media as {
          images?: { mimeType: string; dataUrl: string }[];
          audio?: { mimeType: string; dataUrl: string } | null;
        } | undefined) ?? undefined,
        urgency: d.urgency as "critical" | "high" | "medium" | "low",
        categories: (d.categories as string[]) ?? [],
        status: d.status as string,
        sourceMode: d.sourceMode as string,
        verificationNotes: (d.verificationNotes as string) ?? "",
        possibleDuplicateOf: (d.possibleDuplicateOf as string | null) ?? null,
        location:
          Array.isArray(coords) && coords.length === 2
            ? { lng: coords[0], lat: coords[1] }
            : null,
        createdAt: new Date(d.createdAt as Date).toISOString(),
      };
    });

    const seenIds = new Set(items.map((i) => i.reportId));
    for (const d of listEphemeralReports()) {
      if (seenIds.has(d.reportId)) continue;
      if (status && status !== "all" && d.status !== status) continue;
      if (urgency && urgency !== "all" && d.analysis.urgency !== urgency) continue;
      if (category && category !== "all" && !d.analysis.categories.includes(category as never)) continue;
      items.push({
        reportId: d.reportId,
        title: d.analysis.title,
        summary: d.analysis.summary.en,
        inputText: d.inputText,
        transcript: d.analysis.transcript,
        locationClues: d.analysis.locationClues,
        peopleAtRisk: d.analysis.peopleAtRisk,
        media: d.media,
        urgency: d.analysis.urgency,
        categories: d.analysis.categories,
        status: d.status,
        sourceMode: d.sourceMode,
        verificationNotes: d.verificationNotes,
        possibleDuplicateOf: d.possibleDuplicateOf,
        location: d.location,
        createdAt: d.createdAt,
      });
    }

    if (sortBy !== "urgency") {
      items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    const res = okResponse({ reports: items });
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (error) {
    console.error("GET /api/admin/reports error:", error);
    const ephItems = listEphemeralReports()
      .map((d) => ({
        reportId: d.reportId,
        title: d.analysis.title,
        summary: d.analysis.summary.en,
        inputText: d.inputText,
        transcript: d.analysis.transcript,
        locationClues: d.analysis.locationClues,
        peopleAtRisk: d.analysis.peopleAtRisk,
        media: d.media,
        urgency: d.analysis.urgency,
        categories: d.analysis.categories,
        status: d.status,
        sourceMode: d.sourceMode,
        verificationNotes: d.verificationNotes,
        possibleDuplicateOf: d.possibleDuplicateOf,
        location: d.location,
        createdAt: d.createdAt,
      }))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    return okResponse({ reports: ephItems, fallback: true });
  }
}
