import { z } from "@/lib/validation/zod";

/**
 * Footer social links (Admin → Theme editor → Footer → Social links).
 * The admin pastes a profile URL; the platform is detected from the host.
 * Only http(s) URLs are stored, and the footer shows nothing when the list is empty.
 */
export interface SocialPlatform {
  id: string;
  label: string;
  /** Host names (without "www.") that identify the platform. */
  hosts: string[];
  placeholder: string;
}

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  { id: "linkedin", label: "LinkedIn", hosts: ["linkedin.com", "lnkd.in"], placeholder: "https://www.linkedin.com/company/your-company" },
  { id: "x", label: "X (Twitter)", hosts: ["x.com", "twitter.com"], placeholder: "https://x.com/yourhandle" },
  { id: "facebook", label: "Facebook", hosts: ["facebook.com", "fb.com", "fb.me", "m.facebook.com"], placeholder: "https://www.facebook.com/yourpage" },
  { id: "instagram", label: "Instagram", hosts: ["instagram.com", "instagr.am"], placeholder: "https://www.instagram.com/yourhandle" },
  { id: "youtube", label: "YouTube", hosts: ["youtube.com", "youtu.be", "m.youtube.com"], placeholder: "https://www.youtube.com/@yourchannel" },
  { id: "tiktok", label: "TikTok", hosts: ["tiktok.com"], placeholder: "https://www.tiktok.com/@yourhandle" },
  { id: "threads", label: "Threads", hosts: ["threads.net", "threads.com"], placeholder: "https://www.threads.net/@yourhandle" },
  { id: "bluesky", label: "Bluesky", hosts: ["bsky.app"], placeholder: "https://bsky.app/profile/yourhandle" },
  { id: "pinterest", label: "Pinterest", hosts: ["pinterest.com", "pin.it"], placeholder: "https://www.pinterest.com/yourprofile" },
  { id: "github", label: "GitHub", hosts: ["github.com"], placeholder: "https://github.com/your-org" },
  { id: "dribbble", label: "Dribbble", hosts: ["dribbble.com"], placeholder: "https://dribbble.com/yourprofile" },
  { id: "behance", label: "Behance", hosts: ["behance.net"], placeholder: "https://www.behance.net/yourprofile" },
  { id: "medium", label: "Medium", hosts: ["medium.com"], placeholder: "https://medium.com/@yourprofile" },
  { id: "substack", label: "Substack", hosts: ["substack.com"], placeholder: "https://yourname.substack.com" },
  { id: "whatsapp", label: "WhatsApp", hosts: ["wa.me", "whatsapp.com", "api.whatsapp.com"], placeholder: "https://wa.me/15551234567" },
  { id: "telegram", label: "Telegram", hosts: ["t.me", "telegram.me"], placeholder: "https://t.me/yourhandle" },
  { id: "discord", label: "Discord", hosts: ["discord.gg", "discord.com"], placeholder: "https://discord.gg/invite-code" },
  { id: "reddit", label: "Reddit", hosts: ["reddit.com"], placeholder: "https://www.reddit.com/r/yourcommunity" },
  { id: "snapchat", label: "Snapchat", hosts: ["snapchat.com"], placeholder: "https://www.snapchat.com/add/yourhandle" },
  { id: "vimeo", label: "Vimeo", hosts: ["vimeo.com"], placeholder: "https://vimeo.com/yourchannel" },
  { id: "twitch", label: "Twitch", hosts: ["twitch.tv"], placeholder: "https://www.twitch.tv/yourchannel" },
  { id: "mastodon", label: "Mastodon", hosts: ["mastodon.social", "mastodon.online", "mstdn.social"], placeholder: "https://mastodon.social/@yourhandle" },
  { id: "upwork", label: "Upwork", hosts: ["upwork.com"], placeholder: "https://www.upwork.com/freelancers/your-profile" },
  { id: "fiverr", label: "Fiverr", hosts: ["fiverr.com"], placeholder: "https://www.fiverr.com/yourprofile" },
  { id: "google", label: "Google Business", hosts: ["g.page", "maps.app.goo.gl", "business.google.com", "maps.google.com", "goo.gl"], placeholder: "https://g.page/your-business" },
  { id: "yelp", label: "Yelp", hosts: ["yelp.com"], placeholder: "https://www.yelp.com/biz/your-business" },
  { id: "website", label: "Other link", hosts: [], placeholder: "https://example.com/profile" },
];

const PLATFORM_IDS = new Set(SOCIAL_PLATFORMS.map((p) => p.id));
export const MAX_SOCIAL_LINKS = 30;

export interface FooterSocialLink {
  id: string;
  platform: string;
  url: string;
  /** Optional custom accessible name, e.g. "Founder on LinkedIn". */
  label?: string;
}

export function getSocialPlatform(id: string): SocialPlatform {
  return SOCIAL_PLATFORMS.find((p) => p.id === id) ?? SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];
}

/** Accepts "linkedin.com/in/x" or "https://…"; returns a safe https/http URL or "". */
export function normalizeSocialUrl(raw: unknown): string {
  let t = typeof raw === "string" ? raw.trim() : "";
  if (!t) return "";
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t.replace(/^\/+/, "")}`;
  let url: URL;
  try {
    url = new URL(t);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";
  if (!url.hostname.includes(".") || url.username || url.password) return "";
  const out = url.toString();
  return out.length > 300 || /[\s<>"']/.test(out) ? "" : out;
}

export function detectSocialPlatform(rawUrl: string): string {
  const url = normalizeSocialUrl(rawUrl);
  if (!url) return "website";
  const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  for (const p of SOCIAL_PLATFORMS) {
    if (p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return p.id;
  }
  return "website";
}

export const socialLinksSchema = z
  .array(
    z.object({
      id: z.string().max(40).optional(),
      platform: z.string().max(30),
      url: z.string().max(400),
      label: z.string().max(80).optional(),
    })
  )
  .max(MAX_SOCIAL_LINKS);

function cleanId(raw: unknown, index: number): string {
  const t = typeof raw === "string" ? raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) : "";
  return t || `social-${index + 1}`;
}

/** Server-side clean-up: unsafe or empty URLs and duplicates are dropped. */
export function sanitizeSocialLinks(raw: unknown): FooterSocialLink[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: FooterSocialLink[] = [];
  raw.slice(0, MAX_SOCIAL_LINKS).forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const r = item as Record<string, unknown>;
    const url = normalizeSocialUrl(r.url);
    if (!url || seen.has(url)) return;
    seen.add(url);
    const platform = typeof r.platform === "string" && PLATFORM_IDS.has(r.platform) ? r.platform : detectSocialPlatform(url);
    const label =
      typeof r.label === "string" ? r.label.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) : "";
    let id = cleanId(r.id, index);
    while (out.some((l) => l.id === id)) id = `${id}-${index}`;
    out.push({ id, platform, url, ...(label ? { label } : {}) });
  });
  return out;
}
