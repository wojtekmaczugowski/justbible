"use client";
import { useState } from "react";
import { Star, History } from "lucide-react";
import { Line, useApp, Photo } from "./shared";
import { shift, duration, dateLabel } from "../lib/core";
import { pinHash } from "./account";
function anniversary(s: string, t: string) {
  if (s === shift(t, -7)) return "Tydzień temu";
  let y = +t.slice(0, 4) - +s.slice(0, 4),
    m = y * 12 + +t.slice(5, 7) - +s.slice(5, 7);
  if (s.slice(-2) !== t.slice(-2)) return "";
  return (
    (
      {
        1: "Miesiąc temu",
        3: "Trzy miesiące temu",
        6: "Pół roku temu",
        12: "Rok temu, tego dnia",
      } as Record<number, string>
    )[m] || (m > 12 && m % 12 === 0 ? y + " lat temu" : "")
  );
}
const date = (s: string) =>
  dateLabel(s, { day: "numeric", month: "long", year: "numeric" });
export function MemoryLink({
  home = false,
  important = false,
}: {
  home?: boolean;
  important?: boolean;
}) {
  const { prefs, d, today, open } = useApp();
  const row = d.prayer_sessions
    .filter(
      (r) =>
        anniversary(r.day, today) &&
        !r.hidden &&
        (r.note || r.goal || r.ref || r.photos?.length),
    )
    .sort((a, b) => a.day.localeCompare(b.day))[0];
  if (home && (prefs.no_memories || !row)) return null;
  let title = home
    ? anniversary(row.day, today)
    : important
      ? "Najważniejsze momenty"
      : "Wspomnienia";
  return (
    <Line
      icon={important ? <Star /> : <History />}
      title={title}
      sub={home ? "Wróć do tego spotkania" : undefined}
      click={() =>
        open(title, { View: Memory, entry: home ? row : null, important })
      }
    />
  );
}
export function Memory() {
  const { dialog, prefs, notify, settings, d, open, save, today } = useApp();
  const [unlocked, U] = useState(!prefs.pin || dialog.unlocked),
    [body, B] = useState(""),
    [selected, S] = useState(dialog.entry?.id);
  const r = d.prayer_sessions.find((x) => x.id === selected);
  if (!unlocked)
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
            U(true);
          else notify("Nieprawidłowy PIN");
        }}
      >
        <input
          name="pin"
          inputMode="numeric"
          type="password"
          placeholder="PIN dziennika"
        />
        <button className="primary">Otwórz wspomnienia</button>
      </form>
    );
  if (!r) {
    const list = d.prayer_sessions
      .filter((x) =>
        dialog.important ? x.important : !x.hidden && x.day < today,
      )
      .sort((a, b) => b.day.localeCompare(a.day));
    return (
      <div className="stack">
        <label className="between">
          Pokazuj wspomnienia na głównej
          <input
            type="checkbox"
            checked={!prefs.no_memories}
            onChange={(e) => settings({ no_memories: !e.target.checked })}
          />
        </label>
        {!list.length && (
          <p>
            {dialog.important
              ? "Zaznacz gwiazdkę przy wpisie w dzienniku."
              : "Tu pojawią się wcześniejsze spotkania."}
          </p>
        )}
        {list.map((x) => (
          <Line
            key={x.id}
            title={date(x.day) + " · " + x.time}
            sub={x.ref}
            click={() => S(x.id)}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="between">
        <strong>{date(r.day)}</strong>
        <button
          className="chip"
          aria-label="Ważne"
          aria-pressed={!!r.important}
          onClick={() =>
            save("prayer_sessions", { ...r, important: !r.important })
          }
        >
          <Star fill={r.important ? "currentColor" : "none"} />
        </button>
      </div>
      <small>
        {r.time}
        {r.seconds ? " · " + duration(r.seconds) : ""}
      </small>
      {r.ref && <strong className="gold">{r.ref}</strong>}
      <p className="serif">{r.text}</p>
      <p>{r.note}</p>
      {r.goal && <p>Postanowienie — {r.goal}</p>}
      <div className="photos">
        {r.photos?.map((s: string) => (
          <Photo src={s} key={s} />
        ))}
      </div>
      {d.memory_reflections
        .filter((x) => x.session === r.id)
        .sort((a, b) => a.created.localeCompare(b.created))
        .map((x) => (
          <article key={x.id} className="card">
            <small>{date(x.day)}</small>
            <p>{x.body}</p>
          </article>
        ))}
      <label>
        Co zmieniło się od tamtego dnia?
        <textarea
          placeholder="Jak dzisiaj odczytujesz te słowa?"
          value={body}
          onChange={(e) => B(e.target.value)}
        />
      </label>
      <button
        disabled={!body.trim()}
        className="primary"
        onClick={async () => {
          await save("memory_reflections", {
            session: r.id,
            body,
            day: today,
            created: new Date().toISOString(),
          });
          B("");
          notify("Zapisano prywatną odpowiedź");
        }}
      >
        Zapisz odpowiedź
      </button>
      <button
        onClick={() => {
          save("prayer_sessions", { ...r, hidden: !r.hidden });
          open("");
        }}
      >
        {r.hidden ? "Przywróć wspomnienie" : "Ukryj wspomnienie"}
      </button>
      <button
        onClick={() => {
          settings({ no_memories: !prefs.no_memories });
          open("");
        }}
      >
        {prefs.no_memories ? "Włącz wspomnienia" : "Wyłącz wspomnienia"}
      </button>
    </div>
  );
}
