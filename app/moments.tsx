"use client";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Plus,
  UserPlus,
  Sun,
  Heart,
  X,
  Clock3,
  Ellipsis,
  SmilePlus,
  Images,
  Share,
  Download,
  LockKeyhole,
} from "lucide-react";
import { motion } from "motion/react";
import { usePeople } from "./community";
import { Photo, Icon, useApp, swipe } from "./shared";
import { Row, dateLabel } from "../lib/core";
import { db, unwrap } from "../lib/data";
import { activeMoments, clock, reactions, streak, onDay } from "../lib/moments";
import { media, free, artwork } from "../lib/media";
import { Pick } from "./intentions";
function useLive(tick = true) {
  const a = usePeople(),
    { d, uid, today, repo, notify } = a;
  const [now, N] = useState(Date.now);
  useEffect(() => {
    if (!tick) return;
    const update = () => N(Date.now()),
      timer = setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [tick]);
  const list = activeMoments(d, uid, Math.max(now, Date.now()));
  const current = list.filter((m) => onDay(m, today));
  const own = current.find((m) => m.owner === uid);
  const others = current.filter(
    (m) => m.owner !== uid && a.friends.some((p) => p.owner === m.owner),
  );
  const unique = others.filter(
    (m, i) => others.findIndex((r) => r.owner === m.owner) === i,
  );
  const seen = (m: Row) =>
    d.moment_views.some((v) => v.owner === uid && v.moment === m.id);
  function view(m: Row) {
    a.open("Moment", { View: Viewer, start: m.id });
  }
  async function run(name: string, args: Row, local: () => Promise<unknown>) {
    try {
      if (repo.online) {
        unwrap(await db!.rpc(name, args));
        await repo.sync();
      } else await local();
      return true;
    } catch {
      notify(
        "Nie udało się wykonać tej czynności. Sprawdź połączenie lub dostęp do Momentu.",
      );
      return false;
    }
  }
  return { ...a, list, current, own, unique, seen, view, run };
}
function Shot({
  src,
  alt = "Moment",
  loaded,
}: {
  src: string;
  alt?: string;
  loaded?: () => void;
}) {
  const [url, U] = useState(""),
    [err, E] = useState(false);
  useEffect(() => {
    let active = true,
      path = "";
    U("");
    E(false);
    media(src)
      .then((s) => {
        path = s;
        if (active) U(s);
        else free(s);
      })
      .catch(() => {
        if (active) E(true);
      });
    return () => {
      active = false;
      free(path);
    };
  }, [src]);
  return err ? (
    <span className="missing">Zdjęcie niedostępne</span>
  ) : url ? (
    <img alt={alt} src={url} onLoad={loaded} onError={() => E(true)} />
  ) : (
    <span className="loading" />
  );
}
export function MomentRail() {
  const { me, camera, unique, find, seen, view, open, own, go, others } =
    useRail();
  return (
    <div className="momentRail">
      <button className="myRing" onClick={() => camera()}>
        <div className="ringPic">
          <Photo avatar src={me.avatar} />
          <Camera />
          <i>
            <Plus />
          </i>
        </div>
        Twój Moment
      </button>
      {own && (
        <button onClick={() => view(own)}>
          <div className="ringPic">
            <Shot src={own.photo} />
          </div>
          Moje zdjęcie
        </button>
      )}
      {unique.map((m) => {
        const p = find(m.owner),
          next = others.find((x) => x.owner === m.owner && !seen(x));
        return (
          <button key={m.id} onClick={() => view(next || m)}>
            <div className={"ringPic " + (next ? "unseen" : "")}>
              <Photo avatar src={p.avatar} />
              <i>
                <Shot src={(next || m).photo} />
              </i>
            </div>
            {p.name}
          </button>
        );
      })}
      {!unique.length && (
        <button className="railInvite" onClick={() => go("Moments")}>
          <div className="ringPic">
            <Images />
          </div>
          Moments
        </button>
      )}
      <button className="railInvite" onClick={() => open("Dodaj znajomych")}>
        <div className="ringPic">
          <UserPlus />
        </div>
        Zaproś
      </button>
    </div>
  );
}
function useRail() {
  const a = useLive();
  return { ...a, others: a.current.filter((m) => m.owner !== a.uid) };
}
export function MomentCard() {
  const { camera, unique, own, view } = useLive(),
    n = unique.length;
  return (
    <section className="bibleYet">
      <div className="beam" />
      <div>
        <h2>BibleYet?</h2>
        <p>
          {n
            ? n === 1
              ? "1 osoba udostępniła dziś Moment."
              : "Dziś Moments od " + n + " znajomych."
            : own
              ? "Twój Moment jest już dostępny."
              : "Pokaż swój dzisiejszy moment."}
        </p>
        <button className="primary" onClick={() => camera()}>
          <Camera />
          Zrób zdjęcie
        </button>
      </div>
      <div className="polaroids">
        {[unique[1] || own, unique[0]].map((m, i) => (
          <button
            aria-label={m ? "Otwórz Moment" : "Otwórz aparat"}
            key={i}
            onClick={() => (m ? view(m) : camera())}
          >
            {m ? (
              <Shot src={m.photo} />
            ) : (
              <img
                src={"/mom-" + (i ? 0 : 3) + ".webp"}
                alt="Inspiracja fotograficzna"
              />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
export function WelcomePhotos() {
  return (
    <div className="introPhotos" aria-hidden="true">
      {[3, 1, 0].map((n, i) => (
        <motion.img
          key={n}
          src={"/mom-" + n + ".webp"}
          alt=""
          initial={{ opacity: 0, y: 45, rotate: 0 }}
          animate={{ opacity: 1, y: 0, rotate: [-15, 13, -4][i] }}
          transition={{ type: "spring", delay: i * 0.12 }}
        />
      ))}
      <Camera />
    </div>
  );
}
export function MomentFeed() {
  const { list, open, camera, repo, friends, go, own } = useLive();
  return (
    <div className="momentsFeed">
      <div className="between">
        <button className="chip" onClick={() => camera()}>
          <Camera />
          Twój Moment
        </button>
        <Icon
          title="Przypomnienia BibleYet?"
          onClick={() => open("BibleYet?", { View: MomentSettings })}
        >
          <Clock3 />
        </Icon>
      </div>
      {!own && <MomentCard />}
      {!friends.length && (
        <section className="card stack">
          <strong>Razem łatwiej znaleźć chwilę.</strong>
          <p>
            Zaproś pierwszą osobę. Tylko Ty wybierasz, komu pokażesz zdjęcie.
          </p>
          <button
            className="secondary"
            onClick={() => open(repo.online ? "Dodaj znajomych" : "Logowanie")}
          >
            <UserPlus />
            Zaproś znajomych
          </button>
        </section>
      )}
      {!list.length && (
        <p className="emptyMom">
          Tu pojawią się zdjęcia z ostatnich 24 godzin.
        </p>
      )}
      {list.map((m) => (
        <MomentPost key={m.id} item={m} />
      ))}
      <button
        className="chip"
        onClick={() => open("Udostępnij aplikację", { View: Export })}
      >
        <Share />
        Udostępnij na Instagramie
      </button>
      <button className="gold" onClick={() => go("Znajomi")}>
        Znajomi i wcześniejsze aktywności
      </button>
    </div>
  );
}
function Viewer() {
  const { dialog, list, open } = useLive();
  const [key, K] = useState(dialog.start),
    [clean, C] = useState(false);
  const index = list.findIndex((m) => m.id === key);
  function move(n: number) {
    if (list[index + n]) {
      K(list[index + n].id);
      C(false);
    }
  }
  return (
    <div className={"momentViewer " + (clean ? "clean" : "")} {...swipe(move)}>
      <div className="between viewerTop">
        <small>
          {index + 1} / {list.length}
        </small>
        <Icon title="Zamknij Moment" onClick={() => open("")}>
          <X />
        </Icon>
      </div>
      {index >= 0 ? (
        <MomentPost key={key} item={list[index]} toggle={() => C(!clean)} />
      ) : (
        <button className="secondary" onClick={() => open("")}>
          Moment niedostępny · Zamknij
        </button>
      )}
      {index >= 0 && !clean && list.length > 1 && (
        <div className="between viewerFoot">
          <button disabled={!index} onClick={() => move(-1)}>
            Poprzedni
          </button>
          <button disabled={index === list.length - 1} onClick={() => move(1)}>
            Następny
          </button>
        </div>
      )}
    </div>
  );
}
function MomentPost({ item: m, toggle }: { item: Row; toggle?: () => void }) {
  const {
    find,
    uid,
    d,
    today,
    camera,
    open,
    view,
    save,
    run,
    notify,
    seen,
    own,
    friends,
  } = useLive(false);
  const p = find(m.owner),
    mine = m.owner === uid,
    series = streak(d, m.owner, today),
    reaction = d.moment_reactions.find(
      (r) => r.moment === m.id && r.owner === uid,
    ),
    responses = d.moment_reactions.filter((r) => r.moment === m.id),
    tags = d.moment_tags.filter((t) => t.moment === m.id);
  const [heart, H] = useState(0),
    [details, D] = useState(false),
    [loaded, L] = useState(false);
  const timer = useRef<any>(0),
    frame = useRef<HTMLButtonElement>(null);
  const link = d.moment_pairs.find(
    (x) => x.first_id === m.id || x.second_id === m.id,
  );
  useEffect(() => {
    if (!loaded || !frame.current || mine || seen(m)) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio >= 0.45) {
          obs.disconnect();
          void run("moment_seen", { target: m.id }, () =>
            save("moment_views", { moment: m.id }),
          );
        }
      },
      { threshold: 0.45 },
    );
    obs.observe(frame.current);
    return () => obs.disconnect();
  }, [loaded, m.id]);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function react(kind: string) {
    if (mine) return;
    if (kind === "Serce") H(Date.now());
    await run("moment_react", { target: m.id, kind, asset: null }, () =>
      save("moment_reactions", {
        ...reaction,
        moment: m.id,
        kind,
        photo: null,
      }),
    );
  }
  function tap() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = 0;
      if (!mine) void react("Serce");
      else toggle?.();
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = 0;
      if (toggle) toggle();
      else view(m);
    }, 230);
  }
  async function manage(action: string) {
    let ok = await run("moment_manage", { target: m.id, action }, async () => {
      if (action === "delete") await save("moments", m, true);
      if (action === "report")
        await save("moment_reports", { moment: m.id, peer: m.owner });
      if (action === "block") await save("blocked_users", { peer: m.owner });
    });
    if (ok) {
      open("");
      notify(
        action === "delete"
          ? "Cofnięto publikację"
          : action === "block"
            ? "Zablokowano użytkownika"
            : "Zgłoszono Moment",
      );
    }
  }
  async function answer(row: Row, yes: boolean, pair: boolean) {
    await run(
      "moment_answer",
      { request_id: row.id, approve: yes, is_pair: pair },
      () =>
        save(pair ? "moment_pairs" : "moment_tags", {
          ...row,
          status: yes ? "accepted" : "declined",
        }),
    );
  }
  return (
    <article className="momentPost">
      <div className="between momentAuthor">
        <div className="flex">
          <Photo avatar src={p.avatar} />
          <div>
            <strong>{mine ? "Ty" : p.name}</strong>
            <small>
              {clock(m.created)}
              {!mine && series.days > 0
                ? " · ☼ " + series.days + " wspólnych dni"
                : ""}
            </small>
          </div>
        </div>
        <Icon title="Opcje Momentu" onClick={() => D(!details)}>
          <Ellipsis />
        </Icon>
      </div>
      {details && (
        <div className="stack postMenu">
          {mine ? (
            <button className="danger" onClick={() => manage("delete")}>
              Cofnij publikację
            </button>
          ) : (
            <>
              <button onClick={() => manage("report")}>
                Zgłoś Moment i autora
              </button>
              <button className="danger" onClick={() => manage("block")}>
                Zablokuj użytkownika
              </button>
            </>
          )}
        </div>
      )}
      <button
        className="momentImage"
        ref={frame}
        onClick={tap}
        aria-label={
          toggle
            ? "Ukryj lub pokaż interfejs"
            : "Otwórz zdjęcie na pełnym ekranie"
        }
      >
        <Shot src={m.photo} loaded={() => L(true)} />
        {heart > 0 && (
          <motion.span
            key={heart}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ scale: [0.4, 1.3, 1], opacity: [0, 1, 0] }}
            transition={{ duration: 0.72 }}
          >
            <Heart fill="currentColor" />
          </motion.span>
        )}
      </button>
      <div className="momentText">
        {m.caption && <p>{m.caption}</p>}
        {m.ref && <strong className="gold">{m.ref}</strong>}
        {tags
          .filter((t) => t.status === "accepted")
          .map((t) => (
            <small key={t.id}>
              @{find(t.peer).handle || find(t.peer).name}
            </small>
          ))}
        {tags
          .filter((t) => t.peer === uid && t.status === "pending")
          .map((t) => (
            <div key={t.id} className="flex">
              Zgoda na oznaczenie?
              <button className="chip" onClick={() => answer(t, true, false)}>
                Akceptuję
              </button>
              <button onClick={() => answer(t, false, false)}>Odrzuć</button>
            </div>
          ))}
        {!mine && (
          <div className="reactionRow">
            <Icon title="Reakcja selfie" onClick={() => camera({ react: m })}>
              <SmilePlus />
            </Icon>
            {reactions.map((s) => (
              <button
                key={s}
                className="chip"
                aria-pressed={reaction?.kind === s}
                onClick={() => react(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {(mine || reaction?.photo) && (
          <div className="flex">
            {responses.map((r) => (
              <span className="reply" key={r.id}>
                {r.photo ? (
                  <Shot src={r.photo} alt={"Selfie · " + find(r.owner).name} />
                ) : (
                  find(r.owner).name + " · " + r.kind
                )}
              </span>
            ))}
          </div>
        )}
        {!mine &&
          own &&
          series.both &&
          onDay(m, today) &&
          !link &&
          friends.some((f) => f.owner === m.owner) && (
            <button
              className="gold"
              onClick={() =>
                run(
                  "request_moment_pair",
                  { first_id: own.id, second_id: m.id },
                  () =>
                    save("moment_pairs", {
                      first_id: own.id,
                      second_id: m.id,
                      peer: m.owner,
                      status: "pending",
                      days: series.days,
                    }),
                )
              }
            >
              Zaproś do wspólnego Story
            </button>
          )}
        {link?.status === "pending" &&
          (link.peer === uid ? (
            <div className="flex">
              Czy zgadzasz się na wspólną grafikę z obu zdjęć i imion?
              <button className="chip" onClick={() => answer(link, true, true)}>
                Zgadzam się
              </button>
              <button onClick={() => answer(link, false, true)}>Odrzuć</button>
            </div>
          ) : (
            <small>Oczekiwanie na zgodę na Story</small>
          ))}
        {link?.status === "accepted" && (
          <button
            className="gold"
            onClick={() => open("Wspólne Story", { View: Export, pair: link })}
          >
            Wygeneruj wspólne Story
          </button>
        )}
      </div>
    </article>
  );
}
function Export() {
  const { dialog, d, uid, find } = usePeople(),
    [url, U] = useState(""),
    [file, F] = useState<File>(),
    [err, E] = useState(false);
  useEffect(() => {
    let path = "",
      live = true;
    async function generate() {
      let pair = dialog.pair;
      if (pair) {
        const items = [pair.first_id, pair.second_id].map((k) =>
          activeMoments(d, uid).find((x) => x.id === k),
        );
        if (items.some((x) => !x) || pair.status !== "accepted") throw Error();
        pair = {
          days: pair.days,
          names: items.map((x) => find(x!.owner).name),
          images: items.map((x) => x!.photo),
        };
      }
      const result = await artwork(pair);
      if (live) {
        path = URL.createObjectURL(result);
        U(path);
        F(result);
      }
    }
    generate().catch(() => E(true));
    return () => {
      live = false;
      free(path);
    };
  }, []);
  return (
    <div className="stack">
      {err ? (
        <p>Zdjęcia są już niedostępne.</p>
      ) : url ? (
        <>
          <img className="storyPreview" src={url} alt="Podgląd Story" />
          <a className="secondary" href={url} download="moment.png">
            <Download />
            Pobierz PNG
          </a>
          {file && navigator.canShare?.({ files: [file] }) ? (
            <button
              className="primary"
              onClick={() => navigator.share({ files: [file] }).catch(() => {})}
            >
              Udostępnij na Instagramie
            </button>
          ) : (
            <small>
              Pobierz grafikę i wybierz ją w relacji na Instagramie.
            </small>
          )}
        </>
      ) : (
        <div className="loading" />
      )}
    </div>
  );
}
export function Achievement() {
  let { d, today } = useApp();
  const pairs = d.shared_streaks.filter(
    (x) => x.status === "ok" && x.other && !x.days?.includes(today),
  );
  return pairs.length ? (
    <div className="success">
      <Sun />
      Wspólny dzień modlitwy · {pairs.length}
    </div>
  ) : null;
}
export function Archive({ date }: { date: string }) {
  const { d, save } = useApp();
  return (
    <>
      {d.moment_archive
        .filter((r) => !date || r.day === date)
        .sort((a, b) => b.created.localeCompare(a.created))
        .map((r) => (
          <article key={r.id} className="card stack">
            <small>
              <LockKeyhole /> Prywatny Moment · {dateLabel(r.day)} ·{" "}
              {clock(r.created)}
            </small>
            <Photo src={r.photo} />
            <p>{r.caption}</p>
            <span className="gold">{r.ref}</span>
            {r.session && (
              <small>
                Powiązane Bible Study ·{" "}
                {d.prayer_sessions.find((s) => s.id === r.session)?.time ||
                  r.day}
              </small>
            )}
            <button
              onClick={() => {
                if (
                  confirm("Usunąć prywatną kopię? Publikację cofa się osobno.")
                )
                  save("moment_archive", r, true);
              }}
            >
              Usuń z archiwum
            </button>
          </article>
        ))}
    </>
  );
}
export function MomentSettings({ circle }: { circle?: string }) {
  const { repo, d, save, uid, friends, notify, find, run } = useLive();
  const old = d.moment_settings[0],
    group = d.groups.find((g) => g.id === circle);
  const [mode, M] = useState(
      circle ? (group?.moment_time ? "group" : "off") : old?.mode || "off",
    ),
    [time, H] = useState(group?.moment_time || old?.at_time || "18:00"),
    [end, J] = useState(old?.until_time || "21:00"),
    [people, P] = useState<string[]>([]),
    [target, T] = useState(old?.target || "prayer");
  async function apply() {
    if (
      mode !== "off" &&
      (!time || (mode === "random" && (!end || time >= end)))
    )
      return notify("Wybierz prawidłowy przedział w jednym dniu.");
    if (circle) {
      await save("groups", {
        ...group,
        moment_time: mode === "off" ? null : time,
      });
    } else {
      if (mode === "friends" && !people.length)
        return notify("Wybierz osoby do zaproszenia.");
      await save("moment_settings", {
        ...old,
        mode,
        at_time: time,
        until_time: end,
        target,
      });
      if (mode === "friends")
        for (const peer of people)
          if (
            !(await run(
              "invite_moment_alarm",
              { person: peer, at_hour: time },
              () =>
                save("moment_alarms", {
                  ...d.moment_alarms.find(
                    (a) => a.owner === uid && a.peer === peer,
                  ),
                  peer,
                  at_time: time,
                  status: "pending",
                }),
            ))
          )
            return;
    }
    notify("Zapisano ustawienia BibleYet?");
  }
  return (
    <details className="alarm" open={circle ? undefined : true}>
      <summary>
        BibleYet? · {circle ? "Przypomnienie grupowe" : "Wspólna chwila"}
      </summary>
      <div className="stack">
        <select
          aria-label="Tryb przypomnienia"
          value={mode}
          onChange={(e) => M(e.target.value)}
        >
          <option value="off">Wyłączone</option>
          {circle ? (
            <option value="group">Codziennie dla grupy</option>
          ) : (
            <>
              <option value="fixed">Stała godzina</option>
              <option value="random">Losowo w przedziale</option>
              <option value="friends">Razem ze znajomymi</option>
              <option value="shared">Tylko uzgodnione i grupowe</option>
            </>
          )}
        </select>
        {!["off", "shared"].includes(mode) && (
          <label>
            Godzina w Polsce
            <input
              type="time"
              value={time}
              onChange={(e) => H(e.target.value)}
            />
          </label>
        )}
        {mode === "random" && (
          <label>
            Do
            <input
              type="time"
              value={end}
              onChange={(e) => J(e.target.value)}
            />
          </label>
        )}
        {mode === "friends" && <Pick items={friends} value={people} set={P} />}
        {!circle && mode !== "off" && (
          <label>
            Po otwarciu powiadomienia
            <select value={target} onChange={(e) => T(e.target.value)}>
              <option value="prayer">Rozpocznij Bible Study</option>
              <option value="camera">Otwórz aparat</option>
            </select>
          </label>
        )}
        <small>
          {repo.online
            ? "Wymaga zgody na push. Przypomnienia grupowe respektują wyciszenie i ustawienia członków."
            : "Harmonogram możesz zapisać lokalnie. Wysyłka push wymaga konta i konfiguracji serwera."}
        </small>
        <button className="secondary" onClick={apply}>
          Zapisz BibleYet?
        </button>
        {!circle &&
          d.moment_alarms
            .filter((x) => x.status !== "declined")
            .map((x) => (
              <div key={x.id} className="flex">
                <small>
                  {find(x.peer === uid ? x.owner : x.peer).name} · {x.at_time} ·{" "}
                  {x.status === "accepted" ? "Aktywne" : "Zaproszenie"}
                </small>
                {x.peer === uid && x.status === "pending" && (
                  <button
                    className="chip"
                    onClick={async () => {
                      if (
                        (await run(
                          "answer_alarm",
                          { request_id: x.id, approve: true },
                          () =>
                            save("moment_alarms", { ...x, status: "accepted" }),
                        )) &&
                        mode === "off"
                      ) {
                        M("shared");
                        save("moment_settings", {
                          ...old,
                          mode: "shared",
                          at_time: time,
                          until_time: end,
                          target,
                        });
                      }
                    }}
                  >
                    Przyjmij
                  </button>
                )}
                <button
                  onClick={() =>
                    run(
                      "answer_alarm",
                      { request_id: x.id, approve: false },
                      () => save("moment_alarms", x, true),
                    )
                  }
                >
                  Anuluj
                </button>
              </div>
            ))}
      </div>
    </details>
  );
}
