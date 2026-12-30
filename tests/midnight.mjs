import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    timeZone: "Europe/Warsaw",
    viewport: { width: 390, height: 844 },
  });
  await page.clock.install({ time: new Date("2026-12-25T22:59:37Z") });
  const response = page.waitForResponse(
    (r) => r.url().includes("/rest/v1/reading_calendar?"),
    { timeout: 10000 },
  );
  await page.goto("http://127.0.0.1:3217/?screen=readings");
  assert.equal((await response).status(), 200);
  await page.locator('#Ewangelia[data-day="2026-12-25"] .verse').waitFor();
  await page.clock.fastForward(65000);
  await page
    .locator('#Ewangelia[data-day="2026-12-26"] .verse')
    .waitFor({ timeout: 10000 });
  assert.equal(
    await page.locator(".readingWeek button strong").last().innerText(),
    "2",
  );
  console.log(
    "Calendar from Supabase, rollover in Warsaw and week extension OK",
  );
} finally {
  await browser.close();
}
