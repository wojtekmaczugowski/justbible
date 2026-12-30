"use client";
import { MomentSettings } from "./moments";
import { Plans } from "./plans";
import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { motion } from "motion/react";
import { Settings2, Plus, ChevronLeft, Pin } from "lucide-react";
import { Row, stats, shift, dateLabel } from "../lib/core";
import { db, id, unwrap } from "../lib/data";
import { Photo, Files, Line, Icon, share } from "./shared";
import { Tabs, usePeople } from "./community";
import { Intention, SharedIntentions } from "./intentions";
export function Groups() {
  const { d, uid, open, guard, repo, save, notify, find, today, stat } =
    usePeople();
  const [current, C] = useState(""),
    [code, K] = useState(localStorage.groupCode || ""),
    [tab, T] = useState(0),
    [body, B] = useState(""),
    [photo, P] = useState(""),
    [pin, H] = useState(false);
  const g = d.groups.find((x) => x.id === current);
  const members = d.group_members.filter((x) => x.circle === current),
    mine = members.find((x) => x.owner === uid),
    manager = mine && mine.role !== "member";
  async function join(token: string) {
    try {
      if (!repo.online) throw Error();
      let circle = unwrap(
        await db!.rpc("join_circle", { token: token.trim() }),
      );
      await repo.sync();
      delete localStorage.groupCode;
      C(circle);
      K("");
    } catch {
      notify(
        repo.online
          ? "Sprawdź kod lub zaproszenie."
          : "Do dołączenia potrzebne jest konto online.",
      );
    }
  }
  const opted = members.filter((r) => r.participates).length;
  const snapshots = d.group_streaks.filter((r) => r.circle === current);
  useEffect(() => {
    if (!g || repo.online) return;
    const old = snapshots.find((r) => r.day === today),
      completed = mine?.participates && stat.days.includes(today) ? 1 : 0,
      needed = g.rule === 0 ? g.minimum : Math.ceil((opted * g.rule) / 100);
    if (
      !old ||
      old.completed !== completed ||
      old.needed !== needed ||
      old.total !== opted
    )
      save("group_streaks", {
        ...old,
        circle: current,
        day: today,
        completed,
        needed,
        total: opted,
      });
  }, [current, today, opted, stat.days.length, g?.rule, g?.minimum]);
  if (!g)
    return (
      <div className="stack">
        <button
          className="primary"
          onClick={() =>
            guard(() => open("Nowa grupa", { View: GroupForm, select: C }))
          }
        >
          <Plus />
          Utwórz grupę
        </button>
        {!repo.online && (
          <small>
            Grupa na tym urządzeniu jest lokalna. Zaproszenia między kontami
            wymagają logowania.
          </small>
        )}
        {d.groups.map((x) => (
          <Line
            key={x.id}
            title={x.name}
            sub={x.description || "Prywatna grupa"}
            icon={<Photo avatar src={x.avatar} />}
            click={() => {
              C(x.id);
              T(0);
              B("");
              P("");
            }}
          />
        ))}
        {d.group_invites
          .filter((x) => x.peer === uid)
          .map((x) => (
            <button key={x.id} className="secondary" onClick={() => join(x.id)}>
              Przyjmij zaproszenie · {x.name}
            </button>
          ))}
        <input
          placeholder="Kod grupy lub link"
          value={code}
          onChange={(e) => K(e.target.value)}
        />
        <button
          className="secondary"
          disabled={!code}
          onClick={() => join(code.split("group=").pop()!)}
        >
          Dołącz do grupy
        </button>
      </div>
    );
  let snap = snapshots.find((x) => x.day === today),
    done = snap?.completed || 0,
    total = snap?.total || 0;
  const streak = stats(
    snapshots.filter((s) => s.total && s.completed >= s.needed),
    today,
  ).current;
  const posts = d.group_posts
    .filter((x) => x.circle === current)
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.created.localeCompare(a.created),
    );
  const top = posts.find((x) => x.announcement);
  async function post() {
    if (!body.trim() && !photo) return;
    await save("group_posts", {
      circle: current,
      body,
      photo: photo || null,
      announcement: tab === 2,
      pinned: tab === 2 && pin,
      created: new Date().toISOString(),
    });
    B("");
    P("");
    H(false);
  }
  return (
    <div className="stack">
      <div className="between">
        <button className="chip" onClick={() => C("")}>
          <ChevronLeft />
          Grupy
        </button>
        {manager && (
          <Icon
            title="Ustawienia grupy"
            onClick={() =>
              open("Ustawienia grupy", { View: GroupForm, item: g })
            }
          >
            <Settings2 />
          </Icon>
        )}
      </div>
      <section className="groupCover">
        {g.cover && <Photo src={g.cover} />}
        <div>
          <div className="flex">
            <Photo avatar src={g.avatar} />
            <h2>{g.name}</h2>
          </div>
          <p>{g.description}</p>
          <small>{g.verse}</small>
        </div>
      </section>
      <div className="between">
        <div className="faces">
          {members.slice(0, 6).map((m) => (
            <Photo avatar key={m.id} src={find(m.owner).avatar} />
          ))}
        </div>
        <small>Członkowie · {members.length}</small>
      </div>
      <section className="card between">
        <div className="ring">
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" />
            <motion.circle
              cx="50"
              cy="50"
              r="44"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: total ? done / total : 0 }}
            />
          </svg>
          {done}/{total}
        </div>
        <div>
          <strong>{streak} wspólnych dni</strong>
          <small>
            {total
              ? "Dziś ukończono " +
                done +
                " z " +
                total +
                " · próg " +
                snap?.needed
              : "Udział w serii jest dobrowolny."}
          </small>
        </div>
      </section>
      {top && <p className="gold">Ogłoszenie · {top.body}</p>}
      {mine && (
        <details>
          <summary>Udział, członkowie i powiadomienia</summary>
          <div className="stack">
            {["participates", "muted"].map((key, i) => (
              <label className="between" key={key}>
                {i ? "Wycisz grupę" : "Biorę udział we wspólnej serii"}
                <input
                  type="checkbox"
                  checked={mine[key]}
                  onChange={(e) =>
                    save("group_members", { ...mine, [key]: e.target.checked })
                  }
                />
              </label>
            ))}
            {members.map((m) => (
              <div className="between" key={m.id}>
                <span>
                  {find(m.owner).name}
                  <small>
                    {
                      {
                        owner: "Właściciel",
                        admin: "Administrator",
                        member: "Członek",
                      }[m.role as string]
                    }
                  </small>
                </span>
                {g.owner === uid && m.owner !== uid && (
                  <button
                    className="chip"
                    onClick={() =>
                      save("group_members", {
                        ...m,
                        role: m.role === "admin" ? "member" : "admin",
                      })
                    }
                  >
                    {m.role === "admin"
                      ? "Odbierz rolę"
                      : "Nadaj rolę administratora"}
                  </button>
                )}
              </div>
            ))}
            {g.owner !== uid && (
              <button
                className="danger"
                onClick={async () => {
                  if (confirm("Opuścić grupę?")) {
                    await save("group_members", mine, true);
                    C("");
                    await repo.sync();
                  }
                }}
              >
                Opuść grupę
              </button>
            )}
          </div>
        </details>
      )}
      {manager && (
        <button
          className="secondary"
          onClick={() =>
            open("Zaproś do grupy", { View: GroupInvite, item: g })
          }
        >
          Zaproś do grupy
        </button>
      )}
      {manager && <MomentSettings circle={current} />}
      <Tabs
        labels={
          manager
            ? ["Tablica", "Intencje", "Ogłoszenia"]
            : ["Tablica", "Intencje"]
        }
        value={tab}
        set={(i) => {
          T(i);
          B("");
          P("");
        }}
      />
      {tab === 1 ? (
        <>
          <button
            className="secondary"
            onClick={() =>
              open("Intencja grupowa", { View: Intention, group: current })
            }
          >
            Dodaj intencję grupową
          </button>
          <SharedIntentions group={current} />
        </>
      ) : (
        <>
          <textarea
            value={body}
            placeholder={
              tab === 2 ? "Treść ogłoszenia" : "Napisz coś dla grupy"
            }
            maxLength={1000}
            onChange={(e) => B(e.target.value)}
          />
          {tab === 2 ? (
            <label>
              <input
                type="checkbox"
                checked={pin}
                onChange={(e) => H(e.target.checked)}
              />
              Przypnij ogłoszenie
            </label>
          ) : (
            <Files single add={(a) => P(a[0])} />
          )}
          {photo && (
            <>
              <Photo src={photo} />
              <button onClick={() => P("")}>Usuń zdjęcie</button>
            </>
          )}
          <button
            className="primary"
            disabled={!body.trim() && !photo}
            onClick={post}
          >
            Opublikuj w grupie
          </button>
          {posts
            .filter((x) => tab === 0 || x.announcement)
            .map((x) => (
              <article key={x.id} className="card stack">
                <small>
                  {x.pinned && <Pin />} {find(x.owner).name} ·{" "}
                  {dateLabel(x.created.slice(0, 10))}
                </small>
                <p>{x.body}</p>
                {x.photo && <Photo src={x.photo} />}
                <div className="flex">
                  {["Amen", "Serce"].map((s) => {
                    let old = d.group_reactions.find(
                      (r) => r.post === x.id && r.owner === uid,
                    );
                    return (
                      <button
                        key={s}
                        className="chip"
                        aria-pressed={old?.reaction === s}
                        onClick={() =>
                          save(
                            "group_reactions",
                            { ...old, post: x.id, reaction: s },
                            old?.reaction === s,
                          )
                        }
                      >
                        {s} ·{" "}
                        {
                          d.group_reactions.filter(
                            (r) => r.post === x.id && r.reaction === s,
                          ).length
                        }
                      </button>
                    );
                  })}
                </div>
                {x.owner === uid && (
                  <button onClick={() => save("group_posts", x, true)}>
                    Usuń wpis
                  </button>
                )}
              </article>
            ))}
        </>
      )}
      <details>
        <summary>Kalendarz grupy · 28 dni</summary>
        <div className="month">
          {Array.from({ length: 28 }, (_, i) => shift(today, i - 27)).map(
            (s) => {
              const r = snapshots.find((x) => x.day === s);
              return (
                <button
                  title={s}
                  className={r?.total && r.completed >= r.needed ? "yes" : ""}
                  key={s}
                  onClick={() =>
                    notify(
                      dateLabel(s) +
                        " · " +
                        (r ? r.completed + " / " + r.total : "brak danych"),
                    )
                  }
                >
                  {Number(s.slice(-2))}
                </button>
              );
            },
          )}
        </div>
      </details>
      <details>
        <summary>Wspólne plany czytania</summary>
        <Plans group={current} />
      </details>
    </div>
  );
}
function GroupForm() {
  let { dialog, save, open, repo, notify } = usePeople();
  const [r, S] = useState<Row>(
    dialog.item || {
      name: "",
      description: "",
      verse: "",
      rule: 75,
      minimum: 1,
      access: "code",
      code: id().replaceAll("-", "").slice(0, 16),
    },
  );
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!r.name.trim()) return notify("Podaj nazwę grupy.");
        let row = await save("groups", r);
        if (!r.id) {
          if (!repo.online)
            await save("group_members", {
              circle: row.id,
              role: "owner",
              participates: false,
              muted: false,
            });
          else await repo.sync();
          dialog.select(row.id);
        }
        open("");
      }}
    >
      {["Nazwa grupy", "Opis", "Fragment przewodni"].map((s, i) => {
        let k = ["name", "description", "verse"][i];
        return (
          <input
            key={k}
            required={!i}
            maxLength={i ? 360 : 65}
            value={r[k]}
            placeholder={s}
            onChange={(e) => S({ ...r, [k]: e.target.value })}
          />
        );
      })}
      {["avatar", "cover"].map((k) => (
        <details key={k}>
          <summary>
            {k === "avatar" ? "Zdjęcie grupy" : "Zdjęcie w tle"}
          </summary>
          {r[k] && <Photo src={r[k]} />}
          <Files single add={(a) => S({ ...r, [k]: a[0] })} />
        </details>
      ))}
      <label>
        Dołączanie
        <select
          value={r.access}
          onChange={(e) => S({ ...r, access: e.target.value })}
        >
          <option value="code">Kod, QR, link lub zaproszenie</option>
          <option value="invite">Tylko bezpośrednie zaproszenie</option>
        </select>
      </label>
      <label>
        Próg wspólnej serii
        <select
          value={r.rule}
          onChange={(e) => S({ ...r, rule: +e.target.value })}
        >
          <option value={100}>Wszyscy uczestnicy</option>
          <option value={75}>75%</option>
          <option value={50}>50%</option>
          <option value={0}>Liczba osób</option>
        </select>
      </label>
      {!r.rule && (
        <input
          type="number"
          min={1}
          required
          value={r.minimum}
          onChange={(e) => S({ ...r, minimum: +e.target.value })}
        />
      )}
      <button className="primary">Zapisz grupę</button>
    </form>
  );
}
function GroupInvite() {
  const { friends, dialog, save, d, notify, repo } = usePeople(),
    g = dialog.item,
    link = location.origin + "/?group=" + g.code;
  return (
    <div className="stack">
      {!repo.online && (
        <small>Zaproszenia działają między zalogowanymi kontami.</small>
      )}
      {g.access === "code" && (
        <>
          <QRCodeSVG marginSize={4} value={link} />
          <strong>{g.code}</strong>
          <button className="secondary" onClick={() => share(link, notify)}>
            Udostępnij link
          </button>
        </>
      )}
      {friends
        .filter(
          (p) =>
            !d.group_members.some(
              (m) => m.circle === g.id && m.owner === p.owner,
            ),
        )
        .map((p) => (
          <button
            key={p.owner}
            className="chip"
            disabled={d.group_invites.some(
              (r) => r.circle === g.id && r.peer === p.owner,
            )}
            onClick={() =>
              save("group_invites", {
                circle: g.id,
                peer: p.owner,
                name: g.name,
              })
            }
          >
            Zaproś · {p.name}
          </button>
        ))}
    </div>
  );
}
