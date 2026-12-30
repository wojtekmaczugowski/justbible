"use client";

import { DevicePush } from "./device-push";
import { WelcomePhotos, MomentSettings } from "./moments";
import { WidgetLink, LayoutLink } from "./widgets";
import { MemoryLink } from "./memories";
import { MyPlans } from "./plans";
import { IntentLink } from "./intentions";
import { useState } from "react";

import { motion } from "motion/react";
import { BookOpen, CalendarDays, Bell, Users, LockKeyhole } from "lucide-react";
import { useApp, Logo, Files, Photo, Line, swipe } from "./shared";
import { db, dev, id, unwrap } from "../lib/data";
import { Row } from "../lib/core";
export async function pinHash(pin: string, salt: string) {
  let k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.deriveBits(
          {
            name: "PBKDF2",
            salt: new TextEncoder().encode(salt),
            iterations: 600000,
            hash: "SHA-256",
          },
          k,
          256,
        ),
      ),
    ),
  );
}
export function Welcome() {
  let [i, I] = useState(0),
    { open, go } = useApp();
  let titles = [
    "Znajdź chwilę dla Boga.",
    "Odkrywaj Słowo każdego dnia.",
    "Faith is better together.",
    "Buduj regularność razem z przyjaciółmi.",
    "Twoja historia spotkań z Bogiem.",
  ];
  return (
    <div
      className={i === 2 ? "welcome momentIntro" : "welcome"}
      {...swipe((n) => I(Math.min(4, Math.max(0, i + n))))}
    >
      <div className="brand">
        <Logo />
        NAMIOT SPOTKANIA
      </div>
      {i === 2 && <WelcomePhotos />}
      <div className="stack">
        <motion.h1
          key={i}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {titles[i]}
        </motion.h1>
        {i === 2 && (
          <p>
            Dziel się swoją codziennością z Bogiem i przeżywaj ją razem z
            przyjaciółmi.
          </p>
        )}
        <div className="steps">
          {titles.map((t, j) => (
            <button
              key={j}
              aria-label={t}
              aria-current={j === i}
              onClick={() => I(j)}
            />
          ))}
        </div>
        <button
          className="primary"
          onClick={() =>
            i < 4 ? I(i + 1) : open(db ? "Logowanie" : "Edytuj profil")
          }
        >
          {i < 4
            ? "Dalej"
            : db
              ? "Załóż konto lub zaloguj się"
              : "Utwórz profil lokalny"}
        </button>
        <button
          onClick={() => {
            localStorage.welcome = "1";
            go("Dzisiaj");
          }}
        >
          Pomiń i korzystaj lokalnie
        </button>
        {db && i === 4 && (
          <button onClick={() => open("Edytuj profil")}>
            Utwórz profil lokalny
          </button>
        )}
        {db && i < 4 && (
          <button onClick={() => open("Logowanie")}>Zaloguj się</button>
        )}
        {dev && <a href="/?demo">Uruchom demo</a>}
      </div>
    </div>
  );
}
export const types = [
  "Codzienne przypomnienie",
  "Zaproszenia do znajomych",
  "Zaproszenia do wspólnej serii",
  "Modlitwa znajomego",
  "Wspólne osiągnięcia",
  "Reakcje",
];
export function Account({ consent }: { consent: () => void }) {
  const {
    dialog,
    me,
    open,
    go,
    d,
    uid,
    repo,
    settings,
    prefs,
    stat,
    notify,
    save,
    guard,
    today,
  } = useApp();
  const [profile, P] = useState<Row>({ ...me }),
    [email, E] = useState(""),
    [password, setPassword] = useState(""),
    [signup, setSignup] = useState(false),
    [pin, H] = useState(""),
    [old, V] = useState(""),
    [hour, W] = useState(prefs.hour || "");
  const title = dialog.title;
  async function auth(provider?: "google" | "apple") {
    if (!db) return;
    let redirectTo = location.origin + "/";
    let r = provider
      ? await db.auth.signInWithOAuth({ provider, options: { redirectTo } })
      : await db.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectTo },
        });
    notify(
      r.error
        ? "Logowanie nie powiodło się. Sprawdź dane i konfigurację."
        : "Sprawdź pocztę i otwórz link na tym urządzeniu.",
    );
  }
  async function erase(remove: boolean) {
    if (
      !remove &&
      repo.queue.length &&
      !confirm("Niezsynchronizowane zmiany zostaną utracone. Wylogować się?")
    )
      return;
    if (
      remove &&
      !confirm("Usunąć konto i wszystkie dane? Operacji nie można cofnąć.")
    )
      return;
    try {
      if (repo.online && remove) {
        const bucket = db!.storage.from("images");
        for (;;) {
          const files = unwrap(await bucket.list(uid, { limit: 100 })) || [];
          if (!files.length) break;
          unwrap(await bucket.remove(files.map((f) => uid + "/" + f.name)));
        }
        unwrap(
          await db!.functions.invoke("moment-image", { body: { erase: true } }),
        );
        unwrap(await db!.rpc("delete_me"));
      }
      if (repo.online && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager?.getSubscription();
        if (sub) {
          if (!remove)
            await db!
              .from("push_subscriptions")
              .delete()
              .eq("endpoint", sub.endpoint);
          await sub.unsubscribe();
        }
      }
      if (repo.online) await db!.auth.signOut({ scope: "local" });
      await repo.reset();
      localStorage.removeItem("welcome");
      localStorage.removeItem("invite");
      location.replace("/");
    } catch {
      notify("Nie udało się usunąć danych. Spróbuj ponownie online.");
    }
  }
  if (title === "Logowanie")
    return (
      <div className="stack">
        {db ? (
          <>
            <details open>
              <summary>Logowanie przez e-mail</summary>
              <small>
                Wysyłka linków aktywacyjnych jest obecnie ograniczona do zespołu
                projektu Supabase.
              </small>
              {process.env.NEXT_PUBLIC_OAUTH_ENABLED === "true" && (
                <>
                  <button className="secondary" onClick={() => auth("apple")}>
                    Kontynuuj z Apple
                  </button>
                  <button className="secondary" onClick={() => auth("google")}>
                    Kontynuuj z Google
                  </button>
                </>
              )}
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!password) {
                    void auth();
                    return;
                  }
                  const work = signup
                    ? db!.auth.signUp({
                        email,
                        password,
                        options: { emailRedirectTo: location.origin + "/" },
                      })
                    : db!.auth.signInWithPassword({ email, password });
                  void work.then(({ data, error }) => {
                    if (error)
                      return notify(
                        "Sprawdź dane logowania i potwierdzenie adresu e-mail.",
                      );
                    if (data.session) location.replace("/");
                    else
                      notify(
                        "Potwierdź adres e-mail, a potem zaloguj się hasłem w aplikacji.",
                      );
                  });
                }}
              >
                <input
                  type="email"
                  placeholder="Adres e-mail"
                  required
                  onChange={(e) => E(e.target.value)}
                />
                <input
                  type="password"
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={8}
                  required={signup}
                  placeholder={
                    signup
                      ? "Hasło · minimum 8 znaków"
                      : "Hasło lub pozostaw puste dla linku"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button className="primary">
                  {signup
                    ? "Utwórz konto"
                    : password
                      ? "Zaloguj się"
                      : "Wyślij link do logowania"}
                </button>
                <button type="button" onClick={() => setSignup(!signup)}>
                  {signup ? "Mam już konto" : "Załóż konto z hasłem"}
                </button>
                <small>
                  Na iPhonie możesz potwierdzić e-mail w Safari, a następnie
                  zalogować się hasłem z ikony aplikacji.
                </small>
              </form>
            </details>
            <small>
              Dane lokalne pozostają w oddzielnym profilu na tym urządzeniu.
            </small>
          </>
        ) : (
          <p>
            Logowanie wymaga skonfigurowania Supabase. Możesz korzystać z
            profilu lokalnego.
          </p>
        )}
      </div>
    );
  if (title === "Prywatność")
    return (
      <div className="stack">
        <p>
          Modlitwy, zdjęcia i wpisy mogą ujawniać Twoje przekonania religijne.{" "}
          {repo.online
            ? "Zapiszemy je na tym urządzeniu i na Twoim koncie Supabase. Imię, identyfikator i awatar są widoczne dla zalogowanych."
            : "Dane pozostaną w tej przeglądarce. Wyczyszczenie jej pamięci usunie wpisy."}{" "}
          Dziennik jest prywatny. Wspólna seria ujawnia drugiej osobie fakt
          modlitwy. Możesz wycofać zgodę i usunąć dane w profilu.
        </p>
        {d.user_consents[0]?.active ? (
          <button className="danger" onClick={() => erase(true)}>
            Wycofaj zgodę i usuń dane
          </button>
        ) : (
          <>
            <button
              className="primary"
              onClick={async () => {
                await save("user_consents", {
                  active: true,
                  version: "1",
                  accepted: new Date().toISOString(),
                });
                consent();
                if (repo.online && !me.name) open("Edytuj profil");
              }}
            >
              Mam co najmniej 16 lat i wyrażam zgodę na przetwarzanie tych
              danych
            </button>
            <button onClick={() => open("")}>Teraz nie</button>
          </>
        )}
      </div>
    );
  if (title === "Edytuj profil")
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          guard(async () => {
            if (repo.online) {
              let result = await db!
                .from("profiles")
                .select("owner")
                .eq("handle", profile.handle)
                .neq("owner", uid);
              if (result.error || result.data.length) {
                notify("Nazwa zajęta lub brak połączenia.");
                return;
              }
            }
            await save("profiles", { joined: today, ...profile });
            settings({ hour });
            localStorage.welcome = "1";
            go("Dzisiaj");
            notify("Zapisano profil");
          });
        }}
      >
        <Photo src={profile.avatar} avatar />
        <Files single add={(p) => P({ ...profile, avatar: p[0] })} />
        <label>
          Imię
          <input
            maxLength={30}
            required
            pattern=".*\S.*"
            value={profile.name || ""}
            onChange={(e) => P({ ...profile, name: e.target.value })}
          />
        </label>
        <label>
          Nazwa użytkownika
          <input
            required
            pattern="[a-z0-9_]{3,24}"
            title="3–24 małe litery łacińskie, cyfry lub _"
            value={profile.handle || ""}
            onChange={(e) =>
              P({ ...profile, handle: e.target.value.toLowerCase() })
            }
          />
        </label>
        <label>
          Przypomnienie (opcjonalne)
          <input type="time" value={hour} onChange={(e) => W(e.target.value)} />
        </label>
        <button className="primary">Zapisz profil</button>
      </form>
    );
  if (title === "Powiadomienia")
    return (
      <div className="stack">
        <DevicePush />
        <MomentSettings />
        {d.notifications.length ? (
          d.notifications.map((r) => <p key={r.id}>{r.body}</p>)
        ) : (
          <p>Nie masz nowych powiadomień.</p>
        )}
        <label>
          Godzina w Polsce
          <input
            type="time"
            value={prefs.hour || ""}
            onChange={(e) => settings({ hour: e.target.value })}
          />
        </label>
        {[
          ...types,
          "Dyskretna treść",
          "Modlitwa za przyjaciela",
          "Intencje",
          "Grupy",
          "Plany czytania",
          "BibleYet?",
          "Aktywność Moments",
        ].map((s, i) => (
          <label className="between" key={s}>
            {s}
            <input
              type="checkbox"
              checked={prefs.flags?.[i] ?? true}
              onChange={(e) =>
                settings({ flags: { ...prefs.flags, [i]: e.target.checked } })
              }
            />
          </label>
        ))}
      </div>
    );
  if (title === "Zapisane fragmenty")
    return (
      <>
        {d.bible_bookmarks
          .filter((r) => !r.history)
          .map((r) => (
            <Line
              key={r.id}
              title={(r.favorite ? "♥ " : "") + r.ref}
              sub={r.note || r.text}
              click={() => open("Fragment", { item: r })}
            />
          ))}
        {!d.bible_bookmarks.some((r) => !r.history) && (
          <p>Tu pojawią się Twoje zakładki i ulubione wersety.</p>
        )}
      </>
    );
  if (title === "Dane i blokada")
    return (
      <div className="stack">
        <p>
          PIN blokuje widok dziennika na tym urządzeniu. Nie szyfruje danych w
          pamięci przeglądarki.
        </p>
        {prefs.pin && (
          <input
            type="password"
            placeholder="Obecny PIN"
            onChange={(e) => V(e.target.value)}
          />
        )}
        <input
          type="password"
          inputMode="numeric"
          placeholder="Nowy PIN (4–8 cyfr)"
          onChange={(e) => H(e.target.value)}
        />
        <button
          className="secondary"
          onClick={async () => {
            if (prefs.pin && (await pinHash(old, prefs.salt)) !== prefs.pin)
              return notify("Błędny PIN");
            if (pin && !/^\d{4,8}$/.test(pin))
              return notify("Wpisz od 4 do 8 cyfr");
            let salt = id();
            settings({ salt, pin: pin ? await pinHash(pin, salt) : null });
            notify("Zapisano ustawienia");
          }}
        >
          {!pin && prefs.pin ? "Wyłącz PIN" : "Zapisz PIN"}
        </button>
        <button
          className="secondary"
          onClick={async () => {
            if (prefs.pin && (await pinHash(old, prefs.salt)) !== prefs.pin)
              return notify("Podaj obecny PIN");
            let a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob(
                [
                  JSON.stringify(
                    {
                      profil: me,
                      wpisy: d.prayer_sessions,
                      moments: d.moment_archive,
                      odpowiedzi: d.memory_reflections,
                      intencje: d.prayer_intentions.filter(
                        (x) => x.owner === uid,
                      ),
                      swiadectwa: d.intention_testimonies,
                      plany: d.reading_plan_enrollments,
                      postep: d.reading_plan_progress,
                      fragmenty: d.bible_bookmarks,
                      zgody: d.user_consents,
                      posty: d.shared_posts.filter((r) => r.owner === uid),
                    },
                    null,
                    2,
                  ),
                ],
                { type: "application/json" },
              ),
            );
            a.download = "namiot-" + today + ".json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          Eksportuj dane i notatki JSON
        </button>
        <button className="danger" onClick={() => erase(true)}>
          Usuń {repo.online ? "konto" : "dane lokalne"}
        </button>
      </div>
    );
  return (
    <div className="stack">
      <div className="flex">
        <Photo src={me.avatar} avatar />
        <div>
          {me.name || "Profil lokalny"}
          <small>
            {me.handle && "@" + me.handle} {me.joined && " · od " + me.joined}
          </small>
        </div>
      </div>
      <small>
        {stat.days.length} dni modlitwy · Najdłuższa seria — {stat.best}
      </small>
      <button className="secondary" onClick={() => open("Edytuj profil")}>
        Edytuj profil
      </button>
      <div>
        <IntentLink profile />
        <MyPlans />
        <MemoryLink important />
        <WidgetLink />
        <LayoutLink />
        <Line
          title="Dziennik i statystyki"
          icon={<CalendarDays />}
          click={() => go("Kalendarz")}
        />
        <Line
          title="Zapisane fragmenty"
          icon={<BookOpen />}
          click={() => open("Zapisane fragmenty")}
        />
        <Line
          title="Zaproszenia i kod QR"
          icon={<Users />}
          click={() => open("Dodaj znajomych")}
        />
        <Line
          title="Powiadomienia"
          icon={<Bell />}
          click={() => open("Powiadomienia")}
        />
        <Line
          title="Prywatność"
          icon={<LockKeyhole />}
          click={() => open("Prywatność")}
        />
        <Line title="Dane i blokada" click={() => open("Dane i blokada")} />
      </div>
      {repo.online ? (
        <button onClick={() => erase(false)}>Wyloguj się</button>
      ) : (
        <button onClick={() => open("Logowanie")}>Zaloguj się</button>
      )}
    </div>
  );
}
