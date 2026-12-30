import { chromium, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
const name = process.argv[2] || "chrome";
const browser =
  name === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [375, 812],
    [430, 932],
    [1440, 1000],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 800,
      hasTouch: true,
    });
    page.setDefaultTimeout(7500);
    await page.addInitScript(() => {
      window.entries = { start: 0, card: 0, plans: 0, calendar: 0 };
      const original = Element.prototype.animate;
      Element.prototype.animate = function (frames, opts) {
        if (frames?.[0]?.translate) {
          if (this.matches(".start")) window.entries.start++;
          if (this.matches(".card")) window.entries.card++;
          if (this.matches(".bookCard")) window.entries.plans++;
          if (this.matches(".month > button")) window.entries.calendar++;
        }
        return original.call(this, frames, opts);
      };
    });
    await page.goto(
      (process.env.TEST_URL || "http://127.0.0.1:3217/") + "?demo",
    );
    const start = page.getByRole("button", {
      name: "Rozpocznij Bible Study",
      exact: true,
    });
    await start.waitFor();
    await page.waitForTimeout(760);
    assert(
      await start.evaluate(
        (el) =>
          el.getBoundingClientRect().top >
            document.querySelector(".bibleYet").getBoundingClientRect()
              .bottom &&
          el.getBoundingClientRect().height <= 57 &&
          (innerWidth >= 660 ||
            el.getBoundingClientRect().bottom <
              document.querySelector(".hero").getBoundingClientRect().top) &&
          el.getBoundingClientRect().bottom < innerHeight &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      path: "test-results/" + name + width + "study.png",
    });
    if (width === 390) {
      const scroll = async (bottom) => {
        await page.evaluate(
          (end) =>
            window.scrollTo({
              top: end ? document.body.scrollHeight : 0,
              behavior: "instant",
            }),
          bottom,
        );
        await page.waitForTimeout(330);
      };
      await scroll(true);
      await scroll(false);
      await scroll(true);
      await scroll(false);
      const counts = await page.evaluate(() => window.entries);
      console.log(name, counts);
      assert(counts.start >= 3 && counts.card >= 2);
      await page
        .getByRole("button", { name: "Biblia", exact: true })
        .first()
        .click();
      await page
        .getByRole("button", { name: "Plany", exact: true })
        .first()
        .click();
      await page.waitForFunction(() => window.entries.plans > 0);
      await page
        .getByRole("button", { name: "Kalendarz", exact: true })
        .first()
        .click();
      await page.waitForFunction(() => window.entries.calendar > 0);
      await page
        .getByRole("button", { name: "Dzisiaj", exact: true })
        .first()
        .click();
      await start.waitFor();
      await page.waitForTimeout(720);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const reduced = await page.evaluate(() => window.entries);
      await scroll(true);
      await scroll(false);
      assert.deepEqual(await page.evaluate(() => window.entries), reduced);
      await start.click();
      if (await page.locator("dialog[open]").count())
        await page.getByText(/Mam co najmniej/).click();
      await page.getByText("Tryb swobodny", { exact: true }).click();
      await page.getByText("Zakończ modlitwę", { exact: true }).click();
      await page.getByText("Zakończ bez zdjęcia", { exact: true }).click();
      await page.locator(".start small").waitFor();
      await page.locator(".start").click();
      await page.getByText("Tryb swobodny", { exact: true }).waitFor();
    }
    console.log(name, width, "OK");
    await page.close();
  }
} finally {
  await browser.close();
}
