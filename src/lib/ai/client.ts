import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

export function getPrimaryModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen";
}

export function getFallbackModel(): string {
  return process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export interface MediaPart {
  mimeType: string;
  base64Data: string;
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 20000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
