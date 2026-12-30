import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import assert from "node:assert/strict";
let latest = false;
const server = createServer(async (req, res) => {
  let p = new URL(req.url, "http://localhost").pathname;
  if (p.endsWith("/")) p += "index.html";
  try {
    let data = await readFile("out" + p);
    res.setHeader(
      "content-type",
      {
        ".webmanifest": "application/manifest+json",
        ".js": "application/javascript",
        ".css": "text/css",
        ".html": "text/html",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
        ".png": "image/png",
        ".woff2": "font/woff2",
      }[extname(p)] || "text/plain",
    );
    if (latest && p === "/index.html")
      data = Buffer.from(
        data
          .toString()
          .replace(
            "<head>",
            '<head><meta name="test-new-version" content="yes">',
          ),
      );
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ channel: "chrome" });
try {
  let page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (e) => console.log(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("http://127.0.0.1:" + server.address().port + "/?demo");
  await page.locator(".welcome").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/welcome.png" });
  for (let i = 0; i < 4; i++) await click("Dalej");
  await click("Utwórz profil lokalny");
  await page.getByLabel("Imię").fill("Anna");
  await page.getByLabel("Nazwa użytkownika").fill("anna");
  await click("Zapisz profil");
  await page.getByText("Mam co najmniej", { exact: false }).click();
  await page.getByText(/dobry, Anna|wieczór, Anna/i).waitFor();
  await click("Powiadomienia");
  await page
    .getByText(
      /Ten podgląd działa lokalnie|Zaloguj się, aby włączyć powiadomienia/,
    )
    .waitFor();
  await click("Zamknij");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto("http://127.0.0.1:" + server.address().port + "/start/");
  await page.locator(".studyBlock .start").waitFor();
  latest = true;
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  await page
    .locator("meta[name=test-new-version]")
    .waitFor({ state: "attached" });
  await page.locator(".studyBlock .start").waitFor();
  console.log("Nowa wersja online i wejście /start/ OK");
  await page.context().setOffline(true);
  await page.reload();
  await page.locator(".start").click();
  await click("Modliłem się już dzisiaj");
  await page.getByPlaceholder("Prywatna notatka").fill("Offline");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("public/192.png");
  await page.locator(".photos .photo img").waitFor();
  await click("Powiększ zdjęcie");
  await click("Zamknij zdjęcie");
  await click("Zapisz w dzienniku");
  await page.locator(".hero").waitFor();
  await page.reload();
  await click("Kalendarz");
  await page.getByText("Offline", { exact: true }).waitFor();
  await page.locator(".photos .photo img").waitFor();
  await page.locator("article .line").first().click();
  await page.getByPlaceholder("Prywatna notatka").fill("Po zmianie");
  await click("Zapisz w dzienniku");
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  await page
    .locator("article")
    .getByText("Po zmianie", { exact: true })
    .waitFor();
  await page.locator("article .line").first().click();
  page.once("dialog", (d) => d.accept());
  await click("Usuń wpis");
  await page.getByText(/Brak wpisów/).waitFor();
  await click("Dzisiaj");
  await page.locator(".start").click();
  await click("Tryb swobodny");
  await page.locator(".timer").click();
  await page.waitForTimeout(1500);
  assert.notEqual(await page.locator(".timer").innerText(), "00:00:00");
  await click("Zakończ modlitwę");
  await click("Zapisz w dzienniku");
  await page.locator(".hero").waitFor();
  await click("Biblia");
  await click("Plany");
  await page.getByText("Pierwsze 7 dni ze Słowem", { exact: true }).click();
  await click("Rozpocznij plan");
  await click("Ukończ dzień");
  await click("Zamknij");
  await page.reload();
  await page.getByText("Kontynuuj · 14%").waitFor();
  await page.goto(
    "http://127.0.0.1:" + server.address().port + "/?screen=calendar",
  );
  await page.getByText("Statystyki", { exact: true }).waitFor();
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
      },
    }),
  );
  await page.goto(
    "http://127.0.0.1:" + server.address().port + "/?screen=camera",
  );
  await page.getByText(/Brak dostępu do aparatu/).waitFor();
  await page.locator(".gallery input").setInputFiles("public/mom-0.webp");
  await page.locator(".captured").waitFor();
  assert(
    await page.getByRole("button", { name: "Udostępnij Moment" }).isDisabled(),
  );
  await click("Zapisz prywatnie");
  await page.locator(".lens").waitFor({ state: "detached" });
  await page.goto(
    "http://127.0.0.1:" + server.address().port + "/?screen=calendar",
  );
  await page.getByText(/Prywatny Moment/).waitFor();
  console.log("Odmowa aparatu, galeria i prywatne archiwum offline OK");
  console.log(
    "Produkcja bez demo, onboarding, offline, foto, CRUD i stoper OK",
  );
} finally {
  await browser.close();
  server.close();
}
