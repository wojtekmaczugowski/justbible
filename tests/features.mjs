import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.TEST_URL || "http://127.0.0.1:3217/";
try {
  let page = await browser.newPage({ viewport: { width: 393, height: 852 } });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (e) => console.log(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto(base + "admin/?demo");
  await page
    .locator("input[type=file]")
    .setInputFiles("supabase/bible.example.json");
  await page.getByText("Struktura testowa", { exact: false }).waitFor();
  await page.getByText("Zarządzaj planami czytania").click();
  await page.getByLabel("Nazwa", { exact: true }).fill("Plan testowy");
  await page.getByLabel("Opis", { exact: true }).fill("Opis planu");
  await page.getByPlaceholder("Tytuł dnia").fill("Pierwszy dzień");
  await page.getByPlaceholder("Rozdziały", { exact: false }).fill("J 1");
  await page.getByPlaceholder("Pytanie").fill("Co pamiętasz?");
  await page.getByLabel("Opublikuj", { exact: true }).check();
  await click("Zapisz plan");
  await page.getByText("Zarządzaj planami czytania").click();
  const editor = page.locator("textarea[rows='16']");
  const data = JSON.parse(await editor.inputValue());
  data.name = "Dzień testowy";
  data.parts.Ewangelia = { ref: "J 1, 1", text: "Test Ewangelii" };
  await editor.fill(JSON.stringify(data));
  await click("Zapisz dzień");
  await click("Biblia");
  await click("Plany");
  await page.getByText("Plan testowy", { exact: true }).waitFor();
  await click("Dzisiaj");
  await click("Wszystkie");
  await page.getByText("Test Ewangelii").waitFor();
  await click("Biblia");
  await page.getByText("Księga Rodzaju", { exact: false }).first().click();
  await click("1");
  await page.locator(".verse").click();
  await click("Ulubione");
  await click("Zapisz fragment");
  if (
    await page
      .locator("dialog")
      .getByText(/Mam co najmniej/)
      .count()
  )
    await page.getByText(/Mam co najmniej/).click();
  await click("Profil");
  await click("Zapisane fragmenty");
  await page.getByText("♥ Rdz 1, 1", { exact: false }).waitFor();
  await click("Zamknij");
  await click("Dzisiaj");
  await page.locator(".start").click();
  await click("Modliłem się już dzisiaj");
  await page.getByPlaceholder("Prywatna notatka").fill("Prywatne");
  await click("Zapisz i wybierz odbiorców");
  await page.getByLabel("Asia", { exact: true }).check();
  await page
    .getByPlaceholder("Krótki opis (opcjonalnie)")
    .fill("Publiczne dla Asi");
  await click("Udostępnij (1)");
  await page
    .locator("nav")
    .getByRole("button", { name: "Moments", exact: true })
    .click();
  await click("Znajomi");
  await page.getByText("Publiczne dla Asi").waitFor();
  assert.equal(await page.getByText("Prywatne").count(), 0);
  await click("Cofnij udostępnienie");
  await click("Amen");
  await click("Profil");
  await click("Dane i blokada");
  await page.getByPlaceholder("Nowy PIN", { exact: false }).fill("5832");
  await click("Zapisz PIN");
  await click("Zamknij");
  await click("Kalendarz");
  await page.getByPlaceholder("PIN dziennika").fill("5832");
  await click("Otwórz dziennik");
  await page.getByText("Prywatne").waitFor();
  console.log(
    "Import, czytania, ulubione, udostępnienie, cofnięcie, reakcja, PIN OK",
  );
} finally {
  await browser.close();
}
