import { NextRequest } from "next/server";
import { matchVerifiedResources } from "@/features/resources/matchResources";
import { errorResponse, okResponse } from "@/lib/validation/api";
import { RESOURCE_TAGS, type ResourceTag } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  try {
    const tagsParam = req.nextUrl.searchParams.get("tags");
    let tags: ResourceTag[] | undefined;

    if (tagsParam) {
      const validSet = new Set<string>(RESOURCE_TAGS);
      const parsed = tagsParam
        .split(",")
        .map((t) => t.trim())
        .filter((t): t is ResourceTag => validSet.has(t));
      tags = parsed.length > 0 ? parsed : undefined;
    }

    const result = await matchVerifiedResources(tags);
    return okResponse(result);
  } catch (error) {
    console.error("GET /api/resources error:", error);
    return errorResponse(
      "RESOURCES_LOAD_FAILED",
      "Unable to load verified resources.",
      500
    );
  }
}
