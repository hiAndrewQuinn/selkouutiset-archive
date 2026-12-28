const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const built = !process.argv.includes("--live");
const origin = built ? "http://archive.test" : "https://finnish.andrew-quinn.me";
const prefix = "/selkouutiset-archive/";
const root = path.resolve(process.argv[2]);
const archive = origin + prefix;

async function routeArchive(page) {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !url.pathname.startsWith(prefix)) return route.abort();
    if (!built) return route.continue();
    const entry = url.pathname.slice(prefix.length);
    const file = path.join(root, entry.endsWith("/") ? entry + "index.html" : entry);
    try {
      await fs.access(file);
      await route.fulfill({ path: file });
    } catch {
      await route.abort();
    }
  });
}

async function arrived(page, url) {
  await page.waitForURL(url);
  await page.waitForFunction((expected) => {
    const main = document.querySelector("#reading-page");
    return new URL(main.dataset.pageUrl).pathname === expected &&
      document.documentElement.lang === main.lang;
  }, new URL(url).pathname);
}

async function compare(page) {
  const control = page.locator('.compare-toggle[aria-current="page"]');
  assert.equal(await control.textContent(), "Rinnakkain [C / R]");
  assert.equal(await control.getAttribute("aria-keyshortcuts"), "C R");
  const section = page.locator("#bilingual-article");
  await section.waitFor();
  assert.deepEqual(await section.locator(".compare-header strong").allTextContents(), ["Suomi", "English"]);
  const titleRow = section.locator(".compare-row").nth(1);
  assert.equal(await titleRow.locator("[lang=fi] h1").count(), 1);
  assert.equal(await titleRow.locator("[lang=en] h1").count(), 1);
  assert.ok(await section.locator(".compare-row:has([lang=fi] p):has([lang=en] p)").count() > 5);
  const photos = section.locator(".compare-photo");
  assert.ok(await photos.count() >= 2);
  assert.equal(await photos.locator("img").count(), await photos.count());
  assert.equal(await photos.evaluateAll(rows => rows.every(row =>
    row.querySelector(".compare-cell").clientWidth === row.clientWidth)), true);
  assert.equal(await section.locator("[id]").count(), 0);
}

async function toast(page, key, label) {
  const toast = page.locator("#shortcut-toast.is-visible");
  await toast.waitFor();
  assert.equal(await toast.locator("kbd").innerText(), key);
  assert.equal(await toast.locator("span").innerText(), label);
  const position = await toast.boundingBox();
  assert.ok(position.y + position.height <= page.viewportSize().height);
}

async function main() {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
  const finnish = archive + "2024/05/11/";
  const english = archive + "en/2024/05/11/";
  const bilingual = finnish + "compare/";
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    await routeArchive(page);
    await page.goto(english, { waitUntil: "domcontentloaded" });
    assert.equal(await page.evaluate(() => htmx.version), "4.0.2");
    await page.evaluate(() => { window.readingSession = true; });

    const open = page.getByRole("link", { name: "Compare" });
    assert.equal(await open.innerText(), "Compare [C / R]");
    assert.equal(await open.getAttribute("href"), new URL(bilingual).pathname);
    const progress = page.locator(".reading-progress-bar");
    assert.equal(await progress.isVisible(), false);
    let releaseResponse;
    const delayed = new Promise((resolve) => { releaseResponse = resolve; });
    await page.route(bilingual, async (route) => {
      await delayed;
      await route.fallback();
    }, { times: 1 });
    await open.click();
    try {
      await progress.waitFor();
    } finally {
      releaseResponse();
    }
    await arrived(page, bilingual);
    await progress.waitFor({ state: "hidden" });
    assert.equal(await page.locator("#shortcut-toast.is-visible").count(), 0);
    await compare(page);
    assert.equal(await page.evaluate(() => window.readingSession), true);

    await page.locator('.reading-languages a[hreflang="fi"]').click();
    await arrived(page, finnish);
    await page.locator("article.prose").waitFor();
    await page.goBack();
    await arrived(page, bilingual);
    await compare(page);
    await page.goBack();
    await arrived(page, english);

    const previous = page.locator('.day-nav a[aria-keyshortcuts="J"]').first();
    const prevUrl = new URL(await previous.getAttribute("href"), origin).href;
    await page.keyboard.press("j");
    await toast(page, "J", "Previous day");
    await arrived(page, prevUrl);
    await page.keyboard.press("k");
    await toast(page, "K", "Next day");
    await arrived(page, english);
    await page.locator('aside a[hreflang="fi"]').click();
    await arrived(page, finnish);
    assert.equal(await page.evaluate(() => window.readingSession), true);
    assert.equal(await page.locator('.reading-languages [aria-current="page"]').getAttribute("hreflang"), "fi");

    await page.keyboard.press("e");
    await toast(page, "E", "English");
    await arrived(page, english);
    await page.keyboard.press("r");
    await toast(page, "R", "Compare");
    await arrived(page, bilingual);
    await page.keyboard.press("r");
    await toast(page, "R", "Rinnakkain");
    assert.equal(page.url(), bilingual);
    await page.keyboard.press("s");
    await toast(page, "S", "Suomi");
    await arrived(page, finnish);

    await page.keyboard.press("c");
    await toast(page, "C", "Rinnakkain");
    await arrived(page, bilingual);
    const columns = () => page.locator(".compare-row").nth(1).evaluate(
      row => getComputedStyle(row).gridTemplateColumns.split(" ").length);
    assert.equal(await columns(), 1);
    await page.setViewportSize({ width: 1200, height: 800 });
    assert.equal(await columns(), 2);
    await page.setViewportSize({ width: 375, height: 800 });
    await page.locator(".reading-type summary").click();
    await page.locator('[data-reading="layout"]').selectOption("columns");
    await page.locator('[data-reading="size"]').selectOption("large");
    assert.equal(await columns(), 2);
    await page.locator(".reading-type summary").click();
    const previousDay = await page.locator(".day-nav-prev").first().getAttribute("href");
    await page.keyboard.press("ArrowLeft");
    await arrived(page, new URL(previousDay, origin).href);
    await page.waitForFunction(() => document.querySelector('[data-reading="size"]')?.value === "large");
    await page.keyboard.press("ArrowRight");
    await arrived(page, bilingual);
    await page.reload();
    await arrived(page, bilingual);
    assert.equal(await columns(), 2);
    assert.equal(await page.locator('[data-reading="size"]').inputValue(), "large");
    await page.keyboard.press("s");
    await arrived(page, finnish);

    await page.keyboard.press("t");
    await toast(page, "T", "Sanakirja päälle");
    await page.waitForFunction(() => localStorage.getItem("taskusanakirja-on") === "1");
    await page.getByRole("link", { name: "Rinnakkain" }).click();
    await arrived(page, bilingual);
    assert.equal(await page.evaluate(() => localStorage.getItem("taskusanakirja-on")), "1");
    await page.keyboard.press("T");
    await toast(page, "T", "Sanakirja pois päältä");
    await page.waitForFunction(() => localStorage.getItem("taskusanakirja-on") === "0");
    await page.keyboard.press("Control+k");
    await toast(page, "Ctrl+K", "Haku");
    assert.equal(await page.locator("dialog[open] #shortcut-toast").count(), 1);
    const input = page.locator("dialog[open] .pagefind-ui__search-input");
    await input.waitFor();
    await input.focus();
    await page.keyboard.type("jkt rsec");
    assert.equal(await input.inputValue(), "jkt rsec");
    assert.equal(await page.evaluate(() => localStorage.getItem("taskusanakirja-on")), "0");
    assert.equal(await page.locator("#shortcut-toast.is-visible kbd").filter({ hasText: /^T$/ }).count(), 0);
    await page.keyboard.press("Escape");
    await page.keyboard.press("/");
    await toast(page, "/", "Haku");
    const toastBox = page.locator("#shortcut-toast");
    assert.equal(await toastBox.evaluate((node) => getComputedStyle(node).borderRadius), "0px");
    const fade = await toastBox.evaluate((node) => new Promise((resolve) => {
      const start = performance.now();
      const observer = new MutationObserver(() => {
        if (node.classList.contains("is-visible")) return;
        observer.disconnect();
        const styles = getComputedStyle(node);
        resolve({
          remaining: performance.now() - start,
          transition: styles.transitionProperty,
          duration: styles.transitionDuration,
          key: node.querySelector("kbd").textContent,
        });
      });
      observer.observe(node, { attributes: true, attributeFilter: ["class"] });
    }));
    assert.ok(fade.remaining < 1400, JSON.stringify(fade));
    assert.equal(fade.transition, "opacity");
    assert.equal(fade.duration, "0.15s");
    assert.equal(fade.key, "/");
    await page.waitForFunction(() => document.querySelector("#shortcut-toast kbd").textContent === "");
    console.log("HTMX navigation, language shortcuts, dictionary and toast fade checks passed");

    const noJs = await browser.newPage({ javaScriptEnabled: false });
    await routeArchive(noJs);
    await noJs.goto(english);
    await noJs.getByRole("link", { name: "Compare" }).click();
    await noJs.waitForURL(bilingual);
    await compare(noJs);
    assert.equal(await noJs.locator(".reading-progress-bar").isVisible(), false);
    assert.equal(await noJs.locator("#shortcut-toast.is-visible").count(), 0);
    await noJs.locator('.reading-languages a[hreflang="fi"]').click();
    await noJs.waitForURL(finnish);
    const next = noJs.locator('.day-nav a[rel="next"]').first();
    const nextUrl = new URL(await next.getAttribute("href"), origin).href;
    await next.click();
    await noJs.waitForURL(nextUrl);
    await noJs.locator("article.prose").waitFor();
    await noJs.goto(archive + "2026/12/19/compare/");
    assert.ok(await noJs.locator(".compare-row:has([lang=fi] .photo-caption):has([lang=en] .photo-caption)").count() > 0);
    console.log("Native links and the full comparison page work with JavaScript disabled");
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
