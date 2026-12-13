import { NextRequest } from "next/server";
import { z } from "zod";
import { matchVerifiedResources } from "@/features/resources/matchResources";
import { analyzeEmergency } from "@/lib/ai/analyze";
import { connectToDatabase } from "@/lib/db/connect";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { errorResponse, okResponse } from "@/lib/validation/api";
import { AuditLogModel } from "@/models/AuditLog";
import { ReportModel } from "@/models/Report";

const FollowUpSchema = z.object({
  inputText: z.string().max(4000).optional(),
  answers: z
    .array(
      z.object({
        question: z.string().max(300),
        answer: z.string().max(500),
      })
    )
    .max(3),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = checkRateLimit(`followup:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Please wait ${rate.retryAfterSeconds}s before retrying.`,
      429
    );
  }

  const { id } = await context.params;
  try {
    const parsedBody = FollowUpSchema.safeParse(await req.json());
    if (!parsedBody.success) {
      return errorResponse("INVALID_BODY", "Invalid follow-up answers.", 400);
    }

    const followUpContext = parsedBody.data.answers
      .filter((a) => a.answer.trim().length > 0)
      .map((a) => `Q: ${a.question}\nA: ${a.answer}`)
      .join("\n\n");

    let baseText = parsedBody.data.inputText ?? "";
    let dbDocExists = false;

    try {
      await connectToDatabase();
      const existing = await ReportModel.findOne({ reportId: id })
        .select("inputText")
        .lean<{ inputText: string } | null>();
      if (existing) {
        dbDocExists = true;
        if (!baseText) baseText = existing.inputText;
      }
    } catch {
      // Allow stateless follow-up if DB unavailable
    }

    const aiResult = await analyzeEmergency({
      text: baseText,
      followUpContext,
    });

    const { resources: contacts } = await matchVerifiedResources(
      aiResult.analysis.resourceTags
    );

    if (dbDocExists) {
      await ReportModel.updateOne(
        { reportId: id },
        {
          $set: {
            analysis: aiResult.analysis,
            categories: aiResult.analysis.categories,
            urgency: aiResult.analysis.urgency,
            urgencyFloor: aiResult.urgencyFloor,
            sourceMode: aiResult.sourceMode,
          },
        }
      );
      await AuditLogModel.create({
        action: "report_followup",
        actor: "user",
        reportId: id,
        details: { urgency: aiResult.analysis.urgency },
      });
    }

    return okResponse({
      analysis: aiResult.analysis,
      sourceMode: aiResult.sourceMode,
      urgencyFloor: aiResult.urgencyFloor,
      modelUsed: aiResult.modelUsed,
      notice: aiResult.notice,
      contacts,
    });
  } catch (error) {
    console.error("POST /api/reports/[id]/follow-up error:", error);
    return errorResponse(
      "FOLLOWUP_FAILED",
      "Could not update analysis. Call 112 if urgent.",
      500
    );
  }
}
