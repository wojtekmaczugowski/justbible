"use client";
import { MomentFeed } from "./moments";
import { Groups } from "./groups";
import { Tabs } from "./community";
import { SharedIntentions } from "./intentions";
import { FriendButton, FriendTools } from "./community";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Sun, Plus, Users } from "lucide-react";
import { Row, stats } from "../lib/core";
import { db, dev, unwrap } from "../lib/data";
import { useApp, Photo, Line, Icon, Files, share } from "./shared";
function useSocial() {
  let a = useApp(),
    { repo, d, save, uid, notify, open, today } = a;
  const find = (p: string) => d.profiles.find((r) => r.owner === p) || {};
  const people = d.friendships
    .map((r) => find(r.owner === uid ? r.peer : r.owner))
    .filter((p) => p.owner && !d.blocked_users.some((b) => b.peer === p.owner));
  async function act(action: string, peer: string, target?: string) {
    try {
      if (repo.online) {
        unwrap(
          await db!.rpc("social", { action, peer, target: target || null }),
        );
        await repo.sync();
      } else if (dev && repo.key === "demo") {
        let row = { peer, day: today, status: "ok" };
        if (action === "invite") await save("friend_requests", row);
        if (action === "pair") await save("shared_streaks", row);
        if (action === "remind") {
          if (d.notifications.some((r) => r.peer === peer && r.day === today))
            throw Error();
          await save("notifications", {
            ...row,
            body: "Przypomnienie wysłane",
          });
        }
        if (["block", "remove"].includes(action)) {
          for (let t of [
            "friendships",
            "shared_streaks",
            "shared_posts",
            "friend_prayers",
          ])
            for (let r of d[t])
              if (r.peer === peer || r.owner === peer) await save(t, r, true);
          if (action === "block") await save("blocked_users", row);
        }
      } else return open("Logowanie");
      open("");
      notify("Gotowe");
    } catch {
      notify(
        "Nie można wykonać tej czynności. Sprawdź połączenie lub limit dzienny.",
      );
    }
  }
  return { ...a, people, find, act };
}
export function Friends({ people = false }: { people?: boolean }) {
  let [tab, T] = useState(people ? (localStorage.groupCode ? 2 : 1) : 0);
  return (
    <>
      <Tabs labels={["Moments", "Znajomi", "Grupy"]} value={tab} set={T} />
      {tab === 2 ? <Groups /> : tab === 1 ? <People /> : <MomentFeed />}
    </>
  );
}
function People() {
  const { open, d, people, find, uid, act, stat, today } = useSocial();
  return (
    <>
      <div className="between">
        <h2>Wspólne serie</h2>
        <Icon title="Dodaj znajomych" onClick={() => open("Dodaj znajomych")}>
          <Plus />
        </Icon>
      </div>
      <FriendTools />
      {localStorage.invite && (
        <button className="secondary" onClick={() => open("Dodaj znajomych")}>
          Otwórz zaproszenie
        </button>
      )}
      {[
        ...d.friend_requests,
        ...d.shared_streaks.filter((r) => r.status === "pending"),
      ]
        .filter((r) => r.peer === uid)
        .map((r) => (
          <div className="card stack" key={r.id}>
            {find(r.owner).name} ·{" "}
            {r.status
              ? "Wspólna seria — udostępnisz fakt modlitwy"
              : "Zaproszenie do znajomych"}
            <button
              onClick={() => act(r.status ? "join" : "accept", r.owner, r.id)}
            >
              Akceptuj
            </button>
            <button
              onClick={() =>
                act(r.status ? "decline" : "reject", r.owner, r.id)
              }
            >
              Odrzuć
            </button>
          </div>
        ))}
      {!people.length && (
        <div className="card stack">
          <Users />
          <p>
            Zaproś bliską osobę do wspólnej modlitwy. Dziennik pozostanie
            prywatny.
          </p>
          <button className="secondary" onClick={() => open("Dodaj znajomych")}>
            Dodaj znajomych
          </button>
        </div>
      )}
      {people.map((p) => {
        let pair = d.shared_streaks.find((r) =>
            [r.owner, r.peer].includes(p.owner),
          ),
          both = pair?.other && stat.days.includes(today),
          n = stats(
            [...(pair?.days || []), ...(both ? [today] : [])].map((day) => ({
              day,
            })),
            today,
          ).current;
        return (
          <section className="card" key={p.owner}>
            <Line
              icon={<Photo avatar src={p.avatar} />}
              title={p.name}
              sub={
                !pair
                  ? "Rozpocznij wspólną serię"
                  : pair.status === "pending"
                    ? "Zaproszenie wysłane"
                    : both
                      ? "Dziś oboje ukończyliście Namiot"
                      : pair.other
                        ? "Teraz Twoja kolej"
                        : "Czekasz na drugą osobę"
              }
              click={() => open("Relacja", { p, pair })}
            />
            {pair?.status === "ok" && (
              <div
                className={
                  "flex gold " +
                  ([7, 14, 30, 50, 100, 365].includes(n) ? "success" : "")
                }
              >
                <Sun />
                {n} {n === 1 ? "wspólny dzień" : "wspólnych dni"}
              </div>
            )}
            <FriendButton person={p} />
          </section>
        );
      })}
      <SharedIntentions />
      <h2>Aktywność</h2>
      <Feed />
    </>
  );
}
export function Feed({ compact = false }: { compact?: boolean }) {
  const { find, uid, d, today, save, act } = useSocial();
  const posts = d.shared_posts
    .filter((r) => !compact || (r.owner !== uid && r.day === today))
    .sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time))
    .slice(0, compact ? 3 : 100);
  return posts.length ? (
    <>
      {posts.map((r) => (
        <article key={r.id} className="card stack">
          <div className="flex">
            <Photo avatar src={find(r.owner).avatar} />
            <div>
              {find(r.owner).name || "Ty"}
              <small>
                {r.day === today ? "Dzisiaj" : r.day} · {r.time} · Namiot
                ukończony
              </small>
            </div>
          </div>
          {!compact && (
            <>
              {r.photo && <Photo src={r.photo} />}
              <div>
                {r.caption} {r.ref}
              </div>
              {r.owner === uid ? (
                <button onClick={() => save("shared_posts", r, true)}>
                  Cofnij udostępnienie
                </button>
              ) : (
                <>
                  <div className="flex">
                    {["Amen", "Pamiętam w modlitwie", "♡"].map((s) => {
                      let old = d.post_reactions.find(
                        (x) => x.post === r.id && x.owner === uid,
                      );
                      return (
                        <button
                          key={s}
                          className="chip"
                          aria-pressed={old?.reaction === s}
                          onClick={() =>
                            save(
                              "post_reactions",
                              { ...old, post: r.id, reaction: s },
                              old?.reaction === s,
                            )
                          }
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                  <button onClick={() => act("report", r.owner, r.id)}>
                    Zgłoś wpis
                  </button>
                </>
              )}
            </>
          )}
        </article>
      ))}
    </>
  ) : (
    <p>Nie ma jeszcze udostępnionych spotkań.</p>
  );
}
export function Social() {
  const { dialog, uid, d, save, open, me, people, act, notify, repo } =
    useSocial();
  let { p, pair, entry: r, title } = dialog;
  const [query, Q] = useState(localStorage.invite || ""),
    [result, F] = useState<Row[]>(),
    [selected, S] = useState<string[]>([]),
    [photo, H] = useState(""),
    [caption, T] = useState(""),
    [ref, R] = useState(false);
  if (title === "Relacja")
    return (
      <div className="stack">
        <h3>{p.name}</h3>
        <FriendButton person={p} />
        {!pair ? (
          <>
            <p>
              We wspólnej serii oboje widzicie fakt ukończenia modlitwy w danym
              dniu według czasu w Polsce.
            </p>
            <button className="primary" onClick={() => act("pair", p.owner)}>
              Zaproś do wspólnej serii
            </button>
          </>
        ) : (
          pair.status === "ok" &&
          !pair.other && (
            <button
              className="secondary"
              onClick={() => act("remind", p.owner)}
            >
              Przypomnij raz dziennie
            </button>
          )
        )}
        <button onClick={() => act("remove", p.owner)}>
          Usuń ze znajomych
        </button>
        <button className="danger" onClick={() => act("block", p.owner)}>
          Zablokuj
        </button>
      </div>
    );
  if (title === "Udostępnij")
    return (
      <div className="stack">
        <p>
          Udostępnisz fakt ukończenia modlitwy. Notatka i postanowienie
          pozostaną prywatne.
        </p>
        {!people.length ? (
          <button onClick={() => open("Dodaj znajomych")}>
            Dodaj znajomych
          </button>
        ) : (
          <>
            <button
              className="chip"
              onClick={() => S(people.map((p) => p.owner))}
            >
              Wszyscy znajomi
            </button>
            {people.map((p) => (
              <label key={p.owner}>
                <input
                  type="checkbox"
                  checked={selected.includes(p.owner)}
                  onChange={(e) =>
                    S(
                      e.target.checked
                        ? [...selected, p.owner]
                        : selected.filter((s) => s !== p.owner),
                    )
                  }
                />
                {p.name}
              </label>
            ))}
            <input
              placeholder="Krótki opis (opcjonalnie)"
              maxLength={240}
              onChange={(e) => T(e.target.value)}
            />
            {r.ref && (
              <label>
                <input type="checkbox" onChange={(e) => R(e.target.checked)} />
                Dodaj {r.ref}
              </label>
            )}
            <div className="photos">
              {r.photos?.map((s: string, i: number) => (
                <button key={i} aria-pressed={photo === s} onClick={() => H(s)}>
                  <span>Zdjęcie {i + 1}</span>
                </button>
              ))}
            </div>
            <Files single add={(a) => H(a[0])} />
            {photo && (
              <>
                <Photo src={photo} />
                <button onClick={() => H("")}>Usuń z udostępnienia</button>
              </>
            )}
            <button
              className="primary"
              disabled={!selected.length}
              onClick={async () => {
                await save("shared_posts", {
                  day: r.day,
                  time: r.time,
                  recipients: selected,
                  caption,
                  photo: photo || null,
                  ref: ref ? r.ref : "",
                });
                open("");
                notify("Zapisano do udostępnienia");
              }}
            >
              Udostępnij ({selected.length})
            </button>
          </>
        )}
      </div>
    );
  let link =
    location.origin + "/?invite=" + encodeURIComponent(me.handle || "");
  return (
    <div className="stack">
      {!repo.online && !dev ? (
        <button className="primary" onClick={() => open("Logowanie")}>
          Zaloguj się, aby zaprosić znajomych
        </button>
      ) : (
        <>
          <input
            placeholder="Dokładna nazwa użytkownika"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <button
            className="secondary"
            onClick={async () => {
              delete localStorage.invite;
              let h = query.toLowerCase().replace(/^@/, "");
              try {
                F(
                  (repo.online
                    ? unwrap(
                        await db!.from("profiles").select("*").eq("handle", h),
                      )
                    : d.profiles.filter((r) => r.handle === h)) || [],
                );
              } catch {
                notify("Sprawdź połączenie");
              }
            }}
          >
            Szukaj
          </button>
          {result?.length === 0 && <p>Nie znaleziono profilu.</p>}
          {result
            ?.filter((r) => r.owner !== uid)
            .map((r) => (
              <Line
                key={r.owner}
                title={r.name}
                sub="Wyślij zaproszenie"
                click={() => act("invite", r.owner)}
              />
            ))}
          {me.handle && (
            <>
              <QRCodeSVG value={link} marginSize={4} />
              <button onClick={() => share(link, notify)}>
                Udostępnij link zaproszenia
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
