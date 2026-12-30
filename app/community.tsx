"use client";
import { useState } from "react";
import { Sun, Shuffle, Heart, History } from "lucide-react";
import { Row, dateLabel } from "../lib/core";
import { useApp, Photo } from "./shared";
import { db, unwrap, id } from "../lib/data";
export function usePeople() {
  const a = useApp(),
    { uid, d } = a;
  const find = (owner: string) =>
    d.profiles.find((p) => p.owner === owner) || { owner, name: "Użytkownik" };
  const friends = d.friendships
    .map((r) => find(r.owner === uid ? r.peer : r.owner))
    .filter((x) => !d.blocked_users.some((b) => b.peer === x.owner));
  return { ...a, find, friends };
}
export function Tabs({
  labels,
  value,
  set,
}: {
  labels: string[];
  value: number;
  set: (n: number) => void;
}) {
  return (
    <div className="tabs">
      {labels.map((s, i) => (
        <button
          type="button"
          key={s}
          aria-pressed={i === value}
          onClick={() => set(i)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
export function FriendButton({ person }: { person: Row }) {
  const { open, d, uid, today, guard } = useApp();
  const sent = d.friend_prayers.some(
    (r) => r.day === today && r.owner === uid && r.peer === person.owner,
  );
  return (
    <button
      className="chip remember"
      disabled={sent}
      onClick={() =>
        guard(() =>
          open("Modlitwa za przyjaciela", { View: FriendPrayer, person }),
        )
      }
    >
      <Heart />
      {sent ? "Pamiętasz dziś w modlitwie" : "Modlę się za Ciebie"}
    </button>
  );
}
export function FriendTools({ prayer = false }: { prayer?: boolean }) {
  const { open, friends, d, uid, today, guard } = usePeople();
  const available = friends.filter(
    (p) =>
      !d.friend_prayers.some(
        (r) => r.owner === uid && r.day === today && r.peer === p.owner,
      ),
  );
  if (prayer)
    return (
      <details className="card">
        <summary>Modlitwa za przyjaciela</summary>
        <div className="stack">
          {!friends.length && (
            <small>Dodaj znajomych w zakładce Znajomi.</small>
          )}
          {friends.map((person) => (
            <div key={person.owner}>
              <strong>{person.name}</strong>
              <FriendButton person={person} />
            </div>
          ))}
          <FriendTools />
        </div>
      </details>
    );
  return friends.length || d.friend_prayers.length ? (
    <div className="flex">
      <button
        disabled={!available.length}
        className="chip"
        onClick={() =>
          guard(() =>
            open("Modlitwa za przyjaciela", {
              View: FriendPrayer,
              person: available[Math.floor(Math.random() * available.length)],
            }),
          )
        }
      >
        <Shuffle />
        Wylosuj znajomego
      </button>
      <button
        className="chip"
        onClick={() => open("Historia modlitw", { View: FriendPrayer })}
      >
        <History />
        Historia modlitw
      </button>
    </div>
  ) : null;
}
export function Remembered() {
  const { d, uid, today, find, open } = usePeople();
  const rows = d.friend_prayers.filter(
    (r) => r.peer === uid && r.day === today,
  );
  return rows.length ? (
    <button
      className="card wide between"
      onClick={() => open("Ktoś o Tobie pamięta", { View: FriendPrayer })}
    >
      <strong>Ktoś o Tobie pamięta</strong>
      <span className="faces">
        {rows.slice(0, 4).map((r) => (
          <Photo avatar key={r.id} src={find(r.owner).avatar} />
        ))}
      </span>
    </button>
  ) : null;
}
function FriendPrayer() {
  const { d, dialog, uid, today, open, save, notify, find, repo } = usePeople();
  const [message, M] = useState(""),
    [busy, B] = useState(false),
    [done, F] = useState(false);
  const p = dialog.person;
  async function send(row: Row, reply = false) {
    if (busy) return;
    B(true);
    try {
      if (repo.online) {
        if (reply)
          unwrap(
            await db!.rpc("respond_prayer", {
              prayer: row.id,
              answer: row.answer,
            }),
          );
        else unwrap(await db!.from("friend_prayers").insert(row));
        await repo.sync();
      } else await save("friend_prayers", row);
      if (!reply) F(true);
      else notify("Odpowiedź zapisana");
    } catch {
      notify("Nie udało się wysłać. Sprawdź połączenie i limit dzienny.");
    } finally {
      B(false);
    }
  }
  if (p)
    return (
      <div className="stack">
        <div className="radiance" key={String(done)}>
          <Sun />
        </div>
        <h2>{p.name}</h2>
        {done ? (
          <>
            <p>Twoja modlitwa została zapisana w historii.</p>
            <button className="primary" onClick={() => open("")}>
              Gotowe
            </button>
          </>
        ) : (
          <>
            <textarea
              placeholder="Krótka wiadomość (opcjonalnie)"
              maxLength={240}
              onChange={(e) => M(e.target.value)}
            />
            <small>Jedna wiadomość dziennie do tej osoby.</small>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                send({
                  owner: uid,
                  id: id(),
                  day: today,
                  peer: p.owner,
                  message: message.trim(),
                })
              }
            >
              Wyślij
            </button>
          </>
        )}
      </div>
    );
  return (
    <div className="stack">
      {[...d.friend_prayers]
        .sort((a, b) => b.day.localeCompare(a.day))
        .map((r) => {
          let mine = r.owner === uid,
            person = find(mine ? r.peer : r.owner);
          return (
            <div key={r.id} className="card stack">
              <div className="flex">
                <Photo avatar src={person.avatar} />
                <strong>{person.name}</strong>
              </div>
              <small>
                {dateLabel(r.day)} ·{" "}
                {mine ? "Wysłano" : "Pamięta o Tobie w modlitwie"}
              </small>
              <p>{r.message}</p>
              {r.answer ? (
                <span className="gold">{r.answer}</span>
              ) : (
                !mine && (
                  <div className="flex">
                    {["Dziękuję", "Amen", "Również się za Ciebie modlę"].map(
                      (answer) => (
                        <button
                          className="chip"
                          key={answer}
                          disabled={busy}
                          onClick={() => send({ ...r, answer }, true)}
                        >
                          {answer}
                        </button>
                      ),
                    )}
                  </div>
                )
              )}
            </div>
          );
        })}
      {!d.friend_prayers.length && (
        <p>Tu zobaczysz wysłane i otrzymane modlitwy.</p>
      )}
    </div>
  );
}
