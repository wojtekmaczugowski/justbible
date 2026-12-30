import { webkit, chromium } from "@playwright/test";
import assert from "node:assert/strict";
const name = process.argv[2] || "chrome";
const browser = await (name === "webkit"
  ? webkit.launch()
  : chromium.launch({ channel: "chrome" }));
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(18000);
  page.on("pageerror", (e) => console.log(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto((process.env.TEST_URL || "http://127.0.0.1:3217/") + "?demo");
  if (await page.locator(".welcome").count())
    await click("Pomiń i korzystaj lokalnie");
  await click("Biblia");
  async function checkChapter(book, chapter, count) {
    await click(book);
    await page
      .locator(".chapters")
      .getByRole("button", { name: String(chapter), exact: true })
      .click();
    await page
      .locator(".verse")
      .nth(count - 1)
      .waitFor();
    assert.equal(await page.locator(".verse").count(), count);
    assert.equal(await page.locator(".verse small").first().innerText(), "1");
    assert.equal(
      await page.locator(".verse small").last().innerText(),
      String(count),
    );
    await click("Szukaj w całej Biblii");
  }
  await checkChapter("Księga Psalmów Ps", 119, 176);
  console.log("Public edition: Ps 119 OK");
  await checkChapter("Księga Rodzaju Rdz", 1, 31);
  const search = page.getByRole("searchbox");
  await search.fill("J3:16");
  await page.locator(".verse").filter({ hasText: "umiłował świat" }).waitFor();
  await click("Otwórz J 3, 16");
  await page.locator(".verse[data-hit=true]").waitFor();
  assert.equal(await page.locator(".reader iframe").count(), 0);
  assert.equal(await page.locator(".verse").count(), 36);
  await click("Następny");
  await page.locator(".verse").nth(53).waitFor();
  assert.equal(await page.locator(".verse").count(), 54);
  for (const [selector, attr, color] of [
    [".btReader", "backgroundColor", "rgb(0, 0, 0)"],
    [".verse", "color", "rgb(255, 255, 255)"],
    [".verse small", "color", "rgb(231, 189, 103)"],
  ]) {
    assert.equal(
      await page
        .locator(selector)
        .first()
        .evaluate((el, attr) => getComputedStyle(el)[attr], attr),
      color,
    );
  }
  await page.screenshot({ path: "test-results/" + name + "-reader.png" });
  await click("Szukaj w całej Biblii");
  await search.fill("1 Kor 13,4-7");
  await page.waitForFunction(
    () => document.querySelectorAll(".verse").length === 4,
  );
  await search.fill("Łukasz 2:1");
  await page.getByText("Łk 2, 1", { exact: true }).waitFor();
  await search.fill("bog umilowal swiat");
  await page.locator(".verse mark").first().waitFor();
  await page.waitForTimeout(720);
  await page.screenshot({ path: "test-results/" + name + "bible.png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Czytaj rozdział · J 3");
  await page
    .locator(".verse[data-hit=true]")
    .filter({ hasText: "umiłował świat" })
    .waitFor();
  await page.reload();
  await click("Biblia");

  await search.fill("psalm 23");
  await page
    .locator(".verse")
    .filter({ hasText: /pasterzem/i })
    .first()
    .waitFor();
  console.log(name, "search and reload OK");
} finally {
  await browser.close();
}
