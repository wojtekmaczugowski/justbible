"use client";
import { useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { Row, shift } from "../lib/core";
import { catalog, validRef } from "../lib/plans";
import { usePeople } from "./community";
import { Icon, Line, useApp } from "./shared";

function usePlans() {
  let a = usePeople(),
    { d, uid } = a;
  const plans = [...catalog, ...d.reading_plans.filter((p) => p.published)];
  const enrolled = d.reading_plan_enrollments.filter((r) => r.owner === uid);
  function info(p: Row) {
    const e = enrolled.find((x) => x.plan === p.id),
      progress = d.reading_plan_progress.filter((x) => x.enrollment === e?.id),
      done = progress.filter((x) => x.done).length,
      next = p.days.findIndex(
        (_: Row, i: number) => !progress.some((x) => x.idx === i && x.done),
      );
    return {
      e,
      progress,
      done,
      next,
      percent: Math.round((100 * done) / p.days.length),
    };
  }
  return { ...a, plans, enrolled, info };
}
function Cover({ p }: { p: Row }) {
  return (
    <div
      className="bookArt"
      style={{
        background:
          "radial-gradient(ellipse at " +
          (25 + (p.cover % 5) * 12) +
          "% 80%, " +
          ["#996939", "#506864", "#805856", "#5b6275", "#796641"][p.cover % 5] +
          ", #12100f 92%)",
      }}
    >
      <svg viewBox="0 0 160 170" aria-hidden="true">
        {Array.from({ length: 13 }, (_, i) => (
          <ellipse
            key={i}
            cx="80"
            cy="95"
            rx={27 + i * 5}
            ry={23 + i * 3}
            transform={
              "rotate(" + (p.cover * 27 + i * (p.cover + 2)) + " 80 95)"
            }
          />
        ))}
      </svg>
      <BookOpen />
    </div>
  );
}
export function Plans({
  group,
  compact = false,
}: {
  group?: string;
  compact?: boolean;
}) {
  const { plans, d, info, open, uid, today, find } = usePlans();
  const invitations = d.plan_invites.filter((x) =>
    group
      ? x.circle === group
      : x.peer === uid || (x.circle && d.groups.some((g) => g.id === x.circle)),
  );
  const active = plans.filter((p) => {
    let { e, next } = info(p);
    return e && !e.paused && next !== -1;
  });
  const list = compact
    ? active
    : group
      ? plans.filter((p) => invitations.some((x) => x.plan === p.id))
      : [...plans].sort((a, b) => Number(!!info(b).e) - Number(!!info(a).e));
  if (compact && !active.length) return null;
  return (
    <div className="stack">
      {!compact &&
        invitations.map((x) => {
          const p = plans.find((p) => p.id === x.plan);
          return p && !info(p).e ? (
            <Line
              key={x.id}
              title={p.name}
              sub={find(x.owner).name + " · wspólny start " + x.starts}
              click={() => open("Wspólny plan", { View: Plan, p, invite: x })}
            />
          ) : null;
        })}
      {group && (
        <button
          className="secondary"
          onClick={() => open("Plany grupy", { View: PlanList, group })}
        >
          Wybierz plan grupowy
        </button>
      )}
      <div className={compact ? "rail" : "library"}>
        {list.map((p) => {
          let { e, done, next, percent } = info(p);
          return (
            <button
              key={p.id}
              className="bookCard"
              onClick={() => open("Plan czytania", { View: Plan, p, group })}
            >
              <Cover p={p} />
              <span>
                <strong>{p.name}</strong>
                <small>
                  {compact
                    ? "Dzień " + (next + 1) + " z " + p.days.length
                    : p.days.length + " dni · " + p.minutes + " min dziennie"}
                </small>
                {!compact && <small>{p.level}</small>}
                <progress value={done} max={p.days.length} />
                <small className="gold">
                  {e
                    ? (e.paused
                        ? "Wstrzymano"
                        : percent === 100
                          ? "Ukończono"
                          : e.starts > today
                            ? "Start " + e.starts
                            : "Kontynuuj") +
                      " · " +
                      percent +
                      "%"
                    : "Otwórz plan"}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function PlanList() {
  let { dialog, open, d } = useApp();
  return (
    <div className="stack">
      {catalog.concat(d.reading_plans.filter((r) => r.published)).map((p) => (
        <Line
          key={p.id}
          title={p.name}
          click={() =>
            open("Plan czytania", { View: Plan, p, group: dialog.group })
          }
        />
      ))}
    </div>
  );
}
export function MyPlans() {
  const { open } = useApp();
  return (
    <Line
      icon={<BookOpen />}
      title="Moje plany"
      click={() => open("Moje plany", { View: Plans })}
    />
  );
}
function Plan() {
  const { dialog, info, save, today, guard, friends, d, notify, go, pray } =
    usePlans();
  const { p, invite, group } = dialog,
    { e, progress, next, percent } = info(p);
  const [idx, I] = useState(Math.max(0, next)),
    [starts, A] = useState(invite?.starts || today),
    [target, T] = useState(group ? "g" + group : ""),
    [hour, H] = useState(e?.hour || "");
  const item = p.days[idx],
    row = progress.find((x) => x.idx === idx);
  async function inviteToPlan() {
    if (!target) return;
    const k = target.slice(1);
    await save("plan_invites", {
      plan: p.id,
      starts: e?.starts || starts,
      ...(target[0] === "g" ? { circle: k } : { peer: k }),
    });
    notify("Zapisano zaproszenie");
  }
  async function begin() {
    if (!starts) return notify("Wybierz datę");
    await save("reading_plan_enrollments", {
      plan: p.id,
      starts,
      hour,
      length_days: p.days.length,
      paused: false,
      invitation: invite?.id || null,
    });
    await inviteToPlan();
  }
  const options = (
    <>
      <label>
        Przypomnienie
        <input
          type="time"
          value={hour}
          onChange={(ev) => {
            H(ev.target.value);
            if (e)
              save("reading_plan_enrollments", { ...e, hour: ev.target.value });
          }}
        />
      </label>
      <label>
        Wspólny start
        <select value={target} onChange={(ev) => T(ev.target.value)}>
          <option value="">Samodzielnie</option>
          {friends.map((x) => (
            <option key={x.owner} value={"p" + x.owner}>
              {x.name}
            </option>
          ))}
          {d.groups.map((x) => (
            <option key={x.id} value={"g" + x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <small>
          Udostępnisz nazwę i datę startu. Postęp i notatki pozostają prywatne.
        </small>
      )}
    </>
  );
  return (
    <div className="stack">
      <h2>{p.name}</h2>
      <p>{p.description}</p>
      <small>
        {p.days.length} dni · {p.minutes} min dziennie · {p.level}
      </small>
      {!e ? (
        <>
          <label>
            Rozpocznij od
            <input
              type="date"
              value={starts}
              onChange={(ev) => A(ev.target.value)}
            />
          </label>
          {options}
          <button className="primary" onClick={() => guard(begin)}>
            Rozpocznij plan
          </button>
        </>
      ) : (
        <>
          <progress value={percent} max={100} />
          <small>
            {percent}% ukończone · {e.starts}
          </small>
          <details>
            <summary>Ustawienia planu</summary>
            <div className="stack">
              {options}
              {target && (
                <button className="secondary" onClick={inviteToPlan}>
                  Zaproś do planu
                </button>
              )}
              <button
                onClick={() =>
                  save("reading_plan_enrollments", {
                    ...e,
                    paused: !e.paused,
                    stopped: e.paused ? null : today,
                    starts:
                      e.paused && e.stopped
                        ? shift(
                            e.starts,
                            Math.round(
                              (Date.parse(today) - Date.parse(e.stopped)) /
                                86400000,
                            ),
                          )
                        : e.starts,
                  })
                }
              >
                {e.paused ? "Wznów plan" : "Wstrzymaj plan"}
              </button>
            </div>
          </details>
          {e.paused ? (
            <p>Plan jest wstrzymany.</p>
          ) : (
            <>
              <div className="between">
                <Icon
                  title="Poprzedni dzień"
                  onClick={() => I(Math.max(0, idx - 1))}
                >
                  <ChevronLeft />
                </Icon>
                <select
                  aria-label="Dzień planu"
                  value={idx}
                  onChange={(ev) => I(+ev.target.value)}
                >
                  {p.days.map((x: Row, i: number) => (
                    <option key={i} value={i}>
                      {progress.some((y) => y.idx === i && y.done) ? "✓ " : ""}
                      Dzień {i + 1} · {shift(e.starts, i)}
                    </option>
                  ))}
                </select>
                <Icon
                  title="Następny dzień"
                  onClick={() => I(Math.min(p.days.length - 1, idx + 1))}
                >
                  <ChevronRight />
                </Icon>
              </div>
              <strong>{item.name}</strong>
              {shift(e.starts, idx) < today && !row?.done && (
                <small>Możesz wrócić do tej lektury w swoim tempie.</small>
              )}
              <div className="flex">
                {item.refs.map((ref: string) => (
                  <button
                    className="chip"
                    key={ref}
                    onClick={() => {
                      sessionStorage.chapter = ref;
                      go("Biblia");
                    }}
                  >
                    <BookOpen />
                    {ref}
                  </button>
                ))}
              </div>
              {item.reflection && <p>{item.reflection}</p>}
              <p className="serif">{item.question}</p>
              <PlanNote
                key={idx}
                row={row}
                enrollment={e.id}
                idx={idx}
                advance={() => {
                  if (idx + 1 < p.days.length) I(idx + 1);
                }}
              />
              <button
                className="gold"
                onClick={() => pray({ ref: item.refs.join(" · ") })}
              >
                Rozpocznij Bible Study z tym Słowem
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
function PlanNote({
  row,
  enrollment,
  idx,
  advance,
}: {
  row?: Row;
  enrollment: string;
  idx: number;
  advance: () => void;
}) {
  const { save, notify } = useApp(),
    [note, N] = useState(row?.note || "");
  async function write(done: boolean) {
    await save("reading_plan_progress", {
      ...row,
      enrollment,
      idx,
      note,
      done,
    });
    notify(done ? "Dzień ukończony" : "Zapisano");
    if (done && !row?.done) advance();
  }
  return (
    <>
      <textarea
        placeholder="Prywatna refleksja"
        value={note}
        onChange={(e) => N(e.target.value)}
      />
      <button className="secondary" onClick={() => write(!!row?.done)}>
        Zapisz notatkę
      </button>
      <button className="primary" onClick={() => write(!row?.done)}>
        {row?.done ? "Cofnij ukończenie" : "Ukończ dzień"}
      </button>
    </>
  );
}
export function PlanAdmin() {
  const { d, save, notify } = useApp();
  const blank = () => ({
    name: "",
    description: "",
    minutes: 8,
    level: "Początkowy",
    cover: 3,
    published: false,
    days: [{ name: "", question: "", refs: [""], reflection: "" }],
  });
  const [r, S] = useState<Row>(blank),
    [idx, I] = useState(0);
  const x = r.days[idx];
  function patch(v: Row) {
    S({
      ...r,
      days: r.days.map((a: Row, i: number) => (i === idx ? { ...a, ...v } : a)),
    });
  }
  return (
    <details>
      <summary>Zarządzaj planami czytania</summary>
      <div className="stack">
        <select
          aria-label="Edytuj plan"
          value={r.id || ""}
          onChange={(e) => {
            S(d.reading_plans.find((x) => x.id === e.target.value) || blank());
            I(0);
          }}
        >
          <option value="">Nowy plan</option>
          {d.reading_plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {["name", "description", "level", "minutes", "cover"].map((k, i) => (
          <label key={k}>
            {["Nazwa", "Opis", "Poziom", "Minuty", "Numer okładki"][i]}
            <input
              type={i > 2 ? "number" : "text"}
              value={r[k]}
              onChange={(e) =>
                S({ ...r, [k]: i > 2 ? +e.target.value : e.target.value })
              }
            />
          </label>
        ))}
        <select
          aria-label="Edytuj dzień"
          value={idx}
          onChange={(e) => I(+e.target.value)}
        >
          {r.days.map((_: Row, i: number) => (
            <option key={i} value={i}>
              Dzień {i + 1}
            </option>
          ))}
        </select>
        <input
          placeholder="Tytuł dnia"
          value={x.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <input
          placeholder="Rozdziały, np. J 1; J 2"
          value={x.refs.join(";")}
          onChange={(e) => patch({ refs: e.target.value.split(";") })}
        />
        <textarea
          placeholder="Rozważanie"
          value={x.reflection}
          onChange={(e) => patch({ reflection: e.target.value })}
        />
        <textarea
          placeholder="Pytanie"
          value={x.question}
          onChange={(e) => patch({ question: e.target.value })}
        />
        <button
          className="secondary"
          onClick={() => {
            S({ ...r, days: [...r.days, blank().days[0]] });
            I(r.days.length);
          }}
        >
          Dodaj dzień
        </button>
        <label>
          <input
            type="checkbox"
            checked={r.published}
            onChange={(e) => S({ ...r, published: e.target.checked })}
          />
          Opublikuj
        </label>
        <button
          className="primary"
          onClick={async () => {
            if (
              !r.name.trim() ||
              !r.description ||
              r.minutes < 1 ||
              r.days.some(
                (x: Row) =>
                  !x.name ||
                  !x.question ||
                  !x.refs.every((s: string) => validRef(s.trim())),
              )
            )
              return notify("Sprawdź tytuły, pytania i sigla rozdziałów.");
            const saved = await save("reading_plans", {
              ...r,
              days: r.days.map((x: Row) => ({
                ...x,
                refs: x.refs.map((s: string) => s.trim()),
              })),
            });
            S(saved);
            notify("Zapisano plan");
          }}
        >
          Zapisz plan
        </button>
      </div>
    </details>
  );
}
