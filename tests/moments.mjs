import { chromium, webkit } from "@playwright/test";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("test-results", { recursive: true });
const engine = process.argv[2] || "webkit",
  base = process.env.TEST_URL || "http://127.0.0.1:3217/";
const browser =
  engine === "webkit"
    ? await webkit.launch()
    : await chromium.launch({
        channel: "chrome",
        args: [
          "--use-fake-device-for-media-stream",
          "--use-fake-ui-for-media-stream",
        ],
      });
try {
  for (const [width, height] of [
    [390, 844],
    [375, 812],
    [393, 852],
    [430, 932],
    [1440, 1000],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 800,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.setDefaultTimeout(7500);
    if (engine === "webkit")
      await page.addInitScript(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 720;
        canvas.height = 960;
        const c = canvas.getContext("2d");
        let front = false;
        setInterval(() => {
          c.fillStyle = front ? "#795343" : "#353b38";
          c.fillRect(0, 0, 720, 960);
          c.fillStyle = "#eee";
          c.font = "36px serif";
          c.fillText(front ? "Front" : "Back", 320, 400);
        }, 80);
        Object.defineProperty(navigator, "mediaDevices", {
          value: {
            getUserMedia: async (opts) => {
              front = opts.video.facingMode.ideal === "user";
              return canvas.captureStream(12);
            },
          },
        });
      });
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const shot = async (label) => {
      await page.waitForTimeout(470);
      await page.screenshot({
        path: "test-results/" + engine + width + label + ".png",
      });
      assert(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open]"),
          ].every((e) => e.scrollWidth <= e.clientWidth + 1),
        ),
      );
    };
    await page.goto(base + "?demo");
    await page.locator(".hero").waitFor();
    await shot("home");
    assert(
      await page
        .locator(".start")
        .evaluate((e) => e.getBoundingClientRect().bottom < innerHeight),
    );
    await click("Aparat");
    await page.locator(".shutter:enabled").waitFor();
    await shot("camera");
    if (width === 390) {
      await click("Przełącz aparat");
      await page.locator(".shutter:enabled").waitFor();
      await click("Dwa aparaty");
      await page.locator(".shutter").click();
      await page.locator(".cameraStage img").waitFor();
      await page.locator(".shutter:enabled").click();
      await page.locator(".captured").waitFor();
      await click("Zrób ponownie");
      await page.locator(".gallery input").setInputFiles("public/mom-0.webp");
      await page.locator(".captured").waitFor();
      await shot("review");
      assert(
        await page.getByText("Udostępnij Moment", { exact: true }).isDisabled(),
      );
      await page
        .getByPlaceholder("Krótki podpis (opcjonalnie)")
        .fill("Test publikacji");
      await page
        .locator(".review")
        .getByLabel("Asia", { exact: true })
        .first()
        .check();
      await page.getByLabel(/Mam co najmniej/).check();
      await page.getByLabel(/Zachowaj w prywatnym/).check();
      await click("Udostępnij Moment");
      await page.locator(".momentPost").first().waitFor();
      await shot("feed");
      await page.getByText("Test publikacji", { exact: true }).waitFor();
      const own = page.locator(".momentPost").first();
      await own.getByLabel("Opcje Momentu").click();
      await click("Cofnij publikację");
      await page.locator(".momentImage").first().click();
      await page.locator(".momentViewer").waitFor();
      await page.locator(".momentViewer .momentImage").click();
      await page.locator(".momentViewer.clean").waitFor();
      await page.locator(".momentViewer .momentImage").click();
      await click("Zamknij Moment");
      await page.locator(".momentImage").first().dblclick();
      await page
        .locator(".momentPost")
        .first()
        .getByRole("button", { name: "Serce", pressed: true })
        .waitFor();
      await click("Reakcja selfie");
      await page.locator(".shutter:enabled").click();
      await click("Wyślij selfie");
      await page.locator(".reply img").first().waitFor();
      await click("Udostępnij na Instagramie");
      await page.locator(".storyPreview").waitFor();
      assert.deepEqual(
        await page.locator(".storyPreview").evaluate(async (img) => {
          await img.decode();
          return [img.naturalWidth, img.naturalHeight];
        }),
        [1080, 1920],
      );
      await click("Zamknij");
      await click("Kalendarz");
      await page.getByText(/Prywatny Moment/).waitFor();
      await page.reload();
      await click("Kalendarz");
      await page.getByText(/Prywatny Moment/).waitFor();
      await click("Dzisiaj");
      await click("Rozpocznij Bible Study");
      await click("Tryb swobodny");
      await click("Zrób zdjęcie podczas modlitwy");
      await page.locator(".shutter:enabled").click();
      await click("Użyj zdjęcia");
      await click("Zakończ modlitwę");
      await page.locator(".summaryCam img").waitFor();
      await shot("finish");
      await click("Podziel się swoim Momentem");
      await page.locator(".captured").waitFor();
      await click("Zamknij aparat");
    } else await click("Zamknij aparat");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(engine, width, "OK");
  }
} finally {
  await browser.close();
}
