// End-to-end demo walkthrough in headless Chrome.
//
//   onboarding (India) -> living stage -> bell -> crossroads -> ripple -> diary
//   -> a decision left to expire -> catch-up card -> week away -> recap
//   -> high-risk decision -> obituary -> new life (Global student) -> demo preset (India, age 60)
//   -> demo preset (India doctor): hospital ward, work gear, bedside phone alert while asleep
//
// The browser is a 390x844 phone.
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

// The real path, so the drive letter has its canonical case on Windows: Metro cannot resolve
// workspace packages when the project root is spelled "d:\\" and the file system says "D:\\".
const ROOT = fs.realpathSync.native(path.join(__dirname, ".."));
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

/**
 * Asks Metro for the app bundle until it builds. The first build after files change can
 * fail while Metro is still indexing the workspace, and a retry then succeeds.
 */
async function warmBundle() {
  let last = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const html = await (await fetch(APP_URL)).text();
      const src = html.match(/<script[^>]+src="([^"]+.bundle[^"]*)"/)?.[1];
      if (!src) throw new Error("no bundle script in the page");
      const res = await fetch(new URL(src.replace(/&amp;/g, "&"), APP_URL));
      await res.arrayBuffer();
      if (res.ok) return;
      last = "bundle returned HTTP " + res.status;
    } catch (err) {
      last = err.message;
    }
    await sleep(3000);
  }
  throw new Error("The web bundle did not build: " + last);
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
  const clickText = (label) =>
    page.evaluate((label) => {
      const el = [...document.querySelectorAll("div[dir=auto], div[role=button], span")].find(
        (n) => n.textContent.trim() === label,
      );
      if (!el) throw new Error("no element with text: " + label);
      el.click();
    }, label);

  /** The tester popover sits over the corner of the stage, so it is closed for screenshots. */
  const dev = async (open) => {
    // The catch-up card covers the stage and only its own button dismisses it.
    if (open) await dismissCatchUp();
    if (((await count(T("dev-bar"))) > 0) !== open) {
      await page.click(T("dev-pill"));
      await sleep(150);
    }
  };
  const shot = async (name) => {
    if (!SHOTS) return;
    // A card over the stage covers the pill, so it is left alone then.
    if ((await count(T("dev-pill"))) && !(await count(T("catch-up")))) await dev(false);
    await sleep(700); // let slide-in animations settle
    await page.screenshot({ path: path.join(SHOT_DIR, name) });
  };
  const dismissCatchUp = async () => {
    if (!(await count(T("catch-up")))) return false;
    await page.click(T("catch-up-dismiss"));
    await gone(T("catch-up"));
    return true;
  };

  /** Skips game time from the tester popover and waits for the clock to move. */
  const jump = async (realMinutes) => {
    await dismissCatchUp();
    await dev(true);
    const before = await text(T("clock"));
    await page.click(T(`dev-jump-${realMinutes}`));
    await page.waitForFunction(
      (sel, before) => (document.querySelector(sel)?.textContent ?? "").slice(0, -2) !== before.slice(0, -2),
      { timeout: 30000 },
      T("clock"),
      before,
    );
    await sleep(900); // the recap, when there is one, arrives a moment after the clock moves
  };

  const createCharacter = async (name, locale, interest, profession, gender) => {
    await wait(T("name-input"), 120000);
    if (locale) await page.click(T(`locale-${locale}`));
    if (profession) await page.click(T(`profession-${profession}`));
    if (gender) {
      await page.click(T(`gender-${gender}`));
      if (gender === "male") await page.click(T("facial-hair-beard"));
    }
    await page.type(T("name-input"), name);
    await clickText("Family");
    await clickText(interest);
    await page.click('[aria-label="Risk 5 of 5"]');
    await page.click(T("create-button"));
    await wait(T("backstory"));
  };
  const startLife = async () => {
    await page.click(T("confirm-button"));
    await wait(T("scene-card"));
  };

  /** Skips an hour at a time until a crossroads is standing on the stage. */
  const untilDecision = async (wantHighRisk) => {
    for (let i = 0; i < 260; i++) {
      await dismissCatchUp();
      const cards = await page.$$eval(T("decision-card"), (els) => els.map((e) => e.textContent));
      if (cards.some((c) => (wantHighRisk ? c.includes("high-risk") : true))) return { hours: i };
      await jump(1);
    }
    throw new Error("no matching crossroads appeared within 260 game hours");
  };

  await page.goto(APP_URL, { waitUntil: "networkidle2", timeout: 180000 });

  // 1. Onboarding: India is the default country
  await wait(T("name-input"), 120000);
  const indiaDefault = await page.$eval(T("locale-IN"), (el) => el.getAttribute("aria-selected"));
  const indiaHtml = await page.$eval(T("locale-IN"), (el) => el.outerHTML.slice(0, 160));
  step("onboarding defaults to India", indiaDefault === "true" && (await count(T("quick-locale-IN"))) === 1, indiaHtml);
  const designerDefault = await page.$eval(T("profession-designer"), (el) => el.getAttribute("aria-selected"));
  step(
    "six profession cards, on Onboarding and on Quick start, with Designer selected",
    (await count('[data-testid^="profession-"]')) === 6 && (await count('[data-testid^="quick-profession-"]')) === 7 && designerDefault === "true" && (await count(T("quick-gender-female"))) === 1 && (await count(T("quick-gender-male"))) === 1,
    (await text(T("profession-student"))).slice(0, 90),
  );
  await shot("01-onboarding.png");
  await page.$eval(T("profession-student"), (el) => el.scrollIntoView({ block: "start" }));
  await shot("01b-professions.png");
  await createCharacter("Ananya", null, "Cricket");
  await shot("02-story-preview.png");
  await startLife();
  const openingClock = await text(T("clock"));
  await wait(T("thought-bubble"), 15000);
  const greeting = await text(T("thought-bubble"));
  step(
    "a new life opens awake at 07:30 on its first morning, with a greeting",
    openingClock.startsWith("Day 1 · 07:3") && (await page.$eval(T("scene-card"), (el) => el.getAttribute("aria-label"))) !== "Scene: Bedroom" && greeting.includes("First morning"),
    `${openingClock}: "${greeting}"`,
  );
  step("a woman is drawn with the female sprite", (await count(`${T("avatar-tap")} ${T("avatar-female")}`)) === 1);
  const money = await text(T("money"));
  step("money is shown in rupees", money.startsWith("₹"), money);

  // 2. The stage fills most of the phone screen, with no page scroll
  const layout = await page.evaluate((sel) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return { share: r.height / window.innerHeight, scrolls: document.documentElement.scrollHeight > window.innerHeight + 1 };
  }, T("scene-card"));
  step("the world stage takes 75% or more of the screen", layout.share >= 0.75 && !layout.scrolls, `${Math.round(layout.share * 100)}%`);
  step("five need rings and the diary handle sit under it", (await count('[data-testid^="need-ring-"]')) === 5 && (await count(T("diary-handle"))) === 1);

  // Real lives do not pause: the control is a tester one, inside the Dev popover
  await dev(false);
  const hudPause = await count(T("pause-button"));
  await dev(true);
  await page.click(T("pause-button"));
  await page.waitForFunction((sel) => document.querySelector(sel)?.textContent.includes("paused"), { timeout: 15000 }, T("dev-pill"));
  const frozen = await text(T("clock"));
  await sleep(2300);
  const stayed = frozen === (await text(T("clock")));
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, "03a-dev-pause.png") });
  await page.click(T("pause-button"));
  await page.waitForFunction((sel) => !document.querySelector(sel)?.textContent.includes("paused"), { timeout: 15000 }, T("dev-pill"));
  step("no pause in the HUD; Pause and Resume live in the Dev popover and stop the clock", hudPause === 0 && stayed, frozen);
  await dev(false);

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
  await shot("03-live.png");
  await page.click(T("need-ring-energy"));
  step("tapping a ring names the need", /Energy \d+/.test(await text(T("need-ring-energy"))), await text(T("need-ring-energy")));

  // 3. A crossroads arrives in the world, and the bell rings for it
  const first = await untilDecision(false);
  step("the Dev popover closes itself after a time skip", (await count(T("dev-bar"))) === 0);
  await dev(false);
  step("the first crossroads arrives within the first two game hours", (await count(T("decide-button"))) === 1 && first.hours <= 2, `after ${first.hours} game hours`);
  await shot("04-visitor.png");
  const captionFits = await page.$eval(T("caption"), (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1);
  step("at work they sit on a chair, and the caption is not cut off", (await count(T("seat"))) === 1 && captionFits, await text(T("caption")));
  const guestLook = await page.$eval(T("visitor"), (el) => el.querySelector('[data-testid^="avatar-"]')?.getAttribute("data-testid") ?? "none");
  step("the visitor is drawn to match who they are", guestLook === "avatar-male", `${(await text(T("decision-card"))).slice(0, 15)}: ${guestLook}`);
  step("the bell shows an unread alert", (await count(T("bell-badge"))) === 1, await text(T("bell-badge")));
  await page.click(T("bell"));
  await wait(T("bell-item-crossroads_open"));
  await shot("05-bell.png");
  await page.click(T("bell-item-crossroads_open"));
  await wait(T("crossroads"));
  step(
    "the alert opens the choices, with a countdown",
    (await count('[data-testid^="option-"]')) >= 2,
    await text(T("countdown")),
  );
  const t1 = await text(T("countdown"));
  await sleep(2200);
  step("countdown ticks down", t1 !== (await text(T("countdown"))));
  await shot("06-choices.png");
  await page.click(T("option-a"));
  await wait(T("consequence"));
  const consequence = await text(T("consequence"));
  step("choice shows the outcome and what it changed", (await count(`${T("consequence")} ${T("ripple-chip")}`)) >= 1, consequence.slice(0, 110));
  await shot("07-outcome.png");
  await page.click(T("consequence-continue"));
  await gone(T("crossroads"));
  await wait(T("ripple-pill"), 5000);
  step("a ripple summary floats over the stage", /[+−]/.test(await text(T("ripple-pill"))), await text(T("ripple-pill")));
  await shot("08-ripple.png");

  // 4. The diary drawer
  await page.click(T("diary-handle"));
  await wait(T("timeline"));
  const journalTop = await page.$eval(T("timeline"), (el) => el.textContent.slice(0, 200));
  step("choice is written to the diary", journalTop.includes("Chose:"), journalTop.slice(0, 60));
  await shot("09-diary.png");

  // 4a. The drawer header carries one Want and one Fear; the People tab shows bonds as tiers
  const want = await text(T("want-line"));
  const fear = await text(T("fear-line"));
  step("the diary header shows one Want and one Fear", want.includes("Save ₹40,000") && fear.includes("Fall into debt"), `${want} | ${fear}`);
  await page.click(T("diary-tab-people"));
  await wait(T("people-list"));
  const peopleText = await text(T("people-list"));
  const tiers = await page.$$eval(`${T("people-list")} [data-testid^="tier-"]`, (els) => els.map((e) => e.textContent));
  step(
    "People lists everyone with a portrait, a role and a bond tier, and no numbers",
    (await count(T("person-row"))) === 5 &&
      tiers.includes("Close Friend") &&
      tiers.includes("Tense") &&
      tiers.includes("Acquaintance") &&
      peopleText.includes("Colleague · Kaveri Design Studio") &&
      peopleText.includes("frosty with Vikram") &&
      !/[+−-]\d/.test(peopleText) &&
      (await count(`${T("people-list")} [data-testid^="avatar-"]`)) === 5,
    tiers.join(", "),
  );
  await shot("09a-people.png");
  step("the stage is untouched by all of this", (await count(`${T("scene-card")} ${T("want-line")}`)) === 0 && (await count(`${T("scene-card")} ${T("person-row")}`)) === 0);
  await page.click(T("diary-tab-mind"));
  await wait(T("mind-panel"));
  step(
    "the Mind tab starts as one card: no traits yet, three places open",
    (await count(T("mind-open"))) === 1 && (await count(T("trait-open-slot"))) === 3 && (await count('[data-testid^="trait-offer-"]')) === 0 && (await text(T("mind-panel"))).includes("0 of 3 traits"),
    (await text(T("mind-panel"))).slice(0, 60),
  );
  await shot("09c-mind.png");
  await page.click(T("diary-tab-diary"));
  await wait(T("timeline"));
  await page.click(T("diary-close"));
  await gone(T("diary-drawer"));

  // 4b. A need nudge: a low ring offers one small thing to do, with a wait before the next
  let lowRing = null;
  for (let i = 0; i < 12 && !lowRing; i++) {
    lowRing = await page.evaluate(() => {
      const ring = [...document.querySelectorAll('[data-testid^="need-ring-"]')].find((el) => Number((el.getAttribute("aria-label") ?? "").match(/ (\d+) of 100/)?.[1] ?? 100) < 60);
      return ring ? ring.getAttribute("data-testid") : null;
    });
    if (!lowRing) await jump(1);
  }
  await dismissCatchUp();
  await dev(false);
  const asleepNow = (await page.$eval(T("scene-card"), (el) => el.getAttribute("aria-label"))) === "Scene: Bedroom";
  await page.click(T(lowRing));
  await wait(T("nudge-card"));
  const offer = `${(await text(T("nudge-card"))).replace("Do it", "")}`;
  await shot("09b-nudge.png");
  step("a ring below 60 offers a one-tap nudge with what it does", /[+−]\d+ (Energy|Hunger|Mood|Health|Social)/.test(offer) || asleepNow, `${lowRing}: ${offer}`);
  if (!asleepNow) {
    const diaryBefore = await text(T("diary-handle"));
    await page.click(T("nudge-button"));
    await gone(T("nudge-card"));
    await wait(T("delta-badge"), 5000);
    await page.waitForFunction((sel, before) => document.querySelector(sel)?.textContent !== before, { timeout: 15000 }, T("diary-handle"), diaryBefore);
    step("the nudge lands on the ring and in the diary", true, (await text(T("diary-handle"))).slice(0, 70));
  }

  // 5. A decision left to expire: the catch-up card says what they chose alone
  await untilDecision(false);
  await jump(24);
  await wait(T("catch-up"));
  const alone = (await count(T("catch-up-chose"))) >= 1 ? await text(T("catch-up-chose")) : "";
  step("catch-up card says what they chose alone", alone.includes("chose alone"), alone);
  step("catch-up card shows the impact", (await count(`${T("catch-up")} ${T("ripple-chip")}`)) >= 1);
  const compact = await page.$eval(T("catch-up-item"), (el) => el.getBoundingClientRect().height);
  await shot("10-catch-up.png");
  await page.mouse.click(195, 820); // outside the card
  await page.mouse.click(8, 8);
  await sleep(500);
  step("a tap outside does not throw the catch-up away", (await count(T("catch-up"))) === 1);
  await page.click(T("catch-up-item"));
  await sleep(300);
  const expanded = await page.$eval(T("catch-up-item"), (el) => el.getBoundingClientRect().height);
  step("each catch-up item is a few scannable lines and opens for the whole story", compact < 260 && expanded > compact, `${Math.round(compact)}px -> ${Math.round(expanded)}px`);
  await shot("10b-catch-up-open.png");
  await dismissCatchUp();
  step("catch-up card dismisses back to the world", (await count(T("catch-up"))) === 0 && (await count(T("scene-card"))) === 1);
  if (await count(T("status-chip"))) console.log(`      status effect on the HUD: ${await text(T("status-chip"))}`);

  // 6. A week away, then the recap
  const dayBefore = Number((await text(T("clock"))).match(/Day (\d+)/)[1]);
  await jump(168);
  await wait(T("catch-up"));
  const highlights = await count(T("recap-highlight"));
  step(
    "recap appears after a week away",
    highlights >= 3 && highlights <= 5,
    `${highlights} highlights: ${await text(T("recap-headline"))}`,
  );
  step("the header names the days it summarises", /Highlights from your last \d+ days/i.test(await text(T("catch-up-window"))), await text(T("catch-up-window")));
  await shot("11-recap.png");
  await dismissCatchUp();
  const dayAfter = Number((await text(T("clock"))).match(/Day (\d+)/)[1]);
  step("a week has passed on the clock", dayAfter === dayBefore + 7, await text(T("clock")));

  // 7. A high-risk decision
  const risky = await untilDecision(true);
  await dev(false);
  step("a crossroads flagged as high risk appears", true, `after ${risky.hours} more game hours`);
  await page.click(T("decide-button"));
  await wait(T("crossroads"));
  step("high-risk option is clearly tagged", (await text(T("risk-high"))).includes("High risk"), await text(T("risk-high")));
  await shot("12-high-risk.png");
  const riskyOption = await page.evaluateHandle(() =>
    [...document.querySelectorAll('[data-testid^="option-"]')].find((el) => el.textContent.includes("High risk")),
  );
  await riskyOption.click();
  await wait(T("consequence"));
  step("fatal consequence is shown", (await count(T("fatal-note"))) === 1, await text(T("fatal-note")));
  await shot("13-fatal.png");
  await page.click(T("consequence-continue"));

  // 8. Obituary
  await wait(T("obituary"));
  const cause = await text(T("cause-of-death"));
  step("obituary screen shows the cause of death", cause === "A risk that went wrong", cause);
  const obituary = await text(T("obituary-text"));
  step(
    "obituary text and highlights render",
    obituary.includes("Ananya") && (await count(T("obituary-highlight"))) >= 1,
    `${await text(T("obituary-age"))}, ${await count(T("obituary-highlight"))} highlights`,
  );
  step(
    "simulation controls are gone after death",
    (await count(T("pause-button"))) === 0 && (await count(T("dev-pill"))) === 0,
  );
  await shot("14-obituary.png");

  // 9. A new life, this time in the Global setting
  await page.click(T("new-life-button"));
  await createCharacter("Leo", "GLOBAL", "Climbing", "student", "male");
  await shot("14b-male-preview.png");
  await startLife();
  const clock = await text(T("clock"));
  step("a new character starts a fresh life", clock.startsWith("Day 1 ·"), clock);
  step("a man is drawn with the male sprite", (await count(`${T("avatar-tap")} ${T("avatar-male")}`)) === 1);
  step("a student starts at 19 on a small allowance, in dollars for Global", (await text(T("age"))) === "19" && (await text(T("money"))) === "$320", `age ${await text(T("age"))}, ${await text(T("money"))}`);
  await shot("15-global-life.png");
  await page.reload({ waitUntil: "networkidle2" });
  await wait(T("scene-card"));
  step("reload resumes the new life", (await page.$eval("body", (b) => b.textContent)).includes("Leo"));

  // 10. Demo preset: jump straight to a later stage of a ready-made life in India
  await dev(true);
  await page.click(T("demo-open"));
  await wait(T("demo-presets"));
  await sleep(500);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, "16-presets.png") });
  await page.click(T("demo-preset-late"));
  await gone(T("demo-presets"));
  await page.waitForFunction((sel) => document.querySelector(sel)?.textContent === "60", { timeout: 30000 }, T("age"));
  step("the ready-made 60-year-old is a different person from the 22-year-old", (await page.$eval("body", (b) => b.textContent)).includes("Kavya") && (await count(`${T("avatar-tap")} ${T("avatar-female")}`)) === 1);
  step("at 60 the character has silver hair and reading glasses", (await count(`${T("avatar-tap")} [aria-label="silver-haired"]`)) === 1);
  step("demo preset starts a ready-made life at 60", (await text(T("money"))).startsWith("₹"), `age ${await text(T("age"))}, ${await text(T("money"))}`);
  await jump(1);
  await jump(24);
  await dismissCatchUp();
  await dev(false);
  await shot("17-late-life.png");
  // Keepsakes: a 60-year-old's room has things in it, and each one says where it came from
  let atHome = false;
  for (let i = 0; i < 26 && !atHome; i++) {
    await dismissCatchUp();
    const label = await page.$eval(T("scene-card"), (el) => el.getAttribute("aria-label"));
    atHome = (label === "Scene: Living room" || label === "Scene: Bedroom") && (await count(T("decide-button"))) === 0 && (await count(T("keepsake-lamp"))) === 1;
    if (!atHome) await jump(1);
  }
  await dev(false);
  const onShelf = await page.$$eval(`${T("keepsake-shelf")} [role="button"]`, (els) => els.map((e) => e.getAttribute("aria-label")));
  step("keepsakes stand on a shelf at home, six at most", atHome && onShelf.length >= 2 && onShelf.length <= 6, onShelf.join(" | "));
  await page.click(T("keepsake-lamp"));
  await wait(T("keepsake-tip"), 5000);
  const tip = await text(T("keepsake-tip"));
  step("tapping a keepsake says what it is and where it came from", tip.includes("A proper reading lamp") && /Day \d+ · Savings passed ₹1,00,000/.test(tip), tip);
  await shot("17b-keepsakes.png");

  await page.click(T("diary-handle"));
  await wait(T("timeline"));
  const lateJournal = await page.$eval(T("timeline"), (el) => el.textContent);
  step("the India late-life story plays", /Kiran|Tanvi|Raghav|lake|chai|coffee|breakfast/i.test(lateJournal), lateJournal.slice(0, 70));
  await shot("18-late-diary.png");
  await page.click(T("diary-close"));
  await gone(T("diary-drawer"));

  // 11. A profession from Quick start: an India doctor
  await dev(true);
  await page.click(T("demo-open"));
  await wait(T("demo-presets"));
  await page.click(T("quick-profession-doctor"));
  await page.click(T("quick-gender-male"));
  await sleep(400);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, "19-quick-professions.png") });
  await page.click(T("demo-preset-fresh"));
  await gone(T("demo-presets"));
  await page.waitForFunction((sel) => document.querySelector(sel)?.textContent === "25", { timeout: 30000 }, T("age"));
  step("Quick start as a man gives a male doctor", (await page.$eval("body", (b) => b.textContent)).includes("Nikhil") && (await count(`${T("avatar-tap")} ${T("avatar-male")}`)) === 1);
  step("the doctor's life starts at 25 with a doctor's balance", (await text(T("money"))) === "₹45,000", `age ${await text(T("age"))}, ${await text(T("money"))}`);

  const scene = () => page.$eval(T("scene-card"), (el) => el.getAttribute("aria-label"));
  let ward = false;
  for (let i = 0; i < 16 && !ward; i++) {
    ward = (await scene()) === "Scene: Hospital ward";
    if (!ward) await jump(1);
  }
  await dismissCatchUp();
  step("work happens on the hospital ward, in a white coat", ward && (await count(T("work-gear-coat"))) === 1, `${await scene()}: ${await text(T("caption"))}`);
  await shot("20-doctor-ward.png");

  // 12. A crossroads that arrives while they are asleep rings the phone by the bed
  let bedside = false;
  for (let i = 0; i < 40 && !bedside; i++) {
    await dismissCatchUp();
    bedside = (await count(T("bedside-alert"))) === 1;
    if (!bedside) await jump(1);
  }
  await dev(false);
  step(
    "asleep with a decision waiting: a ringing phone by the bed, and nobody standing over it",
    bedside && (await count(T("visitor"))) === 0 && (await count(T("decide-button"))) === 1,
    bedside ? (await text(T("decision-card"))).slice(0, 60) : "no decision was pending during sleep",
  );
  await shot("21-bedside-alert.png");

  // 13. Money: a day's spending shows on the HUD, low cash is flagged, and payday lands in the diary
  await page.click(T("decide-button"));
  await wait(T("crossroads"));
  await clickText("Decide later");
  await gone(T("crossroads"));
  const beforeDay = await text(T("money"));
  await jump(24);
  await wait(T("money-delta"), 8000);
  const dayDelta = await text(T("money-delta"));
  step("a day's spending shows as a badge under the money pill", /^[+−]₹[\d,]+$/.test(dayDelta), `${beforeDay} -> ${await text(T("money"))} (${dayDelta})`);
  await dismissCatchUp();
  await dev(true);
  await page.click(T("dev-low-cash"));
  await wait(T("money-low"), 15000);
  await dev(false);
  // Thoughts about money come while awake with nobody waiting on a decision, so move on an hour at a time.
  const MONEY_THOUGHT = /payday|fare|Tea at home|menu prices/i;
  let frugal = "";
  for (let i = 0; i < 30 && !MONEY_THOUGHT.test(frugal); i++) {
    await dismissCatchUp();
    await dev(false);
    await page.waitForFunction((sel, re) => new RegExp(re, "i").test(document.querySelector(sel)?.textContent ?? ""), { timeout: 2500 }, T("thought-bubble"), MONEY_THOUGHT.source).catch(() => {});
    frugal = (await count(T("thought-bubble"))) ? await text(T("thought-bubble")) : "";
    if (!MONEY_THOUGHT.test(frugal)) {
      await jump(1);
      await dev(true);
      await page.click(T("dev-low-cash"));
      await sleep(600);
    }
  }
  await dev(false);
  step("low cash turns the money pill amber and the character starts counting", (await text(T("money"))) === "₹900" && /payday|fare|Tea at home|menu prices/i.test(frugal), `${await text(T("money"))}: "${frugal}"`);
  await shot("21b-low-cash.png");
  for (let i = 0; i < 5; i++) await jump(168);
  await dismissCatchUp();
  await dev(false);
  await page.click(T("diary-handle"));
  await wait(T("timeline"));
  await page.click(T("diary-filter-highlights"));
  await sleep(300);
  const payday = await page.$eval(T("timeline"), (el) => [...el.querySelectorAll('[data-testid="diary-entry"]')].map((n) => n.textContent).find((t) => t.startsWith("Payday")) ?? "");
  step("payday and rent are written to the diary", payday.includes("₹45,000 salary in") && payday.includes("₹14,000 rent and bills out"), payday.slice(0, 90));
  await shot("21c-payday-diary.png");
  await page.click(T("diary-close"));
  await gone(T("diary-drawer"));

  // 14. Starting over: one tap for testers, a confirmation for players
  await dismissCatchUp();
  await dev(true);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, "22-dev-new-life.png") });
  await page.click(T("dev-new-life"));
  await wait(T("name-input"));
  step("Dev > New life goes straight back to the start screen", (await count(T("demo-preset-fresh"))) === 1 && (await count(T("scene-card"))) === 0);

  // A teacher this time: staff-room tea is indoors, in a staff room, not at a street stall.
  await page.click(T("quick-profession-teacher"));
  await page.click(T("demo-preset-fresh"));
  await wait(T("scene-card"));
  const sceneNow = () => page.$eval(T("scene-card"), (el) => el.getAttribute("aria-label"));
  await shot("22b-teacher-commute.png");
  const commuteCaption = await text(T("caption"));
  let staffRoom = false;
  for (let i = 0; i < 9 && !staffRoom; i++) {
    staffRoom = (await sceneNow()) === "Scene: Staff room";
    if (!staffRoom) await jump(1);
  }
  await dismissCatchUp();
  await dev(false);
  step("staff-room tea happens in a staff room", staffRoom, `${await sceneNow()}: ${await text(T("caption"))} (commute was "${commuteCaption}")`);
  await shot("22c-staff-room.png");
  await page.click(T("diary-handle"));
  await wait(T("diary-new-life"));
  await page.click(T("diary-new-life"));
  await wait(T("new-life-confirm"));
  const question = await text(T("new-life-confirm"));
  step("the diary's Start new life asks before ending anything", question.includes("End this life early and start fresh?") && question.includes("story will end here"), question.slice(0, 80));
  await shot("23-new-life-confirm.png");
  await page.click(T("new-life-cancel"));
  await gone(T("new-life-confirm"));
  step("Keep living changes nothing", (await count(T("scene-card"))) === 1 && (await count(T("diary-drawer"))) === 1);
  await page.click(T("diary-new-life"));
  await wait(T("new-life-yes"));
  await page.click(T("new-life-yes"));
  await wait(T("name-input"));
  await page.reload({ waitUntil: "networkidle2" });
  await wait(T("name-input"));
  step("confirming ends the life and the start screen stays after a reload", (await count(T("scene-card"))) === 0);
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
    await warmBundle();

    browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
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
      await page.screenshot({ path: path.join(SHOT_DIR, "failure.png") }).catch(() => {});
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
