// End-to-end demo walkthrough in headless Chrome.
//
//   onboarding -> ordinary decision -> dev time skip -> recap
//   -> high-risk decision -> obituary -> new character -> demo preset (jump to age 60)
//
// Run with `npm run test:e2e`. The script starts its own API (mock LLM, a throwaway
// embedded database, high-risk choices forced fatal) and its own Expo web server on
// separate ports, so it never touches a dev server or database you already have running.
//
// Environment:
//   CHROME_PATH   path to a Chrome or Edge executable (auto-detected when unset)
//   E2E_API_PORT  default 3100
//   E2E_WEB_PORT  default 8090
//   E2E_SHOTS=1   save screenshots to e2e/screenshots/
const { spawn, execSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const puppeteer = require("puppeteer-core");

const ROOT = path.join(__dirname, "..");
const API_PORT = Number(process.env.E2E_API_PORT || 3100);
const WEB_PORT = Number(process.env.E2E_WEB_PORT || 8090);
const API_URL = `http://localhost:${API_PORT}`;
const APP_URL = `http://localhost:${WEB_PORT}`;
const SHOTS = process.env.E2E_SHOTS === "1";
const SHOT_DIR = path.join(__dirname, "screenshots");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH to a browser executable.");
  return found;
}

async function isUp(url) {
  try {
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitFor(url, label, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isUp(url)) return;
    await sleep(1000);
  }
  throw new Error(`${label} did not start within ${timeoutMs / 1000}s (${url})`);
}

function start(label, args, cwd, env, logFile) {
  const log = fs.openSync(logFile, "w");
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ["ignore", log, log],
    windowsHide: true,
  });
  child.on("error", (err) => console.error(`${label} failed to start: ${err.message}`));
  return child;
}

function stop(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (process.platform === "win32") execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
    else child.kill("SIGTERM");
  } catch {
    // already gone
  }
}

async function walkthrough(page, step) {
  const T = (id) => `[data-testid="${id}"]`;
  const text = (sel) => page.$eval(sel, (el) => el.textContent);
  const count = (sel) => page.$$eval(sel, (els) => els.length);
  const wait = (sel, timeout = 30000) => page.waitForSelector(sel, { timeout });
  const gone = (sel) => page.waitForSelector(sel, { hidden: true, timeout: 15000 });
  const shot = async (name, fullPage = false) => {
    if (!SHOTS) return;
    await sleep(600); // let fade-in animations settle
    await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage });
  };
  const clickText = (label) =>
    page.evaluate((label) => {
      const el = [...document.querySelectorAll("div[dir=auto], div[role=button], span")].find(
        (n) => n.textContent.trim() === label,
      );
      if (!el) throw new Error("no element with text: " + label);
      el.click();
    }, label);

  /** Clicks a dev time-skip button and waits for the clock to move. */
  const jump = async (realMinutes) => {
    const before = await text(T("clock"));
    await page.click(T(`dev-jump-${realMinutes}`));
    await page.waitForFunction(
      (sel, before) => (document.querySelector(sel)?.textContent ?? "").slice(0, -2) !== before.slice(0, -2),
      { timeout: 30000 },
      T("clock"),
      before,
    );
    await sleep(300);
  };

  const createCharacter = async (name) => {
    await wait(T("name-input"), 120000);
    await page.type(T("name-input"), name);
    await clickText("Family");
    await clickText("Climbing");
    await page.click('[aria-label="Risk 5 of 5"]');
    await page.click(T("create-button"));
    await wait(T("backstory"));
    await page.click(T("confirm-button"));
    await wait(T("scene-card"));
  };

  /** Skips an hour at a time until a crossroads card is on screen. */
  const untilDecision = async (wantHighRisk) => {
    for (let i = 0; i < 30; i++) {
      const cards = await page.$$eval(T("decision-card"), (els) => els.map((e) => e.textContent));
      const index = cards.findIndex((c) => (wantHighRisk ? c.includes("high-risk") : true));
      if (index !== -1) return { index, hours: i };
      await jump(1);
    }
    throw new Error("no matching crossroads appeared within 30 game hours");
  };

  await page.goto(APP_URL, { waitUntil: "networkidle2", timeout: 180000 });

  // 1. Onboarding
  await createCharacter("Maya");
  step("onboarding to live view", true, await text(T("clock")));

  // Living scene: thought bubble and tap reaction
  await wait(T("thought-bubble"), 15000);
  const thought = await text(T("thought-bubble"));
  await page.click(T("avatar-tap"));
  await page.waitForFunction(
    (sel, before) => {
      const t = document.querySelector(sel)?.textContent;
      return t && t !== before;
    },
    { timeout: 5000 },
    T("thought-bubble"),
    thought,
  );
  step("tapping the avatar triggers a reaction line", true, `"${thought}" -> "${await text(T("thought-bubble"))}"`);

  // 2. An ordinary decision: consequences are shown and applied
  const first = await untilDecision(false);
  const moneyBefore = await text(T("money"));
  await (await page.$$(T("decide-button")))[first.index].click();
  await wait(T("crossroads"));
  step(
    "crossroads sheet opens with options and a countdown",
    (await count('[data-testid^="option-"]')) >= 2,
    await text(T("countdown")),
  );
  const t1 = await text(T("countdown"));
  await sleep(2200);
  step("countdown ticks down", t1 !== (await text(T("countdown"))));
  await shot("1-crossroads.png");
  await page.click(T("option-a"));
  await wait(T("consequence"));
  const consequence = await text(T("consequence"));
  step(
    "choice shows narrative and stat changes",
    /[+−]\d+ (Mood|Energy|Money|Health|Social|Hunger)/.test(consequence),
    consequence.slice(0, 110),
  );
  await shot("2-consequence.png");
  await page.click(T("consequence-continue"));
  await gone(T("crossroads"));
  await wait(T("delta-badge"), 5000);
  const badges = await page.$$eval(T("delta-badge"), (els) => els.map((e) => e.textContent).join(" "));
  step("floating stat badges appear after the choice", /[+−]\d/.test(badges), badges);
  await page.waitForFunction(
    (sel, before) => document.querySelector(sel)?.textContent !== before,
    { timeout: 15000 },
    T("money"),
    moneyBefore,
  );
  step("stats update after the choice", true, `${moneyBefore} -> ${await text(T("money"))}`);
  const journalTop = await page.$eval(T("timeline"), (el) => el.textContent.slice(0, 160));
  step("choice is written to the journal", journalTop.includes("Chose:"), journalTop.slice(0, 60));

  // 3. Dev time skip, then the recap
  await page.click(T("dev-jump-168"));
  await wait(T("recap"));
  const highlights = await count(T("recap-highlight"));
  step(
    "recap appears after a week away",
    highlights >= 3 && highlights <= 5,
    `${highlights} highlights: ${await text(T("recap-headline"))}`,
  );
  await shot("3-recap.png");
  await page.click(T("recap-continue"));
  await gone(T("recap"));
  step("recap dismisses back to the live view", (await text(T("clock"))).includes("Day 8"), await text(T("clock")));

  // 4. A high-risk decision
  const risky = await untilDecision(true);
  step("a crossroads flagged as high risk appears", true, `after ${risky.hours} more game hours`);
  await (await page.$$(T("decide-button")))[risky.index].click();
  await wait(T("crossroads"));
  step("high-risk option is clearly tagged", (await text(T("risk-high"))).includes("High risk"), await text(T("risk-high")));
  await shot("4-high-risk.png");
  const riskyOption = await page.evaluateHandle(() =>
    [...document.querySelectorAll('[data-testid^="option-"]')].find((el) => el.textContent.includes("High risk")),
  );
  await riskyOption.click();
  await wait(T("consequence"));
  step("fatal consequence is shown", (await count(T("fatal-note"))) === 1, await text(T("fatal-note")));
  await shot("5-fatal.png");
  await page.click(T("consequence-continue"));

  // 5. Obituary
  await wait(T("obituary"));
  const cause = await text(T("cause-of-death"));
  step("obituary screen shows the cause of death", cause === "A risk that went wrong", cause);
  const obituary = await text(T("obituary-text"));
  step(
    "obituary text and highlights render",
    obituary.includes("Maya") && (await count(T("obituary-highlight"))) >= 1,
    `${await text(T("obituary-age"))}, ${await count(T("obituary-highlight"))} highlights`,
  );
  step(
    "simulation controls are gone after death",
    (await count(T("pause-button"))) === 0 && (await count(T("dev-bar"))) === 0,
  );
  await shot("6-obituary.png", true);

  // 6. A new life
  await page.click(T("new-life-button"));
  await createCharacter("Noor");
  const clock = await text(T("clock"));
  step("a new character starts a fresh life", clock.includes("Age 22") && clock.includes("Day 1"), clock);
  await shot("7-new-life.png");
  await page.reload({ waitUntil: "networkidle2" });
  await wait(T("scene-card"));
  step("reload resumes the new life", (await page.$eval("body", (b) => b.textContent)).includes("Noor"));

  // 7. Demo preset: jump straight to a later stage of a ready-made life
  await page.click(T("demo-open"));
  await wait(T("demo-presets"));
  await shot("8-presets.png");
  await page.click(T("demo-preset-late"));
  await gone(T("demo-presets"));
  await page.waitForFunction((sel) => document.querySelector(sel)?.textContent.includes("Age 60"), { timeout: 30000 }, T("clock"));
  step("demo preset starts a ready-made life at 60", true, await text(T("clock")));
  await jump(1);
  await jump(24);
  await wait(T("timeline"));
  const lateJournal = await page.$eval(T("timeline"), (el) => el.textContent);
  step("the late-life story plays", /Slow breakfast|harbour walk|clinic|Priya|Sam/i.test(lateJournal), lateJournal.slice(0, 70));
  await shot("9-late-life.png", true);
}

(async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "sim-e2e-"));
  if (SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });
  let api;
  let web;
  let browser;
  let failed = false;
  const steps = [];
  const problems = [];
  const warnings = [];

  try {
    if (await isUp(`${API_URL}/health`)) throw new Error(`Port ${API_PORT} is already in use. Set E2E_API_PORT.`);
    if (await isUp(APP_URL)) throw new Error(`Port ${WEB_PORT} is already in use. Set E2E_WEB_PORT.`);

    console.log(`Starting API on ${API_PORT} and Expo web on ${WEB_PORT}...`);
    api = start(
      "API",
      [path.join(ROOT, "node_modules/tsx/dist/cli.mjs"), "src/index.ts"],
      path.join(ROOT, "server"),
      { PORT: String(API_PORT), PGLITE_DIR: path.join(dataDir, "pg"), LLM_PROVIDER: "mock", MOCK_HIGH_RISK: "fatal", DEMO_MODE: "true" },
      path.join(dataDir, "api.log"),
    );
    web = start(
      "Expo",
      [path.join(ROOT, "node_modules/expo/bin/cli"), "start", "--web", "--port", String(WEB_PORT)],
      path.join(ROOT, "app"),
      { EXPO_PUBLIC_API_URL: API_URL, BROWSER: "none" },
      path.join(dataDir, "expo.log"),
    );
    await waitFor(`${API_URL}/health`, "API", 60000);
    await waitFor(APP_URL, "Expo web", 180000);

    browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
    const page = await browser.newPage();
    await page.setViewport({ width: 420, height: 900 });
    page.on("console", (msg) => {
      if (msg.type() === "error") problems.push(`console.error: ${msg.text()}`);
      if (msg.type() === "warn" || msg.type() === "warning") warnings.push(msg.text());
    });
    page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
    page.on("requestfailed", (req) => problems.push(`requestfailed: ${req.url()} ${req.failure()?.errorText}`));
    page.on("response", (res) => {
      if (res.status() >= 400) problems.push(`http ${res.status()}: ${res.url()}`);
    });

    const step = (name, ok, detail = "") => {
      steps.push({ name, ok });
      console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
    };
    try {
      await walkthrough(page, step);
    } catch (err) {
      step("walkthrough completed", false, err.message);
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      await page.screenshot({ path: path.join(SHOT_DIR, "failure.png"), fullPage: true }).catch(() => {});
    }
  } catch (err) {
    failed = true;
    console.error(`E2E setup failed: ${err.message}`);
    console.error(`Logs: ${dataDir}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    stop(web);
    stop(api);
  }

  const passed = steps.filter((s) => s.ok).length;
  console.log(`\nSteps: ${passed}/${steps.length} passed`);
  console.log(`Console errors / failed requests: ${problems.length}`);
  for (const p of problems) console.log("  " + p);
  console.log(`Console warnings: ${warnings.length}`);
  for (const w of [...new Set(warnings)]) console.log("  " + w.slice(0, 300));

  const ok = !failed && steps.length > 0 && passed === steps.length && problems.length === 0;
  if (ok) fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(ok ? 0 : 1);
})();
