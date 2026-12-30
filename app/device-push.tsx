"use client";
import { useEffect, useState } from "react";
import { db, unwrap } from "../lib/data";
import { useApp } from "./shared";
export function DevicePush() {
  const { repo, uid } = useApp();
  const [busy, B] = useState(false),
    [message, M] = useState(""),
    [key, K] = useState(""),
    [device, D] = useState("");
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const install =
    apple &&
    !matchMedia("(display-mode: standalone)").matches &&
    !(navigator as any).standalone;
  const supported =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  useEffect(() => {
    if (!repo.online || !supported || install) return;
    let active = true;
    async function init() {
      try {
        const value =
          process.env.NEXT_PUBLIC_VAPID_KEY ||
          unwrap(await db!.rpc("push_public_key"));
        if (!value) throw Error();
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) throw Error();
        const sub = await reg.pushManager.getSubscription();
        const row =
          sub &&
          unwrap(
            await db!
              .from("push_subscriptions")
              .select("id")
              .eq("owner", uid)
              .eq("endpoint", sub.endpoint)
              .maybeSingle(),
          );
        if (active) {
          K(value);
          D(row?.id || "");
        }
      } catch {
        if (active)
          M(
            "Konfiguracja push jest niedostępna. Sprawdź połączenie i otwórz ustawienia ponownie.",
          );
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [uid, install, supported, repo.online]);
  async function change(action: string) {
    if (busy || !db) return;
    B(true);
    M("");
    try {
      if (action === "test") {
        const result = await db.rpc("request_push_test", { device });
        if (result.error?.code === "23505")
          return M("Możesz wysłać jeden test na minutę.");
        unwrap(result);
        M("Test czeka na wysyłkę. Zablokuj ekran i odczekaj do minuty.");
        return;
      }
      if (
        action === "enable" &&
        (await Notification.requestPermission()) !== "granted"
      )
        return M(
          "Zezwól na powiadomienia dla Namiotu w ustawieniach urządzenia.",
        );
      const reg = await navigator.serviceWorker.ready;
      const prior = await reg.pushManager.getSubscription();
      if (action === "disable") {
        unwrap(
          await db
            .from("push_subscriptions")
            .delete()
            .eq("owner", uid)
            .eq("id", device),
        );
        D("");
        await prior?.unsubscribe();
        M("Powiadomienia wyłączone na tym urządzeniu.");
        return;
      }
      const sub =
        prior ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        }));
      const row = unwrap(
        await db
          .from("push_subscriptions")
          .upsert(
            { owner: uid, subscription: sub.toJSON(), endpoint: sub.endpoint },
            { onConflict: "endpoint" },
          )
          .select("id")
          .single(),
      );
      D(row!.id);
      M("Urządzenie zarejestrowane. Wyślij test, aby sprawdzić dostarczenie.");
    } catch {
      M(
        "Nie udało się wykonać tej czynności. Sprawdź połączenie i uprawnienia do powiadomień.",
      );
    } finally {
      B(false);
    }
  }
  return (
    <section className="card stack">
      <strong>Powiadomienia na tym urządzeniu</strong>
      {install ? (
        <p>
          W Safari wybierz Udostępnij → Dodaj do ekranu początkowego. Uruchom
          Namiot z nowej ikony, zaloguj się i wróć tutaj.
        </p>
      ) : !repo.online ? (
        <p>
          {db
            ? "Zaloguj się, aby włączyć powiadomienia."
            : "Ten podgląd działa lokalnie. Push wymaga połączenia z serwerem."}
        </p>
      ) : !supported ? (
        <p>
          Ta przeglądarka nie obsługuje push. Na iPhonie otwórz aplikację z
          ekranu początkowego.
        </p>
      ) : device ? (
        <>
          <small>Urządzenie zarejestrowane</small>
          <button
            className="primary"
            disabled={busy}
            onClick={() => change("test")}
          >
            Wyślij test na ten telefon
          </button>
          <button disabled={busy} onClick={() => change("disable")}>
            Wyłącz na tym urządzeniu
          </button>
        </>
      ) : (
        <button
          className="primary"
          disabled={!key || busy}
          onClick={() => change("enable")}
        >
          Włącz push na urządzeniu
        </button>
      )}
      {message && <small role="status">{message}</small>}
    </section>
  );
}
