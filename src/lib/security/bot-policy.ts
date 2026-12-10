/**
 * Phase 27: crawler policy, i.e. which bots help visibility and which only cost money or probe for holes.
 *
 * Edge-safe (no Node imports): used by `src/app/robots.ts` (polite, voluntary rules)
 * and `src/middleware.ts` (hard 403/404 for bots that ignore robots.txt).
 *
 * Layers:
 *  1. robots.txt welcomes search engines, social link-preview bots and AI search/assistant
 *     crawlers (visibility in Google, Bing, ChatGPT, Perplexity, Claude, Apple, etc.).
 *  2. robots.txt asks abusive/low-value scrapers to stay out, and the middleware *enforces* it
 *     with a 403 because several of them ignore robots.txt.
 *  3. The middleware returns a cheap 404 for vulnerability-scanner tools and well-known
 *     exploit paths (/wp-login.php, /.env, /.git/…) so they never render a page or hit the DB.
 *
 * Fake "Googlebot" user agents cannot be verified here (it needs reverse DNS / IP ranges).
 * That is done at the Cloudflare edge with a WAF rule on `cf.client.bot`; see
 * docs/BOTS_AND_CRAWLERS.md.
 *
 * Matching is case-insensitive substring matching on the User-Agent header.
 */

/** Search engines: always allowed (core SEO visibility). */
export const SEARCH_ENGINE_BOTS = [
  "Googlebot",
  "Googlebot-Image",
  "Googlebot-News",
  "Googlebot-Video",
  "Storebot-Google",
  "Google-InspectionTool",
  "GoogleOther",
  "AdsBot-Google",
  "Bingbot",
  "BingPreview",
  "DuckDuckBot",
  "Applebot",
  "YandexBot",
  "Baiduspider",
  "Slurp",
  "PetalBot",
  "SeznamBot",
] as const;

/** Link previews on social/chat apps (WhatsApp, LinkedIn, X, Facebook, Slack…). */
export const SOCIAL_PREVIEW_BOTS = [
  "facebookexternalhit",
  "Facebot",
  "meta-externalfetcher",
  "Twitterbot",
  "LinkedInBot",
  "Slackbot",
  "Discordbot",
  "WhatsApp",
  "TelegramBot",
  "Pinterestbot",
  "redditbot",
] as const;

/**
 * AI search / assistant crawlers. Allowed so the agency can be found and cited in
 * ChatGPT search, Perplexity, Claude, Gemini, Apple Intelligence, Meta AI, Alexa, etc.
 * (Google-Extended / Applebot-Extended are robots.txt-only tokens, not separate crawlers.)
 */
export const AI_SEARCH_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "DuckAssistBot",
  "MistralAI-User",
  "meta-externalagent",
  "Amazonbot",
  "CCBot",
] as const;

/**
 * Abusive or low-value scrapers: heavy crawling, no search visibility in return,
 * several known to ignore robots.txt. Disallowed in robots.txt AND blocked (403) at the edge.
 * SEO-audit crawlers that power backlink/authority metrics (AhrefsBot, SemrushBot)
 * are intentionally NOT listed.
 */
export const BLOCKED_CRAWLERS = [
  "Bytespider",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "DataForSeoBot",
  "Barkrowler",
  "SeekportBot",
  "serpstatbot",
  "MegaIndex",
  "ImagesiftBot",
  "Diffbot",
  "omgili",
  "Timpibot",
  "magpie-crawler",
  "ZoominfoBot",
  "Webzio-Extended",
  "Scrapy",
] as const;

/** Vulnerability scanners / attack tools (they never read robots.txt). */
export const SCANNER_USER_AGENTS = [
  "sqlmap",
  "nikto",
  "nmap scripting engine",
  "masscan",
  "zgrab",
  "nuclei",
  "wpscan",
  "acunetix",
  "netsparker",
  "dirbuster",
  "gobuster",
  "feroxbuster",
  "fuzz faster u fool",
  "wfuzz",
  "havij",
  "openvas",
  "w3af",
  "jorgee",
  "fimap",
  "commix",
  "censysinspect",
] as const;

/**
 * Well-known exploit/probe paths. This site is not WordPress/PHP and never serves
 * dotfiles, so these can only be attacks. Matched against the lower-cased pathname.
 */
const PROBE_PATH_PATTERNS: readonly RegExp[] = [
  /(?:^|\/)\.(?:env|git|svn|hg|aws|ssh|ds_store|htaccess|htpasswd|npmrc|docker)(?:[./_-]|$)/,
  /^\/(?:wp-admin|wp-includes|wp-json|wp-content\/plugins)(?:\/|$)/,
  /(?:^|\/)(?:wp-login|wp-config|xmlrpc|wlwmanifest|phpinfo|eval-stdin)\.php/,
  /^\/(?:phpmyadmin|pma|myadmin|mysqladmin|adminer|cgi-bin|vendor\/phpunit|server-status|actuator|boaform|hnap1)(?:\/|$)/,
];

/**
 * Legacy server-script URLs (.php/.asp/.jsp/.cgi). Checked by the middleware only AFTER
 * Admin redirects, so an old-site URL such as /about.php can still be redirected.
 */
const LEGACY_SCRIPT_PATTERN = /\.(?:php\d?|phtml|asp|aspx|jsp|cgi)$/;

const lowerList = (list: readonly string[]) => list.map((item) => item.toLowerCase());
const BLOCKED_CRAWLERS_LOWER = lowerList(BLOCKED_CRAWLERS);
const SCANNER_USER_AGENTS_LOWER = lowerList(SCANNER_USER_AGENTS);
const ALLOWED_BOTS_LOWER = lowerList([
  ...SEARCH_ENGINE_BOTS,
  ...SOCIAL_PREVIEW_BOTS,
  ...AI_SEARCH_BOTS,
]);

export type BotDecision =
  | { action: "allow" }
  | { action: "block"; reason: "scanner" | "blocked-crawler" }
  | { action: "not-found"; reason: "probe-path" };

/** True when the User-Agent belongs to a crawler we want (search, social preview, AI search). */
export function isWelcomeBot(userAgent: string | null | undefined): boolean {
  const ua = (userAgent ?? "").toLowerCase();
  return Boolean(ua) && ALLOWED_BOTS_LOWER.some((name) => ua.includes(name.toLowerCase()));
}

function decodedLowerPath(pathname: string): string {
  const path = pathname.toLowerCase();
  try {
    return decodeURIComponent(path);
  } catch {
    return path; // Malformed escapes are treated literally.
  }
}

/** Exploit paths that can never be legitimate here (checked before anything else). */
export function isProbePath(pathname: string): boolean {
  const path = decodedLowerPath(pathname);
  return PROBE_PATH_PATTERNS.some((pattern) => pattern.test(path));
}

/** Old server-script URLs; 404 unless an Admin redirect matched first. */
export function isLegacyScriptPath(pathname: string): boolean {
  return LEGACY_SCRIPT_PATTERN.test(decodedLowerPath(pathname));
}

/**
 * Decide what the edge does with a request. Welcome bots are never blocked by
 * user agent; probe paths are 404 for everyone (they do not exist on this site).
 */
export function classifyBotRequest(
  userAgent: string | null | undefined,
  pathname: string
): BotDecision {
  if (isProbePath(pathname)) return { action: "not-found", reason: "probe-path" };
  const ua = (userAgent ?? "").toLowerCase().slice(0, 512);
  if (!ua || isWelcomeBot(ua)) return { action: "allow" };
  if (SCANNER_USER_AGENTS_LOWER.some((name) => ua.includes(name))) {
    return { action: "block", reason: "scanner" };
  }
  if (BLOCKED_CRAWLERS_LOWER.some((name) => ua.includes(name))) {
    return { action: "block", reason: "blocked-crawler" };
  }
  return { action: "allow" };
}
