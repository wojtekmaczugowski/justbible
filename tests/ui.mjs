import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const url = process.env.TEST_URL || "http://127.0.0.1:3217/";
try {
  for (const [width, height] of [
    [375, 812],
    [390, 844],
    [393, 852],
    [430, 932],
    [1440, 1000],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
    });
    page.setDefaultTimeout(4500);
    page.on("pageerror", (e) => console.log(e.message));
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const check = async () =>
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await page.goto(url + "?demo");
    await page.locator(".hero").waitFor();
    await page.waitForTimeout(600);
    await page.screenshot({ path: "test-results/home" + width + ".png" });
    await check();
    await page.locator(".start").click();
    if (await page.locator("dialog[open]").count())
      await page.getByText("Mam co najmniej", { exact: false }).click();
    await click("Tryb prowadzony");
    for (let i = 0; i < 6; i++) await click("Dalej");
    await click("Zakończ modlitwę");
    await page
      .getByPlaceholder("Prywatna notatka", { exact: true })
      .last()
      .fill("Test");
    await click("Zapisz w dzienniku");
    await click("Kalendarz");
    await check();
    await click("Rok");
    await click("Dziennik");
    await page.getByText("Test", { exact: true }).waitFor();
    await click("Biblia");
    await click("Nowy Testament");
    await page
      .getByText("Ewangelia wg św. Jana", { exact: false })
      .first()
      .click();
    await click("1");
    await check();
    await page
      .locator("nav")
      .getByRole("button", { name: "Moments", exact: true })
      .click();
    await click("Znajomi");
    await check();
    await click("Dodaj znajomych");
    await click("Zamknij");
    await click("Dzisiaj");
    await click("Wszystkie");
    await check();
    await page.close();
    console.log(width, "OK");
  }
} finally {
  await browser.close();
}
