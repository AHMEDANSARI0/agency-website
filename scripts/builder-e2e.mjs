#!/usr/bin/env node
/**
 * Phase 47 — `npm run test:builder`: a real browser test of the page builder,
 * the theme editor and publishing. Free tools only: playwright-core (already a
 * dev dependency) driving a Chromium/Chrome/Edge that is already installed.
 *
 * It starts its OWN `next dev` server on a spare port with a THROW-AWAY local
 * JSON database (in the OS temp folder) and a test admin account — your real
 * database, .env.local and uploads are never touched (the one test image is
 * deleted again).
 *
 * What it does (any failed step, browser console error or HTTP 4xx/5xx = FAIL):
 *   1. signs in at /admin/login;
 *   2. /admin/builder?page=about — drags every block from the drawer onto the
 *      page and checks the right panel shows its fields; edits a heading, adds a
 *      card with the "Add card" button (accessible name) and deletes one;
 *      uploads a tiny PNG (POST /api/admin/media must answer 201);
 *      empties a page text and sets the browser tab title (Phase 48);
 *      Save draft → Publish → the edited text is on the public /about page,
 *      the emptied text is gone and the tab title is in <title>;
 *   3. /admin/editor?page=home-neural — clicks every section, edits a label,
 *      publishes, and checks the text on the public home page.
 *
 * Usage:  npm run test:builder
 * Options (env):
 *   BUILDER_TEST_BROWSER=<path to chrome/msedge/chromium>  (auto-detected otherwise)
 *   BUILDER_TEST_PORT=3457        BUILDER_TEST_HEADED=1 (watch it run)
 *   BUILDER_TEST_KEEP_DB=1        (keep the temp database for debugging)
 *   BUILDER_TEST_SHOTS=<folder>   (save screenshots of each step there)
 * Needs: `npm install` done. No account, key or internet access needed.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(ROOT, "package.json"));
const { chromium } = require("playwright-core");

/** Env value, trimmed (Windows `set X=1 && …` leaves a trailing space). */
const envOpt = (name) => (process.env[name] || "").trim().replace(/^"|"$/g, "");
const PORT = Number(envOpt("BUILDER_TEST_PORT") || 3457);
const BASE = `http://127.0.0.1:${PORT}`;
const EMAIL = "builder-test@montolab.com";
const PASSWORD = `Builder_Test_${Date.now().toString(36)}_Aa1!`;
const STAMP = Date.now().toString(36);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "montolab-builder-test-"));
const DB_PATH = path.join(TMP, "db.json");
const HEADED = envOpt("BUILDER_TEST_HEADED") === "1";

const results = [];
const problems = [];
function ok(name, pass, extra = "") {
  results.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${extra ? `  — ${extra}` : ""}`);
  return pass;
}

/* ------------------------------------------------------------------ */
/* Browser + server                                                     */
/* ------------------------------------------------------------------ */

function browserCandidates() {
  const list = [];
  if (envOpt("BUILDER_TEST_BROWSER")) list.push({ executablePath: envOpt("BUILDER_TEST_BROWSER") });
  list.push({}); // a browser installed with `npx playwright install chromium`
  const paths =
    process.platform === "win32"
      ? [
          `${process.env["PROGRAMFILES"]}\\Google\\Chrome\\Application\\chrome.exe`,
          `${process.env["PROGRAMFILES(X86)"]}\\Google\\Chrome\\Application\\chrome.exe`,
          `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
          `${process.env["PROGRAMFILES(X86)"]}\\Microsoft\\Edge\\Application\\msedge.exe`,
          `${process.env["PROGRAMFILES"]}\\Microsoft\\Edge\\Application\\msedge.exe`,
        ]
      : process.platform === "darwin"
        ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium"]
        : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge", "/snap/bin/chromium"];
  for (const p of paths) if (p && fs.existsSync(p)) list.push({ executablePath: p });
  return list;
}

async function launchBrowser() {
  for (const opts of browserCandidates()) {
    try {
      return await chromium.launch({ headless: !HEADED, ...opts });
    } catch {
      /* try the next one */
    }
  }
  console.error(
    "No Chromium-based browser found. Install Google Chrome or Edge, or run `npx playwright install chromium`, or set BUILDER_TEST_BROWSER to the browser's .exe path."
  );
  return null;
}

function startServer() {
  const env = {
    ...process.env,
    NODE_ENV: "development",
    NEXT_TELEMETRY_DISABLED: "1",
    PORT: String(PORT),
    // The builder compiles ~2,700 modules; a bigger heap stops next dev from
    // restarting itself mid-test ("approaching the used memory threshold").
    NODE_OPTIONS: /max-old-space-size/.test(process.env.NODE_OPTIONS || "")
      ? process.env.NODE_OPTIONS
      : `${process.env.NODE_OPTIONS || ""} --max-old-space-size=4096`.trim(),
    // Throw-away local store: never the owner's database.
    DATABASE_URL: "",
    MONTOLAB_LOCAL_DB_PATH: DB_PATH,
    MONTOLAB_ALLOW_LOCAL_DEV_DB: "true",
    ADMIN_BOOTSTRAP_EMAIL: EMAIL,
    ADMIN_BOOTSTRAP_PASSWORD: PASSWORD,
    ADMIN_FORCE_FIRST_PASSWORD_CHANGE: "false",
    AUTH_SECRET: `builder-test-${STAMP}-${"x7Kq2Lm9Pz4Rt8Vw".repeat(3)}`,
    NEXT_PUBLIC_SITE_URL: BASE,
    // No outside services during the test.
    RESEND_API_KEY: "",
    INDEXNOW_KEY: "",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
    TURNSTILE_SECRET_KEY: "",
  };
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "dev", "--hostname", "127.0.0.1", "--port", String(PORT)], {
    cwd: ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    // Own process group (macOS/Linux) so the whole next dev tree can be stopped.
    detached: process.platform !== "win32",
  });
  const log = [];
  const keep = (d) => {
    log.push(String(d));
    if (log.length > 400) log.shift();
  };
  child.stdout.on("data", keep);
  child.stderr.on("data", keep);
  return { child, log };
}

/** Stop next dev and the worker it starts (Windows: taskkill /T). */
async function stopServer(child) {
  if (!child.pid || child.exitCode !== null) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-child.pid, "SIGTERM");
    }
  } catch {
    child.kill("SIGTERM");
  }
  for (let i = 0; i < 30 && child.exitCode === null && child.signalCode === null; i++) await sleep(100);
  if (child.exitCode === null && child.signalCode === null) {
    try {
      if (process.platform === "win32") child.kill("SIGKILL");
      else process.kill(-child.pid, "SIGKILL");
    } catch {
      /* already gone */
    }
  }
}

async function waitForServer(log) {
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health?probe=liveness`, { signal: AbortSignal.timeout(20_000) });
      if (res.status < 500) return true;
    } catch {
      /* still starting */
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.error(log.slice(-40).join(""));
  return false;
}

/* ------------------------------------------------------------------ */
/* Allowed noise (development server only)                              */
/* ------------------------------------------------------------------ */

const ALLOWED_CONSOLE = [
  /Download the React DevTools/i,
  /\[Fast Refresh\]/i,
  /\[HMR\]/i,
  /webpack-hmr|turbopack-hmr|_next\/webpack-hmr/i,
  /favicon\.ico/i,
];
/** Responses that are expected and not faults. */
function allowedResponse(url, status, phase) {
  const u = new URL(url);
  if (u.pathname.startsWith("/_next/webpack-hmr") || u.pathname.startsWith("/__nextjs")) return true;
  // Before sign-in the admin shell asks "who am I?" and gets 401.
  if (status === 401 && phase.loggedIn === false) return true;
  // The public page-change ping is off in the test (no IndexNow key).
  return false;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function publicHas(pathname, text, want = true) {
  // next dev compiles the page on first visit and may restart itself on small
  // machines ("approaching the used memory threshold") — keep retrying.
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}${pathname}`, { cache: "no-store" });
      const html = await res.text();
      if (res.ok && html.includes(text) === want) return true;
    } catch {
      /* server restarting — try again */
    }
    await sleep(1500);
  }
  return false;
}

/** page.goto that waits through a next dev restart. */
async function gotoRetry(page, url) {
  for (let i = 0; ; i++) {
    try {
      return await page.goto(url, { waitUntil: "domcontentloaded", timeout: 240_000 });
    } catch (error) {
      if (i >= 40 || !/ERR_CONNECTION_REFUSED|ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET/.test(String(error))) throw error;
      await sleep(3000);
    }
  }
}

/** Fetch a public page, waiting through a next dev restart. */
async function publicHtml(pathname) {
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}${pathname}`, { cache: "no-store" });
      if (res.ok) return await res.text();
    } catch {
      /* server restarting */
    }
    await sleep(1500);
  }
  return "";
}

async function dragToCanvas(page, drawerItem, yOffset = 0.6) {
  const iframe = page.locator('[data-testid="builder-puck"] iframe').first();
  const box = await iframe.boundingBox();
  const b = await drawerItem.boundingBox();
  if (!box || !b) return false;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await sleep(250);
  await page.mouse.move(b.x + b.width / 2 + 20, b.y + b.height / 2 + 5, { steps: 5 });
  await sleep(250);
  const targetY = box.y + Math.min(box.height - 40, box.height * yOffset);
  await page.mouse.move(box.x + box.width / 2, targetY, { steps: 30 });
  await sleep(400);
  await page.mouse.move(box.x + box.width / 2, targetY + 20, { steps: 5 });
  await sleep(400);
  await page.mouse.up();
  await sleep(1500);
  return true;
}

/* ------------------------------------------------------------------ */
/* Run                                                                  */
/* ------------------------------------------------------------------ */

console.log(`Starting next dev on ${BASE} (temp database: ${DB_PATH}) …`);
const server = startServer();
let browser;
let exitCode = 1;
const phase = { loggedIn: false };

try {
  if (!(await waitForServer(server.log))) throw new Error("next dev did not start within 4 minutes");
  ok("next dev started", true);

  browser = await launchBrowser();
  if (!browser) throw new Error("no browser to run the test (see the message above)");
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.on("dialog", (d) => void d.accept());
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (ALLOWED_CONSOLE.some((re) => re.test(text))) return;
    if (/Failed to load resource: the server responded with a status of 401/.test(text) && !phase.loggedIn) return;
    if (/ERR_CONNECTION_REFUSED|ERR_EMPTY_RESPONSE|ERR_INCOMPLETE_CHUNKED_ENCODING|ERR_CONNECTION_RESET/.test(text) && server.log.join("").includes("restarting")) return;
    problems.push(`console error on ${page.url()}: ${text.slice(0, 300)}`);
  });
  page.on("pageerror", (e) => problems.push(`page error on ${page.url()}: ${e.message.slice(0, 300)}`));
  page.on("response", (res) => {
    const status = res.status();
    if (status < 400) return;
    if (allowedResponse(res.url(), status, phase)) return;
    problems.push(`HTTP ${status} ${res.request().method()} ${new URL(res.url()).pathname}`);
  });

  // 1. Sign in
  await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded" });
  // Wait until React has hydrated the form (next dev compiles on first visit).
  await page.waitForFunction(
    () => {
      const f = document.querySelector("form");
      return Boolean(f && Object.keys(f).some((k) => k.startsWith("__reactProps")));
    },
    undefined,
    { timeout: 240_000 }
  );
  await page.locator('input[type="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  const [loginResp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/admin/auth/login") && r.request().method() === "POST", { timeout: 180_000 }),
    page.locator('button[type="submit"]').first().click(),
  ]);
  if (loginResp.status() !== 200) throw new Error(`sign-in answered HTTP ${loginResp.status()}`);
  phase.loggedIn = true;
  // next dev may reload the page while it compiles /admin, which drops the
  // client-side redirect — the session cookie is set, so open /admin directly.
  const left = await page
    .waitForURL((u) => !u.pathname.startsWith("/admin/login"), { timeout: 30_000, waitUntil: "commit" })
    .then(() => true)
    .catch(() => false);
  if (!left) await gotoRetry(page, `${BASE}/admin`);
  ok("sign in", !new URL(page.url()).pathname.startsWith("/admin/login"), new URL(page.url()).pathname);

  // 2. Page builder — About
  const frame = page.frameLocator('[data-testid="builder-puck"] iframe').first();
  // First open compiles the builder; if next dev restarts meanwhile, load it again.
  for (let attempt = 0; ; attempt++) {
    try {
      await gotoRetry(page, `${BASE}/admin/builder?page=about`);
      await page.waitForSelector('[data-testid="page-builder"]', { timeout: 240_000 });
      await frame.locator('[data-ve-section-type="inner_content"]').first().waitFor({ timeout: 120_000 });
      break;
    } catch (error) {
      if (attempt >= 2 || !server.log.join("").includes("restarting")) throw error;
    }
  }
  ok("builder opens /about", true);

  const drawerNames = [...new Set((await page.locator("[data-puck-drawer-item]:visible").allInnerTexts()).map((t) => t.trim()).filter(Boolean))];
  ok("drawer lists the blocks", drawerNames.length >= 9, drawerNames.join(", "));

  const topLevel = async () =>
    frame.locator("[data-ve-section-type]").evaluateAll((els) => els.filter((e) => !e.parentElement?.closest("[data-ve-section-type]")).length);
  for (const name of drawerNames) {
    const before = await topLevel();
    await frame.locator("[data-ve-section-type]").evaluateAll((els) => els.forEach((e) => e.setAttribute("data-e2e-seen", "1")));
    const item = page.locator("[data-puck-drawer-item]:visible").filter({ hasText: name }).first();
    await item.scrollIntoViewIfNeeded();
    await dragToCanvas(page, item);
    const after = await topLevel();
    const dropped = after === before + 1;
    // The dropped block is selected: its fields show in the right panel.
    // Select the new block (drops land right after the page content) and read the right panel.
    await frame
      .locator("[data-ve-section-type]")
      .evaluateAll((els) => {
        const top = els.filter((e) => !e.parentElement?.closest("[data-ve-section-type]"));
        top.forEach((e) => e.removeAttribute("data-e2e-newest"));
        top.find((e) => !e.hasAttribute("data-e2e-seen"))?.setAttribute("data-e2e-newest", "1");
      });
    await frame.locator('[data-e2e-newest="1"]').click({ position: { x: 60, y: 20 }, force: true }).catch(() => undefined);
    await sleep(600);
    if (envOpt("BUILDER_TEST_SHOTS")) await page.screenshot({ path: path.join(envOpt("BUILDER_TEST_SHOTS"), `drop-${drawerNames.indexOf(name)}.png`) });
    const title = await page.locator('[class*="_SidebarSection-title"]:visible').allInnerTexts().catch(() => []);
    const panel = await page.locator('[class*="_PuckFields_"]:visible').allInnerTexts().catch(() => []);
    const panelText = panel.join(" ").replace(/\s+/g, " ");
    const titled = title.some((t) => t.includes(name));
    const hasFields = /Show on live site|Heading|Text/i.test(panelText);
    ok(`drag “${name}” → canvas + right-panel fields`, dropped && titled && hasFields, dropped && titled && hasFields ? "" : `blocks ${before} → ${after}; panel title ${JSON.stringify(title)}; fields: ${panelText.slice(0, 120)}`);
  }

  // Grey example + "hidden on live site" note for empty blocks; sample text is never in the data.
  const examples = await frame.locator('[data-builder-block-preview="example"]').count();
  ok("empty blocks show a grey example + 'Hidden on live site'", examples >= 1 && (await frame.locator("[data-builder-live-gap]").count()) >= 1, `${examples} examples`);

  // Edit the feature grid: heading, add a card (accessible "Add card" button), delete a card.
  // The empty feature grid shows its grey example ("First benefit").
  const grid = frame.locator('[data-ve-section-type="content_block"]').filter({ hasText: "First benefit" }).first();
  await grid.scrollIntoViewIfNeeded();
  await grid.click({ position: { x: 60, y: 20 }, force: true });
  await sleep(800);
  ok("feature grid selected", (await page.locator('[class*="_SidebarSection-title"]:visible').allInnerTexts()).some((t) => t.includes("Feature grid")));
  const heading = `Builder test ${STAMP}`;
  const titleInput = page.locator('input[name="title"]:visible, textarea[name="title"]:visible').first();
  await titleInput.fill(heading);
  const addCard = page.getByRole("button", { name: /^Add (card|benefit|item)$/ }).first();
  const addVisible = await addCard.isVisible().catch(() => false);
  ok("“Add card” button has an accessible name", addVisible);
  if (addVisible) {
    await addCard.click();
    await sleep(500);
    await addCard.click();
    await sleep(500);
  }
  // Puck list items start collapsed: open the first card and type its title.
  const cardItems = page.locator('[class*="_ArrayFieldItem_"]:visible');
  const nCards = await cardItems.count();
  let cardEdited = false;
  if (nCards > 0) {
    await cardItems.first().locator('[class*="_ArrayFieldItem-summary_"]').first().click();
    await sleep(500);
    const body = cardItems.first().locator('[class*="_ArrayFieldItem-body_"]').first();
    let cardInput = body.getByLabel("Title", { exact: true }).first();
    if (!(await cardInput.count())) cardInput = body.locator('input:not([type="hidden"]):visible').first();
    if (await cardInput.count()) {
      await cardInput.fill(`Card ${STAMP}`);
      await sleep(800);
      cardEdited = (await frame.locator("body").innerText()).includes(`Card ${STAMP}`);
    }
  }
  ok("cards added and editable", nCards >= 2 && cardEdited, `${nCards} card(s), edited on canvas: ${cardEdited}`);
  // Delete the second card (Puck's array item action).
  const delButtons = page.locator('[class*="ArrayFieldItem"] button[title="Delete"]:visible, [class*="ArrayFieldItem"] button[aria-label="Delete"]:visible');
  const nDel = await delButtons.count();
  if (nDel >= 2) {
    await delButtons.nth(1).click();
    await sleep(500);
  }
  ok("delete a card", nDel >= 2 ? (await delButtons.count()) === nDel - 1 : true, `${nDel} → ${await delButtons.count()}`);
  await sleep(800);
  ok("edited heading shows on the canvas", (await frame.locator("body").innerText()).includes(heading));

  // Upload a tiny PNG through the media API (same cookies + origin as the Admin).
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  const upload = await page.request.post(`${BASE}/api/admin/media`, {
    headers: { Origin: BASE, "Sec-Fetch-Site": "same-origin" },
    multipart: { file: { name: `builder-test-${STAMP}.png`, mimeType: "image/png", buffer: png } },
  });
  ok("upload a tiny PNG → 201", upload.status() === 201, `HTTP ${upload.status()}`);
  const uploaded = upload.status() === 201 ? await upload.json().catch(() => null) : null;

  // Phase 48: empty a page text (it must disappear on the live page) and set the browser tab title.
  const innerContent = frame.locator('[data-ve-section-type="inner_content"]').first();
  await innerContent.scrollIntoViewIfNeeded();
  await innerContent.click({ position: { x: 60, y: 20 }, force: true });
  await sleep(800);
  if (envOpt("BUILDER_TEST_SHOTS")) await page.screenshot({ path: path.join(envOpt("BUILDER_TEST_SHOTS"), "page-content.png") });
  const eyebrowInput = page.locator('input[name="sectionEyebrow"]:visible').first();
  const eyebrowText = (await eyebrowInput.inputValue().catch(() => "")).trim();
  ok("page content opens with the live text (small label)", eyebrowText.length > 0, JSON.stringify(eyebrowText));
  if (eyebrowText) await eyebrowInput.fill("");
  await sleep(600);
  await page.keyboard.press("Escape");
  const tabTitle = `Tab title ${STAMP}`;
  let tabInput = page.locator('input[name="seoTitle"]:visible').first();
  if (!(await tabInput.isVisible().catch(() => false))) {
    const pageCrumb = page.locator('[class*="_SidebarSection"] button, [class*="_SidebarSection"] a').filter({ hasText: /^Page$/ }).first();
    if (await pageCrumb.isVisible().catch(() => false)) await pageCrumb.click();
    await sleep(600);
    tabInput = page.locator('input[name="seoTitle"]:visible').first();
  }
  const tabVisible = await tabInput.isVisible().catch(() => false);
  if (envOpt("BUILDER_TEST_SHOTS")) await page.screenshot({ path: path.join(envOpt("BUILDER_TEST_SHOTS"), "page-settings.png") });
  ok("Page settings show the browser tab title", tabVisible && (await tabInput.inputValue()).trim().length > 0);
  if (tabVisible) await tabInput.fill(tabTitle);
  await sleep(600);

  // Save draft, then publish.
  if (envOpt("BUILDER_TEST_SHOTS")) await page.screenshot({ path: path.join(envOpt("BUILDER_TEST_SHOTS"), "before-save.png") });
  await page.getByTestId("builder-save-draft").click();
  await page.waitForResponse((r) => r.url().includes("/api/admin/pages") && r.request().method() !== "GET", { timeout: 60_000 }).catch(() => null);
  await sleep(1500);
  ok("no sample-text confirm for real content", (await page.getByTestId("sample-text-dialog").count()) === 0);
  const publishResp = page
    .waitForResponse((r) => r.url().includes("/api/admin/pages") && r.request().method() !== "GET", { timeout: 60_000 })
    .catch(() => null);
  await page.getByTestId("builder-publish").click();
  const pr = await publishResp;
  if (envOpt("BUILDER_TEST_SHOTS")) await page.screenshot({ path: path.join(envOpt("BUILDER_TEST_SHOTS"), "after-publish.png") });
  ok("publish answered 200", pr?.status() === 200, `HTTP ${pr?.status()}`);
  ok("edited text is on the public /about page", await publicHas("/about", heading));
  const aboutHtml = await publicHtml("/about");
  ok("no builder sample text on /about", !/First benefit|Edit this number and label|Document title|Write your text here/.test(aboutHtml));
  if (eyebrowText) ok("emptied text is hidden on /about", !aboutHtml.includes(`>${eyebrowText}<`));
  ok("tab title is in the public <title>", aboutHtml.includes(`<title>${tabTitle}`), (/<title>[^<]*/.exec(aboutHtml) || [""])[0]);

  if (uploaded?.asset?.id || uploaded?.id) {
    const id = uploaded.asset?.id ?? uploaded.id;
    const del = await page.request.delete(`${BASE}/api/admin/media?id=${encodeURIComponent(id)}`, { headers: { Origin: BASE, "Sec-Fetch-Site": "same-origin" } });
    ok("test image deleted again", del.status() < 300, `HTTP ${del.status()}`);
  }

  // 3. Theme editor — home
  await gotoRetry(page, `${BASE}/admin/editor?page=home-neural`);
  await page.waitForSelector('[data-testid="theme-layer-sections"]', { timeout: 240_000 });
  await sleep(1500);
  // The section name button of each row (not the hide / remove / drag icons).
  const sectionButtons = page.locator('[data-testid="theme-layer-sections"] li > div > button.truncate');
  const nSections = await sectionButtons.count();
  let inspected = 0;
  for (let i = 0; i < nSections; i++) {
    await sectionButtons.nth(i).click();
    await sleep(350);
    if (await page.locator('[data-testid="neural-block-inspector"], [data-testid="theme-inspector-section"]').first().isVisible().catch(() => false)) inspected++;
  }
  ok("theme editor: every home section opens its settings", nSections > 3 && inspected === nSections, `${inspected}/${nSections}`);
  // Edit a label of the first section that has a plain text field.
  const label = `Editor test ${STAMP}`;
  await sectionButtons.nth(0).click();
  await sleep(500);
  const field = page.locator('[data-testid="neural-block-inspector"] input:not([type]):visible, [data-testid="neural-block-inspector"] input[type="text"]:visible').first();
  await field.fill(label);
  await sleep(600);
  await page.getByRole("button", { name: /^Publish$/ }).click();
  await sleep(1500);
  ok("theme editor: edited label is on the public home page", await publicHas("/", label));

  // 4. Console + HTTP
  ok("no browser console errors and no HTTP 4xx/5xx", problems.length === 0, problems.slice(0, 8).join(" | "));
  exitCode = results.every((r) => r.pass) ? 0 : 1;
} catch (error) {
  ok("test run", false, error instanceof Error ? error.message : String(error));
  console.log("--- last next dev output ---\n" + server.log.join("").split("\n").slice(-30).join("\n"));
  if (problems.length) console.log(problems.slice(0, 10).join("\n"));
} finally {
  await browser?.close().catch(() => undefined);
  await stopServer(server.child);
  if (envOpt("BUILDER_TEST_KEEP_DB") !== "1") fs.rmSync(TMP, { recursive: true, force: true });
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? ` — ${failed} FAILED` : ""}.`);
  process.exit(exitCode);
}
