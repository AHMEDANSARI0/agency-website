# Bots and crawlers (Phase 27)

Goal: **good bots crawl freely** (more visibility in Google, Bing and AI search) and **bad bots
are blocked** (less load, fewer attacks).

## What the code already does

| Layer | File | Effect |
|---|---|---|
| robots.txt | `src/app/robots.ts` | Welcomes search engines, social link-preview bots and AI search crawlers. Hides `/admin`, `/api/` and `/page-preview/`. Asks abusive scrapers to stay out. Points to `sitemap.xml` |
| Edge middleware | `src/middleware.ts` + `src/lib/security/bot-policy.ts` | **403** for vulnerability scanners (sqlmap, nikto, nuclei, wpscan…) and for scrapers that ignore robots.txt (Bytespider, MJ12bot, DotBot…). **404** (cheap, no page render) for exploit probes such as `/.env`, `/.git/`, `/wp-login.php`, `/xmlrpc.php` and `/phpmyadmin`. `.php/.asp` URLs return 404 only *after* Admin redirects, so old-site redirects still work |
| Sitemap | `src/app/sitemap.ts` | All public pages with last-modified dates |
| Admin | middleware + headers | `X-Robots-Tag: noindex` on every admin response |

**Welcome bots:** Googlebot (all variants), Bingbot, DuckDuckBot, Applebot, Yandex, Baidu, Petal,
Seznam; Facebook, LinkedIn, X/Twitter, WhatsApp, Slack, Discord, Telegram, Pinterest and Reddit
previews; OAI-SearchBot, ChatGPT-User, GPTBot, PerplexityBot, Claude-SearchBot, Claude-User,
ClaudeBot, Google-Extended, Applebot-Extended, Amazonbot, Meta AI, DuckAssist, Mistral and CCBot.

AI *training* bots (GPTBot, ClaudeBot, CCBot, Google-Extended) are allowed on purpose. For an agency,
being known to AI assistants means more recommendations. To opt out of training, move those names
from `AI_SEARCH_BOTS` into `BLOCKED_CRAWLERS`, or use Cloudflare's **Training → Disallow** (below).

AhrefsBot and SemrushBot are **not** blocked: they power the backlink and authority metrics that
others use to judge the site.

Fake "Googlebot" user agents cannot be detected in app code. Cloudflare does that (rule 1 below).

## Cloudflare dashboard checklist (owner)

1. **Security → Settings → Bot traffic → Bot Fight Mode: ON** (free). Verified good bots are not
   challenged. Note: on the Free plan WAF rules cannot skip Bot Fight Mode. If an uptime monitor or
   webhook gets challenged, turn it off and rely on the rules below.
2. **Security → Settings → AI Crawler and Agent access policies**
   - Search: **Allow**
   - Agent: **Allow**
   - Training: **Allow** (maximum AI visibility) or **Disallow** (opt out of training while keeping
     search).
   - **Never choose "Block" or "Block on pages with ads" for Training.** Since 15 Sep 2026 that also
     blocks Googlebot, Bingbot and Applebot, because they are mixed search+training crawlers.
     Domains added after that date may have block-on-ads defaults, so check this setting once.
3. **Bot Preference Sync / managed robots.txt:** leave **OFF**, unless you chose Training =
   Disallow. When on, Cloudflare *prepends* its own rules to our robots.txt. Afterwards open
   `https://montolab.com/robots.txt` and check that the top does not disallow crawlers you want.
4. **Security → WAF → Custom rules** (Free plan allows 5):
   - *Block fake search bots.* Expression:
     `(http.user_agent contains "Googlebot" or http.user_agent contains "bingbot" or http.user_agent contains "Applebot") and not cf.client.bot`.
     Action: **Block**.
   - *Block exploit probes at the edge* (saves Worker requests). Expression:
     `(http.request.uri.path contains "/wp-" or http.request.uri.path contains "xmlrpc.php" or http.request.uri.path contains "/.env" or http.request.uri.path contains "/.git" or http.request.uri.path contains "phpmyadmin")`.
     Action: **Block**.
5. **Caching → Configuration → Crawler Hints: ON** (free). Tells Bing, Yandex and other IndexNow
   engines about changed pages, so they are indexed faster.
6. **AI Crawl Control → Crawlers:** after a week, check that the search crawlers you want show
   **Allow** and few "Unsuccessful" requests.

## Search engine accounts (owner)

- **Google Search Console:** verify the domain (DNS TXT via Cloudflare), submit
  `https://montolab.com/sitemap.xml`, then use URL Inspection → Request indexing for the home page.
- **Bing Webmaster Tools:** import from Search Console (one click) and submit the sitemap. Bing also
  feeds ChatGPT search, DuckDuckGo and Yahoo.

## Verify after deploy

```bash
curl -s https://montolab.com/robots.txt
curl -s -o /dev/null -w "%{http_code}\n" -A "Googlebot/2.1" https://montolab.com/      # 200
curl -s -o /dev/null -w "%{http_code}\n" -A "sqlmap/1.8" https://montolab.com/         # 403
curl -s -o /dev/null -w "%{http_code}\n" https://montolab.com/.env                      # 404
```

With the Cloudflare fake-bot rule active, the Googlebot `curl` above returns 403. That is correct,
because it is not a verified Google IP. Use Search Console → URL Inspection → Live test instead.
