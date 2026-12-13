import { matchVerifiedResources } from "@/features/resources/matchResources";
import { analyzeEmergency, type AnalyzeResult } from "@/lib/ai/analyze";
import type { MediaPart } from "@/lib/ai/client";
import { connectToDatabase } from "@/lib/db/connect";
import { saveEphemeralReport } from "@/lib/db/ephemeralStore";
import { generateReportId } from "@/lib/security/redact";
import type { ReportStatus, ResourceRecord } from "@/lib/validation/schemas";
import { AuditLogModel } from "@/models/AuditLog";
import { ReportModel } from "@/models/Report";

export interface CreateReportInput {
  text: string;
  images: MediaPart[];
  audio: MediaPart | null;
  consentToSave: boolean;
  location?: { lat: number; lng: number } | null;
  locationLabel?: string;
}

export interface ReportPayload {
  reportId: string;
  saved: boolean;
  createdAt: string;
  expiresAt: string;
  consentToSave: boolean;
  inputText: string;
  analysis: AnalyzeResult["analysis"];
  sourceMode: AnalyzeResult["sourceMode"];
  urgencyFloor: AnalyzeResult["urgencyFloor"];
  modelUsed: string;
  notice?: string;
  contacts: ResourceRecord[];
  location: { lat: number; lng: number } | null;
  locationLabel: string | null;
  status: ReportStatus;
  verificationNotes?: string;
  media?: {
    images: { mimeType: string; dataUrl: string }[];
    audio: { mimeType: string; dataUrl: string } | null;
  };
}

export async function createAnalyzedReport(
  input: CreateReportInput
): Promise<ReportPayload> {
  const aiResult = await analyzeEmergency({
    text: input.text,
    images: input.images,
    audio: input.audio,
  });

  const { resources: contacts } = await matchVerifiedResources(
    aiResult.analysis.resourceTags
  );

  const reportId = generateReportId();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let saved = false;

  const mediaPayload = input.consentToSave
    ? {
        images: input.images.slice(0, 3).map((img) => ({
          mimeType: img.mimeType,
          dataUrl: `data:${img.mimeType};base64,${img.base64Data}`,
        })),
        audio: input.audio
          ? {
              mimeType: input.audio.mimeType,
              dataUrl: `data:${input.audio.mimeType};base64,${input.audio.base64Data}`,
            }
          : null,
      }
    : undefined;

  if (input.consentToSave) {
    try {
      await connectToDatabase();

      // Check for possible duplicate within last 2 hours and 5km (if location provided)
      let possibleDuplicateOf: string | null = null;
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      if (input.location) {
        const dup = await ReportModel.findOne({
          createdAt: { $gte: twoHoursAgo },
          categories: { $in: aiResult.analysis.categories },
          location: {
            $near: {
              $geometry: {
                type: "Point",
                coordinates: [input.location.lng, input.location.lat],
              },
              $maxDistance: 5000,
            },
          },
        })
          .select("reportId")
          .lean<{ reportId: string } | null>();
        if (dup) possibleDuplicateOf = dup.reportId;
      }

      await ReportModel.create({
        reportId,
        consentToSave: true,
        inputText: input.text.slice(0, 4000),
        detectedLanguage: aiResult.analysis.detectedLanguage,
        transcript: aiResult.analysis.transcript,
        analysis: aiResult.analysis,
        categories: aiResult.analysis.categories,
        urgency: aiResult.analysis.urgency,
        urgencyFloor: aiResult.urgencyFloor,
        sourceMode: aiResult.sourceMode,
        ...(input.location
          ? {
              location: {
                type: "Point",
                coordinates: [input.location.lng, input.location.lat],
              },
            }
          : {}),
        locationLabel: input.locationLabel || undefined,
        status: "new",
        possibleDuplicateOf,
        media: mediaPayload,
        expiresAt,
      });

      await AuditLogModel.create({
        action: "report_created",
        actor: "user",
        reportId,
        details: {
          urgency: aiResult.analysis.urgency,
          sourceMode: aiResult.sourceMode,
          hasImages: input.images.length > 0,
          hasAudio: Boolean(input.audio),
        },
      });

      saved = true;
    } catch (dbError) {
      console.error("Failed to persist report to MongoDB:", dbError);
      saved = false;
    }
  }

  const payload: ReportPayload = {
    reportId,
    saved,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    consentToSave: input.consentToSave,
    inputText: input.text,
    analysis: aiResult.analysis,
    sourceMode: aiResult.sourceMode,
    urgencyFloor: aiResult.urgencyFloor,
    modelUsed: aiResult.modelUsed,
    notice: aiResult.notice,
    contacts,
    location: input.location ?? null,
    locationLabel: input.locationLabel ?? null,
    status: "new",
    media: mediaPayload,
  };

  if (input.consentToSave && !saved) {
    saveEphemeralReport({
      ...payload,
      verificationNotes: "",
      possibleDuplicateOf: null,
    });
  }

  return payload;
}
