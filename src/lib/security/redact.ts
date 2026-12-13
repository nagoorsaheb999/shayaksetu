import crypto from "node:crypto";

export function generateReportId(): string {
  return crypto.randomBytes(12).toString("base64url");
}

const PHONE_LIKE_REGEX =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/g;

const NAMED_PERSON_REGEX =
  /\b(?:[Mm]y\s+(?:son|daughter|child|wife|husband|father|mother|brother|sister)|[Nn]amed?|[Cc]alled)\s+([A-Z][a-z]{2,20}(?:\s+[A-Z][a-z]{2,20})?)/g;

/**
 * Redacts phone numbers and explicit personal names before generating a shareable summary.
 */
export function redactForSharing(text: string): string {
  let out = text.replace(PHONE_LIKE_REGEX, (m) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length >= 7) return "[redacted phone]";
    return m;
  });

  out = out.replace(NAMED_PERSON_REGEX, (full, namePart: string) =>
    full.replace(namePart, "[redacted name]")
  );

  return out;
}
