import { webkit, chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { shift, day } from "../lib/core.ts";
const engine = process.argv[2] || "chrome";
const b = await (engine === "webkit"
  ? webkit.launch()
  : chromium.launch({ channel: "chrome" }));
try {
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(
    (process.env.TEST_URL || "http://127.0.0.1:3217/") + "?screen=readings",
  );
  const days = page.locator(".readingWeek button");
  await days.first().waitFor();
  assert.equal(await days.count(), 8);
  const today = day();
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 11]) {
    const date = shift(today, n);
    if (n < 8) await days.nth(n).click();
    else await page.getByLabel("Data czytań").fill(date);
    await page.locator(`#Ewangelia[data-day="${date}"] .verse`).waitFor();
    await page.waitForFunction(
      (d) => document.querySelector('[aria-label="Data czytań"]').value === d,
      date,
    );
    const refs = await page.locator(".dailyPart p.gold").allTextContents();
    console.log(date, refs.join(" | "));
    assert.equal(await page.locator(".dailyPart .verse").count(), refs.length);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (n === 0)
      await page.screenshot({
        path: "test-results/" + engine + "-readings.png",
      });
  }
} finally {
  await b.close();
}
