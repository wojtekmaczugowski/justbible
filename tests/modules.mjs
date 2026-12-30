import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.TEST_URL || "http://127.0.0.1:3217/";
const n = Number(process.argv[2] || 0);
try {
  for (const stage of n ? [n] : [1, 2, 3, 4, 5, 6, 7]) {
    const page = await browser.newPage({
      viewport: {
        width: +process.env.WIDTH || 375,
        height: +process.env.HEIGHT || 812,
      },
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    const click = (name) =>
        page.getByRole("button", { name, exact: true }).first().click(),
      txt = (s) => page.getByText(s, { exact: true }).first(),
      field = (s) => page.getByPlaceholder(s, { exact: true });
    await page.goto(base + "?demo");
    await page.locator(".hero").waitFor();
    await page.locator(".start").click();
    if (await page.locator("dialog[open]").count())
      await page.getByText(/Mam co najmniej/).click();
    await click("Wyjdź");
    const shot = async () => {
      await page.waitForTimeout(980);
      assert(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open]"),
          ].every((e) => e.scrollWidth <= e.clientWidth + 1),
        ),
      );
      await page.screenshot({
        path:
          "test-results/module" + stage + (process.env.WIDTH || "") + ".png",
      });
    };
    if (stage === 1) {
      await txt("Ktoś o Tobie pamięta").click();
      await click("Dziękuję");
      await click("Zamknij");
      await page
        .locator("nav")
        .getByRole("button", { name: "Moments", exact: true })
        .click();
      await click("Znajomi");
      await click("Modlę się za Ciebie");
      await shot();
      await click("Wyślij");
      await click("Gotowe");
      await page.reload();
      await page
        .locator("nav")
        .getByRole("button", { name: "Moments", exact: true })
        .click();
      await click("Znajomi");
      await txt("Pamiętasz dziś w modlitwie").waitFor();
    }
    if (stage === 2) {
      await page.getByText(/Twoje intencje na dziś/).click();
      await click("Dodaj intencję");
      await field("Tytuł intencji").fill("Pokój");
      await shot();
      await click("Zapisz intencję");
      await page.getByText(/Pokój/).click();
      await click("Oznacz jako wysłuchaną");
      await click("Potwierdź wysłuchanie");
      await click("Gotowe");
      await page.getByText(/Pokój/).waitFor();
    }
    if (stage === 3) {
      await page
        .locator("nav")
        .getByRole("button", { name: "Moments", exact: true })
        .click();
      await click("Znajomi");
      await click("Grupy");
      await click("Utwórz grupę");
      await field("Nazwa grupy").fill("Przystań");
      await click("Zapisz grupę");
      await txt("Udział, członkowie i powiadomienia").click();
      await page.getByLabel("Biorę udział we wspólnej serii").check();
      await shot();
      await field("Napisz coś dla grupy").fill("Witajcie");
      await click("Opublikuj w grupie");
      await txt("Witajcie").waitFor();
      await click("Amen · 0");
      await txt("Amen · 1").waitFor();
    }
    if (stage === 4) {
      await click("Biblia");
      await click("Plany");
      await shot();
      await txt("Pierwsze 7 dni ze Słowem").click();
      await click("Rozpocznij plan");
      await field("Prywatna refleksja").fill("Notatka");
      await click("Ukończ dzień");
      await click("Zamknij");
      await page.reload();
      await txt("Kontynuuj · 14%").click();
      await click("Ps 23");
      await txt("Ps 23").waitFor();
    }
    if (stage === 5) {
      await txt("Wróć do tego spotkania").click();
      await click("Ważne");
      await field("Jak dzisiaj odczytujesz te słowa?").fill("Dzisiaj");
      await click("Zapisz odpowiedź");
      await page.locator("dialog article p").waitFor();
      await shot();
      await page.reload();
      await click("Profil");
      await txt("Najważniejsze momenty").click();
      await page.locator("dialog .line").first().click();
      await page.locator("dialog article p").waitFor();
    }
    if (stage === 6) {
      await click("Kalendarz");
      await page
        .getByText(/Twój rok z Bogiem/)
        .first()
        .click();
      await click("Następna plansza");
      await click("Pauza");
      await shot();
      await click("Udostępnij");
      await page.locator(".storyPreview").waitFor();
      assert.deepEqual(
        await page
          .locator(".storyPreview")
          .evaluate((img) => [img.naturalWidth, img.naturalHeight]),
        [1080, 1920],
      );
      await page
        .locator(".storyPreview")
        .screenshot({ path: "test-results/story.png" });
    }
    if (stage === 7) {
      await click("Profil");
      await txt("Widżety").click();
      await click("Mały");
      await shot();
      await click("Duży");
      await click("Zamknij");
      await click("Dostosuj ekran");
      await click("W górę · Intencje");
      await page.getByLabel("Intencje", { exact: true }).click();
      await click("Zamknij");
      await page.reload();
      await page.locator(".hero").waitFor();
      assert.equal(await page.getByText("Twoje intencje na dziś").count(), 0);
    }
    // stages
    assert.deepEqual(errors, []);
    await page.close();
    console.log(stage, "OK");
  }
} finally {
  await browser.close();
}
