"use client";
import { Camera } from "lucide-react";
import { Archive, Achievement } from "./moments";
import { Recaps } from "./story";
import { Memory, MemoryLink } from "./memories";
import { IntentLink } from "./intentions";
import { FriendTools } from "./community";
import { useRef, useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  X,
  Check,
  Plus,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Image as Frame,
  LockKeyhole,
} from "lucide-react";
import {
  Row,
  day,
  shift,
  stats,
  dateLabel,
  duration,
  stages,
  zone,
} from "../lib/core";
import { useApp, Logo, Files, Photo, Line, Icon, swipe } from "./shared";
import { Bible } from "./word";
import { pinHash } from "./account";
const clock = () =>
  new Date().toLocaleTimeString("pl", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
  });
export function Prayer({ start }: { start: Row }) {
  const { go, open, today, camera } = useApp();
  const [step, S] = useState(-2),
    [minutes, M] = useState(0),
    [running, R] = useState(0),
    [elapsed, E] = useState(0),
    [now, N] = useState(Date.now()),
    [entry, U] = useState<Row>({
      ref: start.ref || "",
      text: start.text || "",
    }),
    [reader, B] = useState("");
  useEffect(() => {
    if (!running) return;
    let t = setInterval(() => N(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  let seconds =
    elapsed + (running ? Math.max(0, Math.floor((now - running) / 1000)) : 0);
  function toggle() {
    E(seconds);
    N(Date.now());
    R(running ? 0 : Date.now());
  }
  function finish(quick = false) {
    R(0);
    E(seconds);
    open("Namiot ukończony", {
      entry: {
        ...entry,
        time: clock(),
        day: today,
        seconds: quick ? 0 : seconds,
      },
    });
  }
  if (reader)
    return (
      <div className="wrap">
        <button className="chip" onClick={() => B("")}>
          Wróć do modlitwy
        </button>
        <Bible
          readings={reader === "E"}
          choose={(r) => {
            U({ ...entry, ...r });
            B("");
          }}
        />
      </div>
    );
  return (
    <div className="prayer">
      <div className="between">
        <Icon
          title="Wyjdź"
          onClick={() => {
            if (step === -2 || confirm("Wyjść bez zapisywania modlitwy?"))
              go("Dzisiaj");
          }}
        >
          <X />
        </Icon>
        <Logo />
        <span>{step >= 0 ? step + 1 + " / 7" : ""}</span>
      </div>
      {step === -2 ? (
        <div className="center stack">
          <h1>Namiot Spotkania</h1>
          <FriendTools prayer />
          <IntentLink entry={entry} update={U} />
          {entry.ref && <p>{entry.ref}</p>}
          <label>
            Czas modlitwy w minutach
            <input
              type="number"
              placeholder="Bez limitu"
              min="0"
              max="360"
              onChange={(e) =>
                M(Math.min(360, Math.max(0, Math.floor(+e.target.value))))
              }
            />
          </label>
          <button
            className="primary"
            onClick={() => {
              S(0);
              toggle();
            }}
          >
            Tryb prowadzony
          </button>
          <button
            className="secondary"
            onClick={() => {
              S(-1);
              if (minutes) toggle();
            }}
          >
            Tryb swobodny
          </button>
          <button className="gold" onClick={() => finish(true)}>
            Modliłem się już dzisiaj
          </button>
        </div>
      ) : (
        <>
          <div className="center stack">
            <button className="timer" onClick={toggle}>
              {running ? <Pause /> : <Play />}
              {duration(
                minutes ? Math.max(0, minutes * 60 - seconds) : seconds,
              )}
            </button>
            {!!minutes && seconds >= minutes * 60 && (
              <small>Upłynął wybrany czas</small>
            )}
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h1>{stages[step]?.[0] || "Modlitwa swobodna"}</h1>
              <p className="serif">{stages[step]?.[1]}</p>
            </motion.div>
            {entry.ref && (
              <details open={step === 2 || step === -1}>
                <summary>{entry.ref}</summary>
                <p className="serif">{entry.text}</p>
              </details>
            )}
            <button
              className="chip"
              onClick={() =>
                camera({
                  pick: (src: string) =>
                    U({ ...entry, photos: [...(entry.photos || []), src] }),
                })
              }
            >
              <Camera />
              {entry.photos?.length
                ? "Dodaj kolejne zdjęcie"
                : "Zrób zdjęcie podczas modlitwy"}
            </button>
            <div className="flex">
              <button className="chip" onClick={() => B("B")}>
                Biblia
              </button>
              <button
                className="chip"
                onClick={() => {
                  sessionStorage.part = "Ewangelia";
                  B("E");
                }}
              >
                Ewangelia z dnia
              </button>
            </div>
            <textarea
              placeholder={step === 5 ? "Postanowienie" : "Prywatna notatka"}
              value={entry[step === 5 ? "goal" : "note"] || ""}
              onChange={(e) =>
                U({ ...entry, [step === 5 ? "goal" : "note"]: e.target.value })
              }
            />
            {step >= 0 && step < 6 && (
              <button className="primary" onClick={() => S(step + 1)}>
                Dalej
              </button>
            )}
            {step > 0 && <button onClick={() => S(step - 1)}>Wstecz</button>}
            <button
              className={step < 0 || step === 6 ? "primary" : "gold"}
              onClick={() => finish()}
            >
              Zakończ modlitwę
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function Preview() {
  const { lensOpen } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (lensOpen) return;
    let stream: MediaStream | undefined,
      done = false;
    const stop = () => {
      done = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
    async function start() {
      try {
        if (
          (
            await navigator.permissions.query({
              name: "camera" as PermissionName,
            })
          ).state !== "granted" ||
          done ||
          document.hidden
        )
          return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (done || !video.current) return stop();
        video.current.srcObject = stream;
        await video.current.play();
      } catch {
        stop();
      }
    }
    void start();
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", stop);
    };
  }, [lensOpen]);
  return (
    <>
      <video muted playsInline autoPlay ref={video} />
      <Camera />
      <span>Zrób zdjęcie</span>
    </>
  );
}
export function Editor() {
  const { camera, dialog, save, open, go, today, notify, d } = useApp();
  const [r, U] = useState<Row>(dialog.entry),
    [busy, H] = useState(false);
  const success = dialog.title === "Namiot ukończony";
  async function submit(send = false, moment = false, noPhoto = false) {
    if (busy) return;
    H(true);
    try {
      const row = await save(
        "prayer_sessions",
        noPhoto ? { ...r, photos: [] } : r,
      );
      if (success) go("Dzisiaj");
      open(send ? "Udostępnij" : "", { entry: row });
      if (moment) camera({ entry: row, image: r.photos?.at(-1) });
      else notify("Zapisano w dzienniku");
    } catch {
      notify("Nie udało się zapisać. Sprawdź wolne miejsce.");
    } finally {
      H(false);
    }
  }
  return (
    <div className="stack">
      {success && (
        <>
          <h2 className="serif">Dobrze, że jesteś.</h2>
          <Achievement />
          <button
            className="summaryCam"
            onClick={() =>
              camera({
                pick: (src: string) =>
                  U({ ...r, photos: [...(r.photos || []), src] }),
              })
            }
          >
            {r.photos?.length ? (
              <img src={r.photos.at(-1)} alt="Zdjęcie z modlitwy" />
            ) : (
              <Preview />
            )}
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={() => submit(false, true)}
          >
            <Camera />
            Podziel się swoim Momentem
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => submit()}
          >
            Zapisz prywatnie
          </button>
          <button disabled={busy} onClick={() => submit(false, false, true)}>
            Zakończ bez zdjęcia
          </button>
        </>
      )}
      {success && (
        <div className="success">
          <Check />
          {stats([...d.prayer_sessions, r], today).current} dni z rzędu
        </div>
      )}
      <div>
        {dateLabel(r.day)} · {r.seconds ? duration(r.seconds) : "Bez pomiaru"}
      </div>
      <label>
        Godzina
        <input
          type="time"
          value={r.time}
          onChange={(e) => U({ ...r, time: e.target.value })}
        />
      </label>
      <input
        placeholder="Fragment, np. J 15, 9"
        value={r.ref || ""}
        onChange={(e) => U({ ...r, ref: e.target.value })}
      />
      <textarea
        placeholder="Prywatna notatka"
        value={r.note || ""}
        onChange={(e) => U({ ...r, note: e.target.value })}
      />
      <textarea
        placeholder="Postanowienie"
        value={r.goal || ""}
        onChange={(e) => U({ ...r, goal: e.target.value })}
      />
      <div className="photos">
        {r.photos?.map((s: string, i: number) => (
          <div key={i}>
            <Photo src={s} />
            <button
              onClick={() =>
                U({
                  ...r,
                  photos: r.photos.filter((_: string, j: number) => i !== j),
                })
              }
            >
              Usuń zdjęcie
            </button>
          </div>
        ))}
      </div>
      <Files add={(p) => U({ ...r, photos: [...(r.photos || []), ...p] })} />
      <small>Notatki, postanowienia i zdjęcia są prywatne.</small>
      <button className="primary" disabled={busy} onClick={() => submit()}>
        Zapisz w dzienniku
      </button>
      <button className="secondary" onClick={() => submit(true)}>
        Zapisz i wybierz odbiorców
      </button>
      {r.id && (
        <button
          className="danger"
          onClick={async () => {
            if (
              confirm(
                "Usunąć ten wpis? Udostępnione kopie pozostaną w aktywności.",
              )
            ) {
              await save("prayer_sessions", r, true);
              open("");
            }
          }}
        >
          Usuń wpis
        </button>
      )}
    </div>
  );
}
export function Journal() {
  const { d, today, open, stat, guard, prefs, notify } = useApp();
  let [selected, A] = useState(today),
    [mode, M] = useState(0),
    [unlock, L] = useState(false);
  let month = selected.slice(0, 7),
    year = +selected.slice(0, 4),
    first = month + "-01",
    rows = d.prayer_sessions;
  function move(n: number) {
    let t = new Date(first + "T12:00Z");
    t.setUTCMonth(t.getUTCMonth() + n * (mode === 1 ? 12 : 1));
    A(day(t));
  }
  if (prefs.pin && !unlock)
    return (
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            (await pinHash(
              String(new FormData(e.currentTarget).get("pin")),
              prefs.salt,
            )) === prefs.pin
          )
            L(true);
          else notify("Nieprawidłowy PIN");
        }}
      >
        <LockKeyhole />
        <input
          type="password"
          inputMode="numeric"
          name="pin"
          placeholder="PIN dziennika"
        />
        <button className="primary">Otwórz dziennik</button>
      </form>
    );
  return (
    <>
      <div className="tabs">
        {["Miesiąc", "Rok", "Dziennik"].map((s, i) => (
          <button key={i} aria-pressed={mode === i} onClick={() => M(i)}>
            {s}
          </button>
        ))}
      </div>
      {mode !== 2 && (
        <section className="card" {...swipe(move)}>
          <div className="between">
            <Icon title="Wstecz" onClick={() => move(-1)}>
              <ChevronLeft />
            </Icon>
            <strong>
              {mode
                ? year
                : dateLabel(first, { month: "long", year: "numeric" })}
            </strong>
            <Icon title="Dalej" onClick={() => move(1)}>
              <ChevronRight />
            </Icon>
          </div>
          <motion.div
            key={month + mode}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            className={mode ? "heat" : "month"}
          >
            {!mode && (
              <>
                {" "}
                {["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"].map((s) => (
                  <small key={s}>{s}</small>
                ))}
                {Array.from(
                  { length: (new Date(first).getUTCDay() + 6) % 7 },
                  (_, i) => (
                    <span key={i} />
                  ),
                )}
              </>
            )}
            {Array.from({ length: mode ? 366 : 31 }, (_, i) =>
              shift(mode ? year + "-01-01" : first, i),
            )
              .filter((s) => s.startsWith(mode ? String(year) : month))
              .map((s) => {
                let list = rows.filter((r) => r.day === s);
                return (
                  <button
                    key={s}
                    title={s}
                    aria-label={s}
                    disabled={s > today}
                    className={[
                      list.length ? "yes" : "",
                      s === selected ? "selected" : "",
                      s === today ? "today" : "",
                    ].join(" ")}
                    onClick={() => {
                      A(s);
                      M(0);
                    }}
                  >
                    {!mode && (
                      <>
                        {+s.slice(-2)}
                        {list.some((r) => r.note || r.goal) && <i />}
                        {(list.some((r) => r.photos?.length) ||
                          d.moment_archive.some((x) => x.day === s)) && (
                          <Frame size={10} />
                        )}
                      </>
                    )}
                  </button>
                );
              })}
          </motion.div>
        </section>
      )}
      <div className="between">
        <h2>{mode === 2 ? "Dziennik" : dateLabel(selected)}</h2>
        {selected <= today && (
          <Icon
            title="Dodaj wpis"
            onClick={() =>
              guard(() =>
                open("Nowy wpis", {
                  entry: { day: mode === 2 ? today : selected, time: clock() },
                }),
              )
            }
          >
            <Plus />
          </Icon>
        )}
      </div>
      <Archive date={mode === 2 ? "" : selected} />
      {!d.moment_archive.some((x) => mode === 2 || x.day === selected) &&
        !rows.some((r) => mode === 2 || r.day === selected) && (
          <p>Brak wpisów. Użyj plusa, aby dodać modlitwę.</p>
        )}
      {rows
        .filter((r) => mode === 2 || r.day === selected)
        .sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time))
        .map((r) => (
          <article className="card" key={r.id}>
            <Line
              title={
                (mode === 2 ? r.day + " · " : "") +
                r.time +
                (r.seconds ? " · " + duration(r.seconds) : "")
              }
              sub={r.ref}
              click={() => open("Edytuj wpis", { entry: r })}
            />
            <p>{r.note}</p>
            <button
              className="gold"
              onClick={() =>
                open("Wspomnienie", { entry: r, View: Memory, unlocked: true })
              }
            >
              {r.important ? "★ Najważniejsze momenty" : "☆ Wróć do spotkania"}{" "}
              · {d.memory_reflections.filter((x) => x.session === r.id).length}{" "}
              odp.
            </button>
            {r.goal && <p>Postanowienie — {r.goal}</p>}
            {r.intentions?.length > 0 && (
              <small>
                Intencje ·{" "}
                {r.intentions
                  .map(
                    (k: string) =>
                      d.prayer_intentions.find((x) => x.id === k)?.name,
                  )
                  .filter(Boolean)
                  .join(" · ") || r.intentions.length}
              </small>
            )}
            <div className="photos">
              {r.photos?.map((s: string, i: number) => (
                <Photo src={s} key={i} />
              ))}
            </div>
          </article>
        ))}
      <Recaps month={month} />
      <MemoryLink />
      <MemoryLink important />
      <h2>Statystyki</h2>
      <section className="card">
        {Object.entries({
          "Aktualna seria": stat.current,
          "Najdłuższa seria": stat.best,
          "Dni modlitwy": stat.days.length,
          "Namioty Spotkania": rows.length,
          "Zmierzony czas": duration(stat.total),
          "Regularność w miesiącu":
            stat.days.filter((s) => s.startsWith(month)).length +
            " / " +
            new Date(Date.UTC(year, +month.slice(-2), 0)).getUTCDate(),
          Notatki: rows.filter((r) => r.note).length,
        }).map(([s, n]) => (
          <div className="between metric" key={s}>
            {s}
            <strong>{n}</strong>
          </div>
        ))}
      </section>
    </>
  );
}
