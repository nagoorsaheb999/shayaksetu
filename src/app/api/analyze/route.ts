import { NextRequest } from "next/server";
import { createAnalyzedReport } from "@/features/reports/createReport";
import type { MediaPart } from "@/lib/ai/client";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { errorResponse, okResponse } from "@/lib/validation/api";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/opus",
  "audio/wav",
  "audio/mp3",
  "audio/mpeg",
  "audio/m4a",
  "audio/aac",
  "audio/flac",
  "audio/mp4",
]);

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 3.8 * 1024 * 1024;

function normalizeMimeType(mime: string): string {
  return mime.split(";")[0]?.trim().toLowerCase() ?? "";
}

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const rate = checkRateLimit(`analyze:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Too many requests. Please wait ${rate.retryAfterSeconds}s or call 112 directly.`,
      429
    );
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (contentLength > MAX_TOTAL_BYTES) {
    return errorResponse(
      "PAYLOAD_TOO_LARGE",
      "Total upload size exceeds limit. Please attach fewer or smaller files.",
      413
    );
  }

  try {
    const formData = await req.formData();
    const text = stripControlChars(String(formData.get("text") ?? "").trim()).slice(0, 4000);
    const consentToSave = String(formData.get("consentToSave") ?? "true") === "true";

    const latRaw = formData.get("lat");
    const lngRaw = formData.get("lng");
    const locationLabel = stripControlChars(
      String(formData.get("locationLabel") ?? "").trim()
    ).slice(0, 200);

    let location: { lat: number; lng: number } | null = null;
    if (latRaw !== null && lngRaw !== null) {
      const lat = Number(latRaw);
      const lng = Number(lngRaw);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        location = { lat, lng };
      }
    }

    const imageEntries = formData.getAll("images");
    const images: MediaPart[] = [];
    let totalMediaBytes = 0;

    for (const entry of imageEntries.slice(0, 3)) {
      if (!(entry instanceof File) || entry.size === 0) continue;
      const mime = normalizeMimeType(entry.type);
      if (!ALLOWED_IMAGE_TYPES.has(mime)) {
        return errorResponse(
          "INVALID_IMAGE_TYPE",
          "Only JPEG, PNG, and WebP images are supported.",
          400
        );
      }
      if (entry.size > MAX_IMAGE_BYTES) {
        return errorResponse(
          "IMAGE_TOO_LARGE",
          "Each compressed image must be under 1.5 MB.",
          400
        );
      }
      totalMediaBytes += entry.size;
      const buf = Buffer.from(await entry.arrayBuffer());
      images.push({
        mimeType: mime,
        base64Data: buf.toString("base64"),
      });
    }

    let audio: MediaPart | null = null;
    const audioEntry = formData.get("audio");
    if (audioEntry instanceof File && audioEntry.size > 0) {
      const mime = normalizeMimeType(audioEntry.type);
      if (!ALLOWED_AUDIO_TYPES.has(mime)) {
        return errorResponse(
          "INVALID_AUDIO_TYPE",
          "Unsupported audio format. Please record again or type your message.",
          400
        );
      }
      if (audioEntry.size > MAX_AUDIO_BYTES) {
        return errorResponse(
          "AUDIO_TOO_LARGE",
          "Voice note must be under 2 MB (max 60 seconds).",
          400
        );
      }
      totalMediaBytes += audioEntry.size;
      const buf = Buffer.from(await audioEntry.arrayBuffer());
      audio = {
        mimeType: mime === "audio/mp4" ? "audio/m4a" : mime,
        base64Data: buf.toString("base64"),
      };
    }

    if (totalMediaBytes > MAX_TOTAL_BYTES) {
      return errorResponse(
        "PAYLOAD_TOO_LARGE",
        "Combined media files are too large. Remove one file and try again.",
        413
      );
    }

    if (!text && images.length === 0 && !audio) {
      return errorResponse(
        "EMPTY_REPORT",
        "Please describe the emergency in text, attach a photo, or record a voice note.",
        400
      );
    }

    const report = await createAnalyzedReport({
      text,
      images,
      audio,
      consentToSave,
      location,
      locationLabel: locationLabel || undefined,
    });

    return okResponse(report, 200);
  } catch (error) {
    console.error("POST /api/analyze error:", error);
    return errorResponse(
      "ANALYZE_FAILED",
      "Could not complete analysis. Please call 112 if this is an emergency.",
      500
    );
  }
}
