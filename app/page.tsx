"use client";
import { useScrollReveal } from "./reveal";
import { MemoryLink } from "./memories";
import { dailyWord } from "../lib/widgets";
import { LayoutLink, HomeSections } from "./widgets";
import { Plans } from "./plans";
import { IntentLink } from "./intentions";
import { useEffect, useState, useRef } from "react";
import {
  House,
  BookOpen,
  Camera,
  Images,
  CalendarDays,
  Bell,
  Bookmark,
  Share,
  Check,
  Sun,
  BookOpenText,
  ChevronRight,
  Flame,
  Settings2,
} from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { db, dev, local, empty, Repo, id } from "../lib/data";
import { day, dateLabel, shift, stats, Row, zone } from "../lib/core";
import { C, useApp, Logo, Icon, Line, Sheet, Photo, share } from "./shared";
import { Journal, Prayer, Editor } from "./journal";
import { Bible, Passage, Admin } from "./word";
import { Lens } from "./camera";
import { MomentRail, MomentCard } from "./moments";
import "./moments.css";
import { Friends, Social, Feed } from "./social";
import { Tabs, Remembered } from "./community";
import { Account, Welcome } from "./account";
const tabs = ["Dzisiaj", "Biblia", "Aparat", "Moments", "Kalendarz"],
  icons = [House, BookOpen, Camera, Images, CalendarDays];
export default function App() {
  const [lens, setLens] = useState<Row | null>(null);
  const camera = (r: Row = {}) => setLens({ ...r, key: id() });
  const [repo, R] = useState<Repo>(),
    [d, D] = useState(empty),
    [page, P] = useState("Dzisiaj"),
    [dialog, O] = useState<Row>({}),
    [toast, T] = useState(""),
    [status, S] = useState(""),
    [today, A] = useState(day()),
    [session, B] = useState<Row>({}),
    [ready, F] = useState(false),
    [admin, M] = useState(false);
  useScrollReveal(ready, page);
  const pending = useRef(() => {}),
    timeout = useRef<any>(0);
  useEffect(() => {
    let live = true,
      r: Repo;
    const init = async () => {
      let u = (await db?.auth.getSession())?.data.session?.user;
      if (!live) return;
      r = new Repo(u?.id || local, D, S);
      R(r);
      let params = new URLSearchParams(location.search);
      if (params.get("group")) localStorage.groupCode = params.get("group");
      if (params.get("invite")) localStorage.invite = params.get("invite");
      const demo = dev && !u && params.has("demo");
      if (demo) {
        localStorage.welcome = "1";
        r.key = "demo";
      }
      await r.load(demo);
      if (!live) return;
      M(u?.app_metadata?.role === "admin" || demo);
      P(
        location.pathname.startsWith("/admin")
          ? "Administrator"
          : !localStorage.welcome && !u
            ? "Witaj"
            : localStorage.invite || localStorage.groupCode
              ? "Znajomi"
              : "Dzisiaj",
      );
      const screen = params.get("screen") || "";
      const screens: Record<string, string> = {
        word: "Dzisiaj",
        calendar: "Kalendarz",
        bible: "Biblia",
        alarms: "Dzisiaj",
        friends: "Znajomi",
        moments: "Moments",
        camera: "Dzisiaj",
        readings: "Czytania",
        prayer: "Namiot",
        plans: "Plany",
      };
      if (
        Object.hasOwn(screens, screen) &&
        !location.pathname.startsWith("/admin")
      ) {
        if (screen === "alarms") O({ title: "Powiadomienia" });
        if (screen === "camera") camera();
        if (screen === "prayer" && !r.data.user_consents[0]?.active) {
          P("Dzisiaj");
          pending.current = () => P("Namiot");
          O({ title: "Prywatność" });
        } else P(screens[screen]);
      }
      if (u && !r.data.user_consents.length) O({ title: "Prywatność" });
      else if (u && !r.data.profiles.length) O({ title: "Edytuj profil" });
      setTimeout(() => F(true), 500);
    };
    init().catch(() => S("Nie można otworzyć pamięci urządzenia."));
    let tick = setInterval(() => {
      A(day());
      void r?.sync();
    }, 60000);
    const refresh = () => {
      A(day());
      void r?.sync();
    };
    const foreground = () => {
      if (!document.hidden) A(day());
    };
    document.addEventListener("visibilitychange", foreground);
    window.addEventListener("online", refresh);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {});
    return () => {
      live = false;
      clearInterval(tick);
      document.removeEventListener("visibilitychange", foreground);
      window.removeEventListener("online", refresh);
    };
  }, []);
  if (!repo || !ready)
    return (
      <div className="splash">
        <Logo />
        <strong>NAMIOT SPOTKANIA</strong>
        <small>{status}</small>
      </div>
    );
  let uid = repo.uid,
    me = d.profiles.find((p) => p.owner === uid) || {},
    prefs = d.user_settings[0] || {},
    stat = stats(d.prayer_sessions, today);
  function notify(s: string) {
    T(s);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => T(""), 3300);
  }
  function open(title: string, r: Row = {}) {
    if (title) T("");
    if (!title && dialog.title === "Prywatność") pending.current = () => {};
    O({ ...r, title });
  }
  function go(s: string) {
    P(s);
    open("");
    window.scrollTo(0, 0);
  }
  function guard(fn: () => void) {
    if (d.user_consents[0]?.active) fn();
    else {
      pending.current = fn;
      open("Prywatność");
    }
  }
  function pray(r: Row = {}) {
    guard(() => {
      B({ ref: r.ref, text: r.text, key: id() });
      go("Namiot");
    });
  }
  const save = repo.change.bind(repo);
  const settings = (r: Row) =>
    void save("user_settings", { ...repo.data.user_settings[0], ...r });
  const full = ["Witaj", "Namiot"].includes(page),
    label = dialog.title;
  const nav = tabs.map((t, i) => {
    const I = icons[i];
    return (
      <button
        className={t === "Aparat" ? "cameraNav" : ""}
        aria-label={t}
        key={t}
        aria-current={
          page === t ||
          (t === "Moments" && page === "Znajomi") ||
          (t === "Biblia" && ["Plany", "Czytania"].includes(page))
            ? "page"
            : undefined
        }
        onClick={() => (t === "Aparat" ? camera() : go(t))}
      >
        {(page === t ||
          (t === "Moments" && page === "Znajomi") ||
          (t === "Biblia" && ["Plany", "Czytania"].includes(page))) && (
          <motion.i layoutId="active" />
        )}
        <I />
        <span>{t}</span>
      </button>
    );
  });
  return (
    <MotionConfig reducedMotion="user">
      <C.Provider
        value={{
          lensOpen: !!lens,
          camera,
          repo,
          d,
          uid,
          today,
          me,
          prefs,
          stat,
          open,
          go,
          notify,
          save,
          settings,
          dialog,
          pray,
          guard,
        }}
      >
        {!full && (
          <nav>
            <div className="brand">
              <Logo />
              NAMIOT
              <br />
              SPOTKANIA
            </div>
            {nav}
            <div className="bottom">
              <button onClick={() => open("Profil")}>
                <Settings2 />
                Ustawienia
              </button>
            </div>
          </nav>
        )}
        <main className={full ? "full" : ""}>
          {status && (
            <button className="notice" onClick={() => repo.sync()}>
              {status}
            </button>
          )}
          {!full && (
            <header>
              <div>
                <div className="date">{dateLabel(today)}</div>
                <h1>
                  {page === "Dzisiaj"
                    ? (Number(
                        new Date().toLocaleString("pl", {
                          hour: "2-digit",
                          timeZone: zone,
                          hourCycle: "h23",
                        }),
                      ) >= 18
                        ? "Dobry wieczór"
                        : "Dzień dobry") + (me.name ? ", " + me.name : "")
                    : page === "Znajomi"
                      ? "Moments"
                      : page}
                </h1>
              </div>
              <div className="flex">
                <Icon
                  title="Powiadomienia"
                  onClick={() => open("Powiadomienia")}
                >
                  <Bell />
                  {d.notifications.length > 0 && <b className="dot" />}
                </Icon>
                <button aria-label="Profil" onClick={() => open("Profil")}>
                  <Photo src={me.avatar} avatar />
                </button>
              </div>
            </header>
          )}
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
          >
            {page === "Witaj" ? (
              <Welcome />
            ) : page === "Dzisiaj" ? (
              <Home />
            ) : page === "Namiot" ? (
              <Prayer key={session.key} start={session} />
            ) : page === "Kalendarz" ? (
              <Journal />
            ) : page === "Znajomi" || page === "Moments" ? (
              <Friends people={page === "Znajomi"} />
            ) : page === "Administrator" ? (
              admin ? (
                <Admin />
              ) : (
                <p>
                  Panel wymaga zalogowania na konto administratora.{" "}
                  <button onClick={() => open("Logowanie")}>Zaloguj się</button>
                </p>
              )
            ) : (
              <>
                <Tabs
                  value={page === "Biblia" ? 0 : page === "Czytania" ? 1 : 2}
                  labels={["Pismo Święte", "Czytania dnia", "Plany"]}
                  set={(i) => go(["Biblia", "Czytania", "Plany"][i])}
                />
                {page === "Plany" ? (
                  <Plans />
                ) : (
                  <Bible readings={page === "Czytania"} />
                )}
              </>
            )}
          </motion.div>
        </main>
        {label && (
          <Sheet key={label}>
            {dialog.View ? (
              <dialog.View />
            ) : label === "Zdjęcie" ? (
              <motion.img
                initial={{ scale: 0.85 }}
                animate={{ scale: 1 }}
                src={dialog.src}
                alt="Zdjęcie"
              />
            ) : ["Nowy wpis", "Edytuj wpis", "Namiot ukończony"].includes(
                label,
              ) ? (
              <Editor />
            ) : label === "Fragment" ? (
              <Passage />
            ) : [
                "Udostępnij",
                "Dodaj znajomych",
                "Relacja",
                "Zaproś znajomych",
              ].includes(label) ? (
              <Social />
            ) : (
              <Account
                consent={() => {
                  const cb = pending.current;
                  open("");
                  cb();
                  pending.current = () => {};
                }}
              />
            )}{" "}
            {toast && <p role="status">{toast}</p>}
          </Sheet>
        )}
        {toast && !label && (
          <div role="status" className="toast">
            {toast}
          </div>
        )}
        {lens && (
          <Lens key={lens.key} request={lens} close={() => setLens(null)} />
        )}
      </C.Provider>
    </MotionConfig>
  );
}
function Home() {
  let { today, stat, go, pray, guard, d, save, notify } = useApp();
  const word = dailyWord(d, today);
  const { text, ref } = word,
    mark = d.bible_bookmarks.find((r) => !r.history && r.ref === ref),
    done = stat.days.includes(today);
  return (
    <>
      <MomentRail />
      <div className="todayPair">
        <div className="studyBlock">
          <MomentCard />
          <button className="primary start" onClick={() => pray()}>
            <Logo />
            <span>
              Rozpocznij Bible Study
              {done && (
                <small>
                  <Check size={14} />
                  Dzisiejsza modlitwa ukończona
                </small>
              )}
            </span>
            <ChevronRight className="startArrow" aria-hidden="true" />
          </button>
        </div>
        <div className="wordBlock">
          <article className="hero">
            <div className="between">
              <strong>
                <Sun size={17} />
                Słowo dnia
              </strong>
              <div className="flex">
                <Icon
                  title={mark ? "Usuń zakładkę" : "Zapisz fragment"}
                  onClick={() =>
                    guard(() => {
                      save(
                        "bible_bookmarks",
                        mark || {
                          ref,
                          text,
                          favorite: true,
                          events: [Date.now()],
                          share: word.share,
                        },
                        !!mark,
                      );
                      notify(mark ? "Usunięto zakładkę" : "Zapisano fragment");
                    })
                  }
                >
                  <Bookmark fill={mark ? "currentColor" : "none"} />
                </Icon>
                {word.share && (
                  <Icon
                    title="Udostępnij słowo"
                    onClick={() => share(text + " — " + ref, notify)}
                  >
                    <Share />
                  </Icon>
                )}
              </div>
            </div>
            <blockquote>{text}</blockquote>
            <div className="ref">
              {ref}
              {word.paraphrase && <small>Parafraza</small>}
            </div>
          </article>
        </div>
      </div>
      <HomeSections>
        <div className="grid">
          <section className="card">
            <button className="between wide" onClick={() => go("Kalendarz")}>
              <strong>Regularność</strong>
              <ChevronRight />
            </button>
            <div className="count">
              <Flame />
              <motion.b
                key={stat.current}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {stat.current}
              </motion.b>
              {stat.current === 1 ? "dzień" : "dni"} z rzędu
            </div>
            <div className="week">
              {Array.from({ length: 7 }, (_, i) => shift(today, i - 6)).map(
                (k) => (
                  <button
                    key={k}
                    className={k === today ? "now" : ""}
                    onClick={() => go("Kalendarz")}
                  >
                    <span className={stat.days.includes(k) ? "yes" : ""}>
                      {stat.days.includes(k) ? (
                        <Check size={16} />
                      ) : (
                        Number(k.slice(-2))
                      )}
                    </span>
                    {dateLabel(k, { weekday: "short" }).replace(".", "")}
                  </button>
                ),
              )}
            </div>
          </section>
          <section className="card">
            <div className="between">
              <strong>Czytania na dziś</strong>
              <button className="gold" onClick={() => go("Czytania")}>
                Wszystkie
              </button>
            </div>
            {["Pierwsze czytanie", "Psalm", "Ewangelia"].map((s, i) => (
              <Line
                key={s}
                icon={i === 2 ? <BookOpen /> : <BookOpenText />}
                title={s}
                click={() => {
                  sessionStorage.part = s;
                  go("Czytania");
                }}
              />
            ))}
          </section>
        </div>
        <Plans compact />
        <section className="card extras">
          <IntentLink />
        </section>
        <section className="card extras">
          <MemoryLink home />
        </section>
        <Remembered />
        <>
          <div className="between activityHeading">
            <h2>Aktywność znajomych</h2>
            <button className="gold" onClick={() => go("Znajomi")}>
              Znajomi
            </button>
          </div>
          <Feed compact />
        </>
      </HomeSections>
      <LayoutLink />
    </>
  );
}
