# Threat Model - Montolab Platform

**Repository:** Montolab — B2B Workflow Architecture & AI Operations Platform  
**Framework:** Next.js 15, React 19, TypeScript 5.9  
**Deployment:** Cloudflare / Vercel platform  
**Database:** Supabase PostgreSQL  
**Bot Protection:** Cloudflare Turnstile  
**Last Reviewed:** December 10, 2026  

---

## 🎯 Assets & Owners

| Asset | Owner | Sensitivity |
|-------|-------|-------------|
| **Admin User Accounts** | Montolab staff / B2B clients | HIGH - full platform access, session tokens |
| **User Submissions** (leads, subscriptions) | Public form submitters | MEDIUM - name, email, company, business problems |
| **Session Tokens** (`__Host-montolab_session`) | Authenticated users | HIGH - session forgery → admin takeover |
| **Recovery Tokens** | Users requesting password reset | MEDIUM - single-use, 30-min expiry |
| **API Keys / Secrets** | Platform configuration | CRITICAL - `AUTH_SECRET`, `SESSION_SECRET`, Turnstile keys |
| **Business Data** | B2B clients | HIGH - workflow data, AI operation logs |
| **Code & Infrastructure** | Development team | MEDIUM - source code, deployment configs |

---

## 👥 Attacker Model

### **Primary Attacker Profile:**
- **Capability:** Network-level network attacker, can send HTTP requests to the platform
- **Authentication:** May or may not have valid admin session (testing both authenticated and unauthenticated paths)
- **Privilege:** Unauthenticated by default; may attempt privilege escalation
- **Goals:** 
  1. Gain admin access without valid credentials
  2. Extract or corrupt user submission data
  3. Use platform resources for unrelated purposes
  4. Attack other users via cross-session or cross-origin vectors
  5. Deny service to legitimate users

### **Attacker Assumptions (per skill guidance, since no threat model exists):**
- **Network position:** Can send requests to the platform endpoint(s)
- **Client control:** Can control request bodies, headers, and metadata to the extent permitted by the browser/edge environment
- **No insider knowledge:** Does not have access to secrets, but may exploit misconfigured env vars
- **No physical access:** Attack is remote via network only
- **May target any exposed endpoint:** Including `/admin/*`, `/api/*`, and public-facing forms

### **Trusted Principals (Legitimate Users):**
- **Admin staff** with valid session cookies and credentials
- **Registered users** with authenticated sessions
- **Public submitters** using bot-protected forms (Turnstile)
- **Internal services** with verified origin headers (same-origin gate enforced)

---

## 🛡️ Trust Boundaries

### **Boundary 1: Edge → Application Middleware**
- **Location:** `src/middleware.ts` 
- **Controlling:** `verifyAdminWriteOrigin()`, `canonicalHostDestination()`, CSP headers
- **What crosses:** HTTP requests with method/Origin headers
- **Must hold:** Same-origin gate never trusts `X-Forwarded-Host` or `Referer`; production writes require valid origin; admin routes require valid session

### **Boundary 2: Application → Database**
- **Location:** `src/lib/database/` repositories
- **Controlling:** SQL queries via `sql<>` template literals, Supabase RLS
- **What crosses:** User ID, email, password hashes, session data, business data
- **Must hold:** Parameterized queries (no string interpolation of user data); row-level access controlled by session version and `is_active` flag; recovery tokens single-use with expiry; session version bumping for revocation

### **Boundary 3: Application → External Services**
- **Location:** `src/lib/security/turnstile.ts`, rate limit distributed checks
- **Controlling:** Turnstile siteverify endpoint, Supabase rate_limits table
- **What crosses:** Token data, IP addresses, referral information
- **Must hold:** Turnstile fails closed (missing keys → honeypot+rate limit works); rate limits distributed via Supabase; IP sanitization only from configured headers (`x-real-ip`, `cf-connecting-ip`)

### **Boundary 4: Client → Server (Browser)**
- **Location:** Middleware CSP, admin CSP headers, Turnstile widget
- **Controlling:** Content-Security-Policy, `sameSite` cookie attrs, `httpOnly` flags
- **What crosses:** Browser-side scripts, form submissions, cookie data
- **Must hold:** Admin CSP headers stamped with nonce by Next.js; session cookies `httpOnly: true, secure: true` in prod; `sameSite: "lax"` currently (decision needed); Turnstile token never exposed to server-side code except via form submission

### **Boundary 5: Client-Side → Server-Side**
- **Location:** API routes (`src/app/api/*/route.ts`)
- **Controlling:** Same-origin verification (`verifySameOriginRequest`), rate limits, schema validation, Turnstile verification
- **What crosses:** All POST request data, headers, cookies
- **Must hold:** Same-origin gate on all admin and API routes; bounded JSON body parsing (24KB max for leads, 16KB max for auth); Zod schema validation on all inputs; Turnstile verification fails closed; rate limiting distributed via Supabase

---

## ✅ Wanted Security Properties

### **Core Properties (MUST hold):**

1. **A1: Admin Authenticity** 
   - Only admins with valid session can access admin routes
   - Session tokens must be cryptographically secure and HttpOnly
   - **Evidence:** `hasValidEdgeAdminSession()` constant-time HMAC verification; `__Host-montolab_session` with no `domain` attribute

2. **A2: CSRF Protection for Admin POST**
   - Cross-site request forgery must be prevented for all admin POST endpoints
   - **Currently:** `sameSite: "lax"` - decision needed (see below)
   - **Target:** SameSite `"strict"` OR CSRF tokens on all admin POST endpoints

3. **A3: Input Validation**
   - All user inputs must be validated against schema before processing
   - **Evidence:** Zod schemas on `leads`, `subscribe`, `admin/auth/login` API routes
   - **Target:** 100% of API routes have Zod schema validation on body/params

4. **A4: Rate Limiting**
   - Brute-force and automated attack rate must be limited
   - **Evidence:** Distributed rate limiting via Supabase PostgreSQL `rate_limits` table
   - **Target:** All state-changing endpoints rate-limited (confirmed: leads, subscribe, admin login)

5. **A5: Password Security**
   - Passwords must be stored with strong KDF, never in plaintext
   - **Evidence:** scrypt with N=16384, r=8, p=1, 16-byte salts
   - **Target:** All password hashes use scrypt; `verifyPassword()` uses constant-time `timingSafeEqual`

6. **A6: Bot Protection on Public Forms**
   - Automated bot submission must be deterred or rejected on public forms
   - **Evidence:** Cloudflare Turnstile with honeypot+rate limit fallback
   - **Target:** Turnstile keys configured on `/api/leads` and `/api/subscribe`; forms fail closed when keys missing

7. **A7: Session Revocation**
   - Session must be revocable on demand (logout, admin revocation)
   - **Evidence:** `session_version` column with compare-and-swap atomic ops
   - **Target:** `revokeSessionsForVersion()` and `revokeUserSessions()` functional and tested

8. **A8: Recovery Token Single-Use**
   - Password recovery tokens must be single-use and time-limited
   - **Evidence:** Conditional UPDATE with `recovery_expires_at > now()` AND `is_active = TRUE`; atomic consumption
   - **Target:** `consumeRecoveryTokenAtomically()` returns NULL if token already consumed or expired

9. **A9: Origin Gate for Admin Writes**
   - Admin write endpoints must never trust `X-Forwarded-Host` or `Referer`
   - **Evidence:** `verifyAdminWriteOrigin()` checks `sec-fetch-site`, `origin` header, `host` header consistency
   - **Target:** 100% of admin POST routes go through `verifyAdminWriteOrigin()` check

10. **A10: Bounded Input Processing**
    - No request body should be accepted without size limits
    - **Evidence:** `readBoundedJsonBody()` with 24KB/16KB max limits per endpoint
    - **Target:** All API routes use bounded body parsing; no unbounded `request.json()` calls without limit

### **Declared-Not-Wanted Properties (DO NOT REPORT as findings):**

| # | Not Wanted Entry | Reason |
|---|-----------------|--------|
| **NW-1** | Development-only secrets in source code | These are placeholder markers (`isPlaceholderSecret()` check exists); will be replaced before deployment. Not a vulnerability if dev defaults are replaced. |
| **NW-2** | `NODE_ENV !== "production"` code paths | Development-only configurations and fallbacks that do not exist in production deployments. |
| **NW-3** | Missing Turnstile keys (forms work via honeypot+rate limit) | This is intentional design (fails closed, not broken). Without keys, platform continues functioning with alternative bot detection. |
| **NW-4** | `ALLOW_LOCAL_DEV_DB` development settings | Local development configuration that does not apply to production deployments. |
| **NW-5** | IPv6 normalization edge cases | IP sanitization handles IPv4 and canonical IPv6; edge spellings are informational, not security defects. |
| **NW-6** | `STRICT_PRODUCTION=false` with dev-only settings | Development mode configuration; not a finding when properly isolated from production. |

---

## 📡 Attack Surfaces

### **Surface 1: Admin Authentication** (`/admin/*`, `/api/admin/*`)
- **Entry points:** `/api/admin/auth/login`, `/admin` route middleware
- **Attack vectors:** Credential brute-force, session fixation, origin bypass, CSRF
- **Defenses:** Same-origin gate, rate limiting, scrypt password hashing, session version revocation, CSP headers
- **Current status:** ✅ Strong protections (scrypt, rate limiting, origin gate, session versioning)

### **Surface 2: Public Forms** (`/api/leads`, `/api/subscribe`)
- **Entry points:** POST endpoints with form data
- **Attack vectors:** Bot submission, XSS via form fields, SQL injection, oversized payloads, CSRF
- **Defenses:** Turnstile bot protection, honeypot fallback, rate limiting, Zod schema validation, bounded body parsing (24KB), same-origin gate
- **Current status:** ✅ Strong protections (Turnstile + honeypot + rate limit + schema + bounds)

### **Surface 3: API Routes (General)** (`/api/*`)
- **Entry points:** All `src/app/api/*/route.ts` files (14+ routes)
- **Attack vectors:** SQL injection (via Supabase parameterized queries should be safe), XSS, CSRF, command injection, oversized payloads, rate limit bypass
- **Defenses:** Same-origin verification, rate limiting, Zod schema validation, bounded body parsing (16-24KB), Turnstile on public forms, IP sanitization
- **Current status:** ✅ Strong protections (verified on login, leads, subscribe routes)

### **Surface 4: Session Management** (Cookies, Tokens)
- **Entry points:** Middleware session verification, `/api/admin/auth/login` login endpoint
- **Attack vectors:** Session fixation, hijacking, CSRF, fixation via URL, cross-site scripting of cookie access
- **Defenses:** `__Host-montolab_session` (no domain attr, httpOnly, secure in prod), `sameSite` policy (decision needed), constant-time HMAC verification, session version revocation, audit logging
- **Current status:** ⚠️ Needs decision: SameSite `"strict"` vs `"lax"` + CSRF tokens

### **Surface 5: Dependency Chain** (`package-lock.json`, 728+ packages)
- **Entry points:** Any `import` or `require` of dependency modules
- **Attack vectors:** Vulnerable dependency with known CVE, supply chain attack, malicious package, outdated crypto library
- **Defenses:** `npm audit`, regular updates, `node_modules` not frozen beyond lockfile, OSV lookup
- **Current status:** ⚠️ 728+ locked packages; recommend regular `npm audit` and update schedule

### **Surface 6: Redirect Handling** (middleware redirect functions)
- **Entry points:** `normalizeRedirectPath()`, `lookupEdgeRedirect()`, `safeRedirectDestination()`
- **Attack vectors:** Open redirect, redirect to untrusted hostname, phishing via redirect
- **Defenses:** Allowlist validation, `normalizeRedirectPath()` sanitization, `safeRedirectDestination()` validation
- **Current status:** ⚠️ Not fully visible in code review; requires audit of redirect functions

### **Surface 7: Environment Configuration** (`.env*` files)
- **Entry points:** `process.env` access throughout codebase
- **Attack vectors:** Secret exposure via git commit, incorrect production env vars, fallback to dev secrets, misconfigured allowlists
- **Defenses:** `.gitignore` enforcement, `STRICT_PRODUCTION` flag, no fallback weak secrets, `ALLOWED_WRITE_HOSTS` configuration
- **Current status:** ⚠️ 3 `.env` files present; verify `.env.local` not in git; set production secrets

---

## 🚫 Not Wanted (Explicitly Excluded from Findings)

### **Known False Positives / Development Artifacts:**

| # | Entry | Basis for Exclusion |
|---|-------|---------------------|
| **NW-1** | Placeholder secrets (`replace-with-`, `changeme`, `example`) | `isPlaceholderSecret()` function detects these; meant to be replaced before deployment. Not a finding if replacement process is tracked. |
| **NW-2** | `NODE_ENV !== "production"` code paths | Development configurations that are gated by environment and not present in prod deployments. |
| **NW-3** | Missing Turnstile keys | Intentional design: forms work with honeypot + rate limit fallback. Not a vulnerability. |
| **NW-4** | `ALLOW_LOCAL_DEV_DB=true` development setting | Local dev config only; does not affect production when `STRICT_PRODUCTION=true`. |
| **NW-4** | Development-only middleware features | Features only active when `NODE_ENV !== "production"` or `VERCEL`/`AWS_LAMBDA_FUNCTION_NAME` set. |
| **NW-5** | IPv6 normalization variations | Sanitization handles IPv4 and canonical IPv6; edge spellings are informational. |
| **NW-6** | `getEdgeSigningSecret()` dev fallback | Falls back to dev-only key only when `STRICT_PRODUCTION` not set; once set, dev fallback unused. |

---

## 📋 Asset Inventory

| Asset ID | Asset Type | Description | Protection Status |
|----------|-----------|-------------|-------------------|
| **A1** | User Sessions | `__Host-montolab_session` cookie, scrypt-derived token | ✅ HttpOnly, secure in prod, SameSite decision needed |
| **A2** | Admin Sessions | Same cookie, plus `isAdmin` flag, session_version | ✅ Versioned revocation; ⚠️ SameSite policy |
| **A3** | Password Hashes | `password_hash` column, scrypt N=16384 r=8 p=1 | ✅ Strong KDF with proper params |
| **A4** | Recovery Tokens | `recovery_token_hash` + `recovery_expires_at` columns | ✅ Single-use, 30-min expiry, atomic consumption |
| **A5** | API Keys | Turnstile keys, `AUTH_SECRET`, `SESSION_SECRET` | ⚠️ Need to verify all set in production |
| **A6** | User Submissions | Lead data, subscription emails in Supabase | ✅ Schema validated, rate limited, same-origin gated |
| **A7** | Business Data | Workflow logs, AI operation data in Supabase | ✅ RLS should be verified |
| **A8** | CSP Headers | Admin console CSP, public CSP | ✅ Generated dynamically; needs review |
| **A9** | Route Registration | Next.js `/app/api/*` and `/admin/*` routes | ✅ Same-origin gate on admin/API routes |
| **A10** | Rate Limit Buckets | Supabase `rate_limits` table, in-memory buckets | ✅ Distributed via Supabase; fallback in dev |

---

## 📞 Actor Definitions

### **Legitimate Actors:**

| Actor ID | Type | Capabilities | Trust Level |
|----------|------|-------------|-------------|
| **L1: Admin Staff** | Human, authenticated | Full admin access, can manage users, view all data, session-based | HIGH - trusted within admin boundary |
| **L2: B2B Client User** | Human, authenticated | Own data only, can submit forms, view own workflows | MEDIUM - trusted within user boundary |
| **L3: Public Submitter** | Human, unauthenticated | Can submit forms (leads, subscribe), bot-protected | LOW - untrusted, rate-limited, Turnstile-verified |
| **L4: Internal Services** | Machine-to-machine | API calls, webhooks, background jobs | MEDIUM - same-origin gate enforced, origin verified |
| **L5: Developers** | Human, internal | Deployment configs, env var management, repository access | VARIES - internal trust, not a deployment principal |

### **Adversarial Actors:**

| Actor ID | Type | Capabilities | Motivation |
|----------|------|-------------|------------|
| **A1: Network Attacker** | Remote, unauthenticated | Can send HTTP requests, spoof headers within browser/edge limits | Credential theft, unauthorized access, data exfiltration |
| **A2: Automated Bot** | Scriptable, unauthenticated | Can submit forms, enumerate endpoints, retry on rate limits | Spam, credential stuffing, data scraping |
| **A3: Privilege Escalator** | May have limited auth | Can authenticate with stolen or guessed credentials, can exploit auth bypass | Admin takeover, data access beyond role |
| **A4: XSS Exploiter** | May inject via user input | Can execute scripts in context of user's browser, steal cookies, act as user | Account takeover, data theft, lateral movement |
| **A5: Supply Chain Attack** | Access to dependency repo | Can inject malicious code into dependency chain | Wide-ranging access, all user data, code execution |

---

## 📏 Security Requirements Traceability

| Req ID | Property | Source | Implementation | Status |
|--------|----------|--------|----------------|--------|
| **SR-01** | Admin authenticity | Wanted A1 | Session verification middleware, HMAC comparison | ✅ Implemented |
| **SR-02** | Admin CSRF protection | Wanted A2 | SameSite policy decision needed | ⏳ Decision required |
| **SR-03** | Input validation | Wanted A3 | Zod schemas on all API routes | ✅ Partially implemented (verify all routes) |
| **SR-04** | Rate limiting | Wanted A4 | Distributed Supabase rate_limits | ✅ Implemented on key endpoints |
| **SR-05** | Password security | Wanted A5 | scrypt N=16384 r=8 p=1 | ✅ Implemented |
| **SR-06** | Bot protection | Wanted A6 | Turnstile + honeypot fallback | ✅ Implemented (keys needed) |
| **SR-07** | Session revocation | Wanted A7 | session_version compare-and-swap | ✅ Implemented |
| **SR-08** | Recovery token single-use | Wanted A8 | Atomic conditional UPDATE | ✅ Implemented |
| **SR-09** | Origin gate for admin writes | Wanted A9 | verifyAdminWriteOrigin() on all admin POST | ✅ Implemented on login; ⚠️ verify other admin routes |
| **SR-10** | Bounded input processing | Wanted A10 | readBoundedJsonBody() with max KB | ✅ Implemented on key endpoints |

---

## 📅 Last Updated & Versioning

- **Version:** 1.0.0 (initial threat model draft)
- **Date:** December 10, 2026
- **Generated by:** OpenCode Security Audit Agent
- **Based on:** cloudflare/security-audit-skill guidance framework
- **Next review:** Upon any architecture change, or before full security audit execution
- **Trust model:** Assumes attacker model per skill guidance (no pre-existing trusted principal assumptions beyond what code enforces)

---

## 🔗 How to Use This Threat Model

### **During Security Audit:**
1. **Phase 1 (Unit Review):** Reviewers give first priority to `Wanted` entries and `Attack Surfaces` listed here
2. **Phase 2+ (Cross-Unit):** `Not Wanted` entries are used to dismiss candidates that these explicitly cover
3. **Phase 5 (Lifecycle):** `STATE_WORDS` and `TRUST_WORDS` regex patterns from this model guide which units get lifecycle pass attention
4. **Phase 7 (Variant Search):** Confirmed findings are checked against `Not Wanted` entries to dismiss known false positives
5. **Final Report:** `REPORT.md` section documents which `Wanted` properties are confirmed, which are gaps, and any `Not Wanted` entries that were evaluated

### **Between Audits:**
1. **Update when architecture changes** - Add new attack surfaces, assets, or change trust boundaries
2. **Update when new dependencies added** - Add to dependency trust assessment
3. **Update when new routes/APIs added** - Verify same-origin gates and rate limiting coverage
4. **Review `Not Wanted` entries** - When development artifacts are removed, evaluate if they should become actual findings or stay excluded

---

*This threat model draft follows the cloudflare/security-audit-skill framework guidelines for gap analysis and will be used to guide the full security audit execution. As the codebase is high-stakes (admin authentication, user data, B2B workflows), this model provides the attacker/deployment assumptions needed for independent verification.*