"use client";
import { useState } from "react";
import { Sun, Heart, LockKeyhole } from "lucide-react";
import { usePeople, Tabs } from "./community";
import { Photo, Files, Line } from "./shared";
import { Row, dateLabel } from "../lib/core";
const categories = [
  "Osobiste",
  "Rodzina",
  "Przyjaciele",
  "Zdrowie",
  "Wiara",
  "Wdzięczność",
  "Inne",
];
export function Pick({
  items,
  value,
  set,
}: {
  items: Row[];
  value: string[];
  set: (v: string[]) => void;
}) {
  return (
    <>
      {items.map((p) => {
        let k = p.key ?? p.owner;
        return (
          <label key={k} className="between">
            {p.name}
            <input
              type="checkbox"
              checked={value.includes(k)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...value, k]
                    : value.filter((x) => x !== k),
                )
              }
            />
          </label>
        );
      })}
    </>
  );
}
export const active = (r: Row, today: string) =>
  r.state === 0 && r.starts <= today && (!r.ends || r.ends >= today);
export function IntentLink({
  entry,
  update,
  profile = false,
}: {
  entry?: Row;
  update?: (r: Row) => void;
  profile?: boolean;
}) {
  let { d, today, open } = usePeople();
  let list = d.prayer_intentions.filter((r) => active(r, today));
  const link = () => open("Moje intencje", { View: Intentions });
  if (entry)
    return (
      <details className="card">
        <summary>Twoje intencje na dziś · {list.length}</summary>
        <div className="stack">
          <Pick
            items={list.map((r) => ({ ...r, key: r.id }))}
            value={entry.intentions || []}
            set={(intentions) => update?.({ ...entry, intentions })}
          />
          <button className="gold" onClick={link}>
            Zarządzaj intencjami
          </button>
        </div>
      </details>
    );
  return (
    <Line
      icon={<Heart />}
      title={profile ? "Moje intencje" : "Twoje intencje na dziś"}
      sub={
        profile
          ? undefined
          : list.length
            ? String(list.length) + " do modlitwy"
            : "Dodaj prywatną intencję"
      }
      click={link}
    />
  );
}
export function SharedIntentions({ group }: { group?: string }) {
  let { d, uid, open, find } = usePeople();
  const list = d.prayer_intentions.filter((r) =>
    group ? r.circles?.includes(group) : r.owner !== uid,
  );
  return list.length ? (
    <div>
      <h2>Wspólne intencje</h2>
      {list.map((r) => (
        <Line
          key={r.id}
          title={r.name}
          sub={find(r.owner).name}
          click={() => open("Intencja", { View: Intention, item: r })}
        />
      ))}
    </div>
  ) : null;
}
function Intentions() {
  const { d, uid, open, guard, today, dialog } = usePeople(),
    [tab, T] = useState(dialog.tab || 0);
  const list = d.prayer_intentions.filter(
    (r) =>
      r.owner === uid &&
      (r.state === 0 && r.ends && r.ends < today ? 2 : r.state) === tab,
  );
  return (
    <div className="stack">
      <Tabs
        labels={["Aktywne", "Wysłuchane", "Archiwalne"]}
        value={tab}
        set={T}
      />
      {list.map((r) => (
        <Line
          key={r.id}
          title={r.name}
          icon={
            r.peers.length || r.circles.length ? <Heart /> : <LockKeyhole />
          }
          sub={r.category + " · " + dateLabel(r.starts)}
          click={() => open("Intencja", { View: Intention, item: r })}
        />
      ))}
      {!list.length && (
        <p>
          Tu znajdziesz swoje intencje. Tylko Ty decydujesz, komu je pokazać.
        </p>
      )}
      <button
        className="primary"
        onClick={() => guard(() => open("Nowa intencja", { View: Intention }))}
      >
        Dodaj intencję
      </button>
    </div>
  );
}
export function Intention() {
  let { d, uid, dialog, today, open, save, friends, find, notify, repo } =
    usePeople();
  const [r, S] = useState<Row>(
      dialog.item || {
        name: "",
        description: "",
        starts: today,
        ends: null,
        category: categories[0],
        frequency: 0,
        state: 0,
        peers: [],
        circles: [],
      },
    ),
    [answer, A] = useState(false),
    [thanks, H] = useState(""),
    [glow, G] = useState(false);
  const patch = (v: Row) => S({ ...r, ...v });
  const testimony = d.intention_testimonies.find((x) => x.intent === r.id);
  const prayers = d.intention_prayers.filter((x) => x.intent === r.id);
  const prayed = prayers.some((x) => x.owner === uid && x.day === today);
  function back(tab = 0) {
    open("Moje intencje", { View: Intentions, tab });
  }
  async function submit(state: number) {
    if (!r.name.trim() || !r.starts || (r.ends && r.ends < r.starts))
      return notify("Podaj tytuł i poprawny zakres dat.");
    const saved = await save("prayer_intentions", { ...r, state });
    if (state === 1 && answer) {
      if (thanks.trim())
        await save("intention_testimonies", {
          ...testimony,
          intent: saved.id,
          body: thanks,
        });
      G(true);
    } else back(state);
  }
  if (glow)
    return (
      <div className="stack">
        <div className="radiance">
          <Sun />
        </div>
        <h2>Intencja wysłuchana</h2>
        <p>Chwila na wdzięczność.</p>
        <button className="primary" onClick={() => back(1)}>
          Gotowe
        </button>
      </div>
    );
  if (r.owner && r.owner !== uid)
    return (
      <div className="stack">
        <small>
          {find(r.owner).name} · {r.category}
        </small>
        <h2>{r.name}</h2>
        <p>{r.description}</p>
        {r.photo && <Photo src={r.photo} />}
        <button
          className="primary"
          disabled={prayed}
          onClick={async () => {
            await save("intention_prayers", { intent: r.id, day: today });
            notify("Zapisano deklarację");
          }}
        >
          {prayed ? "Pamiętasz w modlitwie" : "Modlę się"}
        </button>
      </div>
    );
  if (answer)
    return (
      <div className="stack">
        <h2>{r.name}</h2>
        <textarea
          maxLength={1500}
          placeholder="Świadectwo lub podziękowanie"
          value={thanks}
          onChange={(e) => H(e.target.value)}
        />
        <small>Podziękowanie pozostanie prywatne.</small>
        <button className="primary" onClick={() => submit(1)}>
          Potwierdź wysłuchanie
        </button>
      </div>
    );
  return (
    <div className="stack">
      {testimony && <p>{testimony.body}</p>}
      <input
        maxLength={90}
        placeholder="Tytuł intencji"
        value={r.name}
        onChange={(e) => patch({ name: e.target.value })}
      />
      <textarea
        placeholder="Opis intencji"
        value={r.description}
        onChange={(e) => patch({ description: e.target.value })}
      />
      <label>
        Kategoria
        <select
          value={r.category}
          onChange={(e) => patch({ category: e.target.value })}
        >
          {categories.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <details>
        <summary>Terminy, przypomnienia i zdjęcie</summary>
        <div className="stack">
          <label>
            Od
            <input
              type="date"
              value={r.starts}
              onChange={(e) => patch({ starts: e.target.value })}
            />
          </label>
          <label>
            Do (opcjonalnie)
            <input
              type="date"
              min={r.starts}
              value={r.ends || ""}
              onChange={(e) => patch({ ends: e.target.value || null })}
            />
          </label>
          <label>
            Przypomnienia
            <select
              value={r.frequency}
              onChange={(e) => patch({ frequency: +e.target.value })}
            >
              <option value={0}>Wyłączone</option>
              <option value={1}>Codziennie</option>
              <option value={7}>Co tydzień</option>
              <option value={30}>Co 30 dni</option>
            </select>
          </label>
          {!repo.online && <small>Powiadomienia push wymagają konta.</small>}
          {r.photo && (
            <>
              <Photo src={r.photo} />
              <button onClick={() => patch({ photo: null })}>
                Usuń zdjęcie
              </button>
            </>
          )}
          <Files single add={(a) => patch({ photo: a[0] })} />
        </div>
      </details>
      <details open={!!dialog.group}>
        <summary>
          {r.peers.length + r.circles.length
            ? "Udostępnienie · " + (r.peers.length + r.circles.length)
            : "Prywatna · wybierz odbiorców"}
        </summary>
        <div className="stack">
          <small>
            Zaznacz osoby lub grupę, aby udostępnić intencję. Wybrani zobaczą
            treść i zdjęcie, gdy intencja będzie aktywna. Odznacz wszystkich, by
            cofnąć dostęp.
          </small>
          <Pick
            items={friends}
            value={r.peers}
            set={(peers) => patch({ peers })}
          />
          <Pick
            items={d.groups.map((g) => ({ ...g, key: g.id }))}
            value={r.circles}
            set={(circles) => patch({ circles })}
          />
          <button onClick={() => patch({ peers: [], circles: [] })}>
            Tylko ja
          </button>
        </div>
      </details>
      {prayers.length > 0 && (
        <p>
          Modlą się ·{" "}
          {[...new Set(prayers.map((x) => find(x.owner).name))].join(", ")}
        </p>
      )}
      <button className="primary" onClick={() => submit(r.state)}>
        Zapisz intencję
      </button>
      {r.id && (
        <>
          {r.state === 0 && (
            <button className="gold" onClick={() => A(true)}>
              Oznacz jako wysłuchaną
            </button>
          )}
          <button
            onClick={() => {
              if (r.state === 2) {
                save("prayer_intentions", { ...r, state: 0, ends: null });
                back();
              } else submit(2);
            }}
          >
            {r.state === 2 ? "Przywróć" : "Archiwizuj"}
          </button>
        </>
      )}
    </div>
  );
}
