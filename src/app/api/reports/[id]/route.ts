import { NextRequest } from "next/server";
import { z } from "zod";
import { matchVerifiedResources } from "@/features/resources/matchResources";
import { connectToDatabase } from "@/lib/db/connect";
import {
  getEphemeralReport,
  updateEphemeralReport,
} from "@/lib/db/ephemeralStore";
import { isAdminAuthenticated } from "@/lib/security/adminAuth";
import { errorResponse, okResponse } from "@/lib/validation/api";
import {
  AnalysisOutputSchema,
  REPORT_STATUSES,
} from "@/lib/validation/schemas";
import { AuditLogModel } from "@/models/AuditLog";
import { ReportModel } from "@/models/Report";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return errorResponse("INVALID_ID", "Invalid report ID", 400);
  }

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
      status: "new" | "checking" | "verified" | "resolved" | "false";
      verificationNotes?: string;
      possibleDuplicateOf?: string | null;
    } | null>();

    if (!doc) {
      return errorResponse("NOT_FOUND", "Report not found or expired", 404);
    }

    const parsed = AnalysisOutputSchema.parse(doc.analysis);
    const { resources: contacts } = await matchVerifiedResources(
      parsed.resourceTags
    );

    const coords = doc.location?.coordinates;
    const location =
      Array.isArray(coords) && coords.length === 2
        ? { lng: coords[0], lat: coords[1] }
        : null;

    return okResponse({
      reportId: doc.reportId,
      saved: true,
      createdAt: doc.createdAt.toISOString(),
      expiresAt: doc.expiresAt.toISOString(),
      consentToSave: doc.consentToSave,
      inputText: doc.inputText,
      analysis: parsed,
      sourceMode: doc.sourceMode,
      urgencyFloor: doc.urgencyFloor,
      modelUsed: doc.sourceMode,
      contacts,
      location,
      locationLabel: doc.locationLabel ?? null,
      status: doc.status,
      verificationNotes: doc.verificationNotes ?? "",
      possibleDuplicateOf: doc.possibleDuplicateOf ?? null,
    });
  } catch (error) {
    console.error("GET /api/reports/[id] error:", error);
    const eph = getEphemeralReport(id);
    if (eph) {
      return okResponse(eph);
    }
    return errorResponse("REPORT_FETCH_FAILED", "Could not load report.", 500);
  }
}

const PatchBodySchema = z.object({
  status: z.enum(REPORT_STATUSES).optional(),
  verificationNotes: z.string().max(1000).optional(),
});

export async function PATCH(req: NextRequest, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return errorResponse("UNAUTHORIZED", "Admin login required.", 401);
  }
  const { id } = await context.params;
  try {
    const body = PatchBodySchema.safeParse(await req.json());
    if (!body.success) {
      return errorResponse("INVALID_BODY", "Invalid update payload.", 400);
    }

    await connectToDatabase();
    const updated = await ReportModel.findOneAndUpdate(
      { reportId: id },
      { $set: body.data },
      { returnDocument: "after" }
    ).lean<{ status?: string; verificationNotes?: string } | null>();

    if (!updated) {
      const ephUpdated = updateEphemeralReport(id, body.data);
      if (!ephUpdated) {
        return errorResponse("NOT_FOUND", "Report not found.", 404);
      }
      return okResponse({
        reportId: id,
        updated: true,
        status: ephUpdated.status,
        verificationNotes: ephUpdated.verificationNotes,
      });
    }

    await AuditLogModel.create({
      action: "report_updated",
      actor: "admin",
      reportId: id,
      details: body.data,
    });

    return okResponse({
      reportId: id,
      updated: true,
      status: updated.status,
      verificationNotes: updated.verificationNotes ?? "",
    });
  } catch (error) {
    console.error("PATCH /api/reports/[id] error:", error);
    try {
      const fallbackBody = PatchBodySchema.safeParse(await req.clone().json().catch(() => ({})));
      if (fallbackBody.success) {
        const ephUpdated = updateEphemeralReport(id, fallbackBody.data);
        if (ephUpdated) {
          return okResponse({
            reportId: id,
            updated: true,
            status: ephUpdated.status,
            verificationNotes: ephUpdated.verificationNotes,
          });
        }
      }
    } catch {
      // Ignore fallback parse error
    }
    return errorResponse("UPDATE_FAILED", "Could not update report.", 500);
  }
}
