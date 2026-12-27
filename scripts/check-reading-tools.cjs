const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

async function main() {
  const built = !process.argv.includes("--live");
  const origin = built ? "http://archive.test" : "https://finnish.andrew-quinn.me";
  const prefix = "/selkouutiset-archive/";
  const root = path.resolve(process.argv[2]);
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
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

    for (const [locale, day, label] of [
      ["fi", "2024/05/11/", "Rinnakkain"],
      ["en", "en/2024/05/11/", "Side by side"],
    ]) {
      const url = origin + prefix + day;
      let translationRequests = 0;
      const countTranslation = (request) => {
        if (request.resourceType() === "fetch" && request.url().endsWith("/2024/05/11/")) {
          translationRequests++;
        }
      };
      page.on("request", countTranslation);
      await page.goto(url, { waitUntil: "domcontentloaded" });
      const article = page.locator("article.prose");
      const button = page.getByRole("button", { name: label });
      const comparison = page.locator("#bilingual-article");
      const currentText = await article.textContent();
      assert.equal(await comparison.isVisible(), false);
      assert.equal(translationRequests, 0);
      assert.equal(await page.locator("aside a[hreflang]").count(), 2);

      await button.click();
      await comparison.waitFor();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(await article.isVisible(), false);
      assert.equal(page.url(), url);
      assert.equal(await comparison.locator(".compare-header").innerText(), "Suomi\nEnglish");

      const titleRow = comparison.locator(".compare-row").nth(1);
      assert.equal(await titleRow.locator("[lang=fi] h1").count(), 1);
      assert.equal(await titleRow.locator("[lang=en] h1").count(), 1);
      assert.ok(await comparison.locator(".compare-row:has([lang=fi] p):has([lang=en] p)").count() > 5);
      assert.ok(await comparison.locator(".compare-row:has([lang=fi] img):has([lang=en] img)").count() >= 2);
      assert.equal(await comparison.locator("[id]").count(), 0);

      await button.click();
      await article.waitFor();
      assert.equal(await article.textContent(), currentText);
      assert.equal(await button.getAttribute("aria-pressed"), "false");
      await button.click();
      await comparison.waitFor();
      assert.equal(translationRequests, 1);
      page.off("request", countTranslation);
      console.log(locale + ": comparison aligns titles, paragraphs and photos and reuses the loaded translation");
    }

    await page.keyboard.press("t");
    await page.waitForFunction(() => localStorage.getItem("taskusanakirja-on") === "1");
    await page.keyboard.press("T");
    await page.waitForFunction(() => localStorage.getItem("taskusanakirja-on") === "0");
    await page.keyboard.press("Control+k");
    const input = page.locator("dialog[open] .pagefind-ui__search-input");
    await input.waitFor();
    await input.focus();
    await page.keyboard.type("jkt");
    assert.equal(await input.inputValue(), "jkt");
    assert.equal(await page.evaluate(() => localStorage.getItem("taskusanakirja-on")), "0");
    console.log("T toggles the embedded dictionary and stays inactive in search");
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
