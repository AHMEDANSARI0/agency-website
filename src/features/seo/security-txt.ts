import { hasConfiguredContactEmail } from "@/lib/placeholders";

/**
 * Phase 46: RFC 9116 `/.well-known/security.txt` — tells researchers where to
 * report a security problem. Contact = the owner's contact email (Admin → Site
 * settings) when set, always followed by the public contact page. `Expires` is
 * rolled forward automatically (RFC 9116 asks for less than a year ahead).
 */
export const SECURITY_TXT_PATH = "/.well-known/security.txt";
export const SECURITY_TXT_VALID_DAYS = 180;

export function buildSecurityTxt(input: {
  baseUrl: string;
  contactEmail?: string | null;
  now?: Date;
}): string {
  const base = input.baseUrl.replace(/\/+$/, "");
  const now = input.now ?? new Date();
  const expires = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) +
      SECURITY_TXT_VALID_DAYS * 24 * 60 * 60 * 1000
  );
  const lines: string[] = [];
  if (hasConfiguredContactEmail(input.contactEmail)) {
    lines.push(`Contact: mailto:${input.contactEmail.trim()}`);
  }
  lines.push(`Contact: ${base}/contact`);
  lines.push(`Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, "Z")}`);
  lines.push("Preferred-Languages: en");
  lines.push(`Canonical: ${base}${SECURITY_TXT_PATH}`);
  return `${lines.join("\n")}\n`;
}
