"use client";
import { dailyReadings } from "../lib/readings";
import { readEdition } from "../lib/edition";
import { SearchBox, Highlight, useLibrary } from "./scripture";
import {
  matchBooks,
  localBible,
  matchesVerse,
  reference,
  fold,
} from "../lib/scripture";
import deon from "../lib/deon.json";
// Public chapter links from the book selector on biblia.deon.pl. No remote text is stored.
function chapterLink(b: number, c: number, v?: string) {
  const id = deon[b]?.[c - 1];
  if (!id) return "";
  return (
    "https://biblia.deon.pl/rozdzial.php?id=" +
    id +
    (v && /^\d+$/.test(v) ? "&werset=" + v + "#W" + v : "")
  );
}
import { PlanAdmin } from "./plans";
import { Fragment, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Settings2,
  Heart,
} from "lucide-react";
import { books, parts, shift, dateLabel, Row } from "../lib/core";
import { db, id, unwrap } from "../lib/data";
import { useApp, Icon, Line, swipe, share } from "./shared";
export function Bible({
  readings = false,
  choose,
}: {
  readings?: boolean;
  choose?: (r: Row) => void;
}) {
  const { today, d, prefs, open, go, settings, pray, repo, save } = useApp();
  let [date, A] = useState(today),
    [book, B] = useState(-1),
    [ch, H] = useState(0),
    [q, Q] = useState(""),
    [nt, N] = useState(false),
    [full, F] = useState(false),
    [opts, O] = useState(false),
    [ver, V] = useState("bt-test"),
    [data, D] = useState<Row[]>(),
    [err, E] = useState(false);
  const lib = useLibrary(repo.key, !readings, (v) => V(v || "bt-test"));
  const local = ver === localBible,
    onlineBT = ver === "bt-test";
  const [searching, setSearching] = useState(false);
  const [attempt, retry] = useState(0);
  const [limit, more] = useState(40),
    [target, focusVerse] = useState<[string?, string?]>([]);
  const found = matchBooks(q);
  const lookup = reference(q);
  const translations = [
    ...(lib.rows.length
      ? [{ id: localBible, name: "Biblia Tysiąclecia · offline", share: false }]
      : []),
    ...d.bible_translations,
    {
      id: "bt-test",
      name: "Biblia Tysiąclecia · Pallottinum 2002 · wersja testowa",
      share: false,
    },
  ];
  const [name, code] = books[book] || [];
  const chaptersFor = (i: number) => +books[i][2];
  const count = book >= 0 ? chaptersFor(book) : 0,
    ref = code + " " + ch;
  useEffect(() => {
    let active = true;
    E(false);
    more(40);
    setSearching(false);
    if (!readings && local) {
      D(
        ch
          ? lib.rows.filter((v) => v.book === code && v.chapter === ch)
          : lib.search(q),
      );
      return;
    }
    const textSearch =
      !readings && onlineBT && !ch && !lookup && fold(q).length >= 2;
    if (textSearch) {
      D([]);
      setSearching(true);
    } else if (!q || onlineBT) D(undefined);
    async function load() {
      let rows: Row[] = [];
      if (readings) {
        let manual = d.daily_readings.find((r) => r.day === date);
        if (repo.online && navigator.onLine) {
          const res = await db!
            .from("daily_readings")
            .select("*")
            .eq("day", date)
            .maybeSingle();
          if (res.data) manual = res.data;
        }
        if (!active) return;
        rows = [await dailyReadings(date, manual)];
      } else if (onlineBT) {
        const verses = await readEdition(book, ch, q);
        if (active) {
          D(verses);
          setSearching(false);
        }
        return;
      } else if (ver && (ch || lookup || q.length > 2)) {
        if (repo.online) {
          let query = db!
            .from("bible_verses")
            .select("*")
            .eq("translation", ver);
          rows =
            unwrap(
              await (ch || lookup
                ? query
                    .eq("book", ch ? code : lookup!.book)
                    .eq("chapter", ch || lookup!.chapter)
                    .order("verse")
                : query.ilike("text", "%" + q + "%").limit(80)),
            ) || [];
        } else
          rows = d.bible_verses.filter(
            (r) =>
              r.translation === ver &&
              (ch
                ? r.book === code && r.chapter === ch
                : lookup
                  ? r.book === lookup.book && r.chapter === lookup.chapter
                  : fold(r.text).includes(fold(q))),
          );
      }
      if (active)
        D(
          !ch && lookup
            ? rows.filter((v) => matchesVerse(v.verse, lookup.from, lookup.to))
            : rows,
        );
    }
    const start = () =>
      load().catch(() => {
        if (active) E(true);
      });
    const timer = textSearch ? window.setTimeout(start, 240) : undefined;
    if (!textSearch) void start();
    return () => {
      window.clearTimeout(timer);
      active = false;
    };
  }, [date, ver, ch, book, q, readings, lib.rows, attempt]);
  useEffect(() => {
    if (!ch || !data) return;
    const first =
      document.querySelector(".reader .verse[data-hit=true]") ||
      document.querySelector(".reader");
    first?.scrollIntoView({
      block: target[0] ? "center" : "start",
    });
  }, [data, ch, target]);
  useEffect(() => {
    if (readings && data?.[0]?.day === date && sessionStorage.part) {
      document.getElementById(sessionStorage.part)?.scrollIntoView();
      delete sessionStorage.part;
    }
  }, [data]);
  useEffect(() => {
    const ref = sessionStorage.chapter;
    if (!ref || choose || readings) return;
    const pos = ref.lastIndexOf(" "),
      i = books.findIndex((x) => x[1] === ref.slice(0, pos));
    if (i >= 0) chapter(i, +ref.slice(pos + 1));
    delete sessionStorage.chapter;
  }, []);
  useEffect(() => {
    if (readings) A(today);
  }, [today, readings]);
  function move(n: number) {
    if (readings) A(shift(date, n));
    else if (ch && ch + n > 0 && ch + n <= +count) chapter(book, ch + n);
  }
  function chapter(b: number, c: number, from?: string, to?: string) {
    if (b !== book || c !== ch) D(undefined);
    focusVerse([from, to]);
    B(b);
    H(c);
    Q("");
    if (d.user_consents.length) {
      let old = d.bible_bookmarks.find(
        (r) => r.history && r.ref === books[b][1] + " " + c,
      );
      save("bible_bookmarks", {
        ...old,
        history: true,
        ref: books[b][1] + " " + c,
        b,
        c,
        visited: Date.now(),
        events: [
          ...(old?.events || (old?.visited ? [old.visited] : [])),
          Date.now(),
        ],
      });
    }
  }
  let history = d.bible_bookmarks
    .filter((r) => r.history)
    .sort((a, b) => b.visited - a.visited)
    .slice(0, 5);
  function select(item: Row) {
    if (choose) choose({ ref: item.ref, text: item.text });
    else open("Fragment", { item });
  }
  // Both sources use the same PDF and bookmark UUID.
  const bookmarkEdition = onlineBT ? localBible : ver;
  const nativeChapter = !readings && !!ch && (local || onlineBT);
  let lit = data?.[0],
    translation = translations.find((t) => t.id === ver);
  return (
    <div
      className={
        "reader stack" +
        (full ? " fullscreen" : "") +
        (nativeChapter ? " btReader" : "")
      }
      {...swipe(move)}
    >
      <div className="between">
        <button
          className="chip"
          onClick={() => {
            if (readings) {
              if (choose) choose({});
              else go("Biblia");
            } else if (ch) H(0);
            else if (book >= 0) B(-1);
            else if (choose) choose({});
            else go("Czytania");
          }}
        >
          {readings
            ? "Wróć"
            : ch
              ? "Rozdziały"
              : book >= 0
                ? "Księgi"
                : choose
                  ? "Anuluj"
                  : "Czytania na dziś"}
        </button>
        <div className="flex">
          <Icon title="Ustawienia czytania" onClick={() => O(!opts)}>
            <Settings2 />
          </Icon>
          <Icon title="Pełny ekran" onClick={() => F(!full)}>
            {full ? <Minimize2 /> : <Maximize2 />}
          </Icon>
        </div>
      </div>
      {opts && (
        <section className="card">
          <label>
            Wielkość tekstu
            <input
              type="range"
              min="16"
              max="36"
              value={prefs.size || 22}
              onChange={(e) => settings({ size: +e.target.value })}
            />
          </label>
          <label>
            Interlinia
            <input
              type="range"
              min="1.25"
              max="2.4"
              step=".05"
              value={prefs.spacing || 1.7}
              onChange={(e) => settings({ spacing: +e.target.value })}
            />
          </label>
        </section>
      )}
      {!readings &&
        translations.length > 0 &&
        (!local || translations.length > 1) &&
        (translations.length === 1 ? (
          <small>{translations[0].name}</small>
        ) : (
          <select
            aria-label="Przekład"
            value={ver}
            onChange={(e) => {
              V(e.target.value);
              D(undefined);
            }}
          >
            {translations.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        ))}
      {(readings || !!ch) && (
        <div className="between">
          <Icon title="Poprzedni" onClick={() => move(-1)}>
            <ChevronLeft />
          </Icon>
          {readings ? (
            <input
              aria-label="Data czytań"
              type="date"
              value={date}
              onChange={(e) => e.target.value && A(e.target.value)}
            />
          ) : (
            <h2 className="chapterHeading">
              {nativeChapter ? name + " · " + ch : ref}
            </h2>
          )}
          <Icon title="Następny" onClick={() => move(1)}>
            <ChevronRight />
          </Icon>
        </div>
      )}
      {readings && (
        <div
          className="readingWeek"
          role="group"
          aria-label="Dzisiaj i siedem kolejnych dni"
        >
          {Array.from({ length: 8 }, (_, n) => {
            const key = shift(today, n);
            return (
              <button
                key={key}
                aria-label={dateLabel(key)}
                aria-pressed={date === key}
                onClick={() => A(key)}
              >
                <span>
                  {n === 0
                    ? "Dziś"
                    : dateLabel(key, { weekday: "short" }).replace(".", "")}
                </span>
                <strong>{+key.slice(-2)}</strong>
              </button>
            );
          })}
        </div>
      )}
      {!readings && book < 0 && (
        <>
          <SearchBox
            q={q}
            set={Q}
            open={chapter}
            installed={true}
            chaptersFor={chaptersFor}
          />
          {!q &&
            (lib.rows.length ? (
              lib.control
            ) : (
              <details>
                <summary>Opcjonalnie · czytanie offline</summary>
                {lib.control}
              </details>
            ))}
        </>
      )}
      {!readings && book >= 0 && (
        <button
          className="gold"
          onClick={() => {
            B(-1);
            H(0);
            Q("");
            focusVerse([]);
          }}
        >
          Szukaj w całej Biblii
        </button>
      )}
      {(onlineBT || local) && code === "Est" && (
        <small>
          W tym wydaniu dostępny jest tylko fragment Est 1,1a–1,1r.{" "}
          {ch === 1 && (
            <a href={chapterLink(book, 1)} target="_blank" rel="noreferrer">
              Cały rozdział w DEON
            </a>
          )}
        </small>
      )}
      {ch &&
      target[0] &&
      data?.length &&
      !data.some((r) => matchesVerse(r.verse, ...target)) ? (
        <small>Brak wskazanego wersetu w tym rozdziale.</small>
      ) : null}
      {err ? (
        <div role="alert">
          {readings
            ? "Nie udało się pobrać czytań na ten dzień."
            : "Nie udało się pobrać tekstu. Sprawdź połączenie."}{" "}
          {readings && (
            <a
              className="gold"
              href={"https://niezbednik.niedziela.pl/dzien/" + date}
              target="_blank"
              rel="noreferrer"
            >
              Sprawdź kalendarz
            </a>
          )}
          <button className="chip" onClick={() => retry((x) => x + 1)}>
            Spróbuj ponownie
          </button>
        </div>
      ) : !data || (readings && lit?.day !== date) ? (
        <div className="loading" />
      ) : readings ? (
        <>
          <h2>{lit?.name || dateLabel(date)}</h2>
          {lit?.feast}
          {lit?.automatic && (
            <small>
              Tekst z Biblii Tysiąclecia · Pallottinum 2002. Pokazujemy pełne
              wersety. {date.endsWith("-12-25") && "Msza w dzień. "}
              <a
                className="gold"
                href={"https://niezbednik.niedziela.pl/dzien/" + date}
                target="_blank"
                rel="noreferrer"
              >
                Sigla i warianty mszy
              </a>
            </small>
          )}
          {parts
            .filter(
              (s) =>
                lit?.parts?.[s]?.ref ||
                lit?.parts?.[s]?.text ||
                lit?.parts?.[s]?.refrain,
            )
            .map((s) => {
              let r = lit?.parts?.[s];
              return (
                <section
                  id={s}
                  key={s}
                  data-day={lit?.day}
                  className="card dailyPart"
                >
                  <strong>{s}</strong>
                  {r?.ref && <p className="gold">{r.ref}</p>}
                  {!r?.text && r?.ref && (
                    <small>
                      Nie udało się dopasować tekstu do tych siglów.{" "}
                      <a
                        href={"https://niezbednik.niedziela.pl/dzien/" + date}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Sprawdź czytanie
                      </a>
                    </small>
                  )}
                  {r?.refrain && <b>{r.refrain}</b>}
                  {r?.text && (
                    <button
                      className="verse"
                      style={{
                        fontSize: prefs.size || 22,
                        lineHeight: prefs.spacing || 1.7,
                      }}
                      onClick={() => select({ ...r, share: lit?.share })}
                    >
                      {r.verses?.length
                        ? r.verses.map((v: Row, j: number) => (
                            <Fragment key={v.id}>
                              <small>
                                {v.chapter !== r.verses[0].chapter &&
                                v.chapter !== r.verses[j - 1]?.chapter
                                  ? v.chapter + "," + v.verse
                                  : v.verse}
                              </small>
                              {v.text}{" "}
                            </Fragment>
                          ))
                        : r.text}
                    </button>
                  )}
                </section>
              );
            })}
          {!choose && lit?.parts?.Ewangelia?.text && (
            <button
              className="primary"
              onClick={() =>
                pray({
                  ref: lit?.parts?.Ewangelia?.ref,
                  text: lit?.parts?.Ewangelia?.text,
                })
              }
            >
              Rozpocznij Bible Study
            </button>
          )}
        </>
      ) : (
        <>
          {book < 0 && (
            <>
              {!q && (
                <>
                  <div className="flex">
                    <button
                      className="chip"
                      onClick={() => open("Zapisane fragmenty")}
                    >
                      Zakładki i ulubione
                    </button>
                  </div>
                  {history.length > 0 && (
                    <details>
                      <summary>Ostatnio czytane · {history[0].ref}</summary>
                      {history.map((r) => (
                        <Line
                          key={r.id}
                          title={r.ref}
                          click={() => chapter(r.b, r.c)}
                        />
                      ))}
                    </details>
                  )}
                  <div className="tabs">
                    <button aria-pressed={!nt} onClick={() => N(false)}>
                      Stary Testament
                    </button>
                    <button aria-pressed={nt} onClick={() => N(true)}>
                      Nowy Testament
                    </button>
                  </div>
                </>
              )}
              <div>
                {(q
                  ? found
                  : books.map((_, i) => i).filter((i) => i >= 46 === nt)
                )
                  .filter((i) => chaptersFor(i) > 0)
                  .map((i) => (
                    <Line
                      key={i}
                      title={books[i][0]}
                      sub={books[i][1]}
                      click={() => {
                        B(i);
                        Q("");
                      }}
                    />
                  ))}
              </div>
            </>
          )}
          {book >= 0 && !ch && (
            <>
              <h2>{name}</h2>
              <div className="chapters">
                {Array.from({ length: +count }, (_, i) => (
                  <button
                    className="chip"
                    key={i}
                    onClick={() => chapter(book, i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </>
          )}
          {ch > 0 && !data.length && (
            <>
              {code !== "Est" && (
                <p>Ten rozdział jest niedostępny w wybranym przekładzie.</p>
              )}
              {chapterLink(book, ch) && (
                <a
                  className="secondary"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={chapterLink(book, ch, target[0])}
                >
                  Czytaj {ref} w DEON
                </a>
              )}

              {choose && (
                <button className="chip" onClick={() => choose({ ref })}>
                  Wybierz {ref} do modlitwy
                </button>
              )}
            </>
          )}
          {(local || onlineBT) && book >= 0 && code === "Syr" && !ch && (
            <details>
              <summary>Prolog</summary>
              {(local ? lib.rows : data)
                .filter((v) => v.book === "Syr" && !v.chapter)
                .map((r) => (
                  <p className="serif" key={r.id}>
                    {r.text}
                  </p>
                ))}
            </details>
          )}
          {q && !!data.length && (
            <small role="status">Znalezione wersety · {data.length}</small>
          )}
          {(q ? data.slice(0, limit) : ch ? data : []).map((r) => {
            let sig = r.book + " " + r.chapter + ", " + r.verse,
              mark = d.bible_bookmarks.find(
                (x) => x.ref === sig && x.translation === bookmarkEdition,
              );
            return (
              <Fragment key={r.id}>
                <button
                  data-hit={
                    !!ch && !!target[0] && matchesVerse(r.verse, ...target)
                  }
                  className="verse"
                  style={{
                    fontSize: prefs.size || 22,
                    lineHeight: prefs.spacing || 1.7,
                    background: mark?.color,
                  }}
                  onClick={() =>
                    select({
                      ref: sig,
                      text: r.text,
                      translation: bookmarkEdition,
                      share: translation?.share,
                    })
                  }
                >
                  <small>{ch ? r.verse : sig}</small>
                  {q && !lookup ? <Highlight text={r.text} q={q} /> : r.text}
                </button>
                {q && !lookup && r.chapter > 0 && (
                  <button
                    className="gold verseContext"
                    onClick={() =>
                      chapter(
                        books.findIndex((b) => b[1] === r.book),
                        r.chapter,
                        String(r.verse),
                      )
                    }
                  >
                    Czytaj rozdział · {r.book} {r.chapter}{" "}
                    <ChevronRight size={16} />
                  </button>
                )}
              </Fragment>
            );
          })}
          {q && data.length > limit && (
            <button className="secondary" onClick={() => more(limit + 40)}>
              Pokaż kolejne wersety
            </button>
          )}
          {searching && <small role="status">Szukam w 73 księgach…</small>}
          {q && !searching && !data.length && !found.length && !lookup && (
            <p>Brak wyników. Spróbuj krótszej frazy lub podaj sigla.</p>
          )}
          {lookup && !data.length && (
            <small>Brak tego fragmentu w wybranym przekładzie.</small>
          )}
        </>
      )}
    </div>
  );
}
export function Passage() {
  const { dialog, d, save, open, notify, pray, guard } = useApp();
  let item = dialog.item,
    old = d.bible_bookmarks.find(
      (r) =>
        !r.history && r.ref === item.ref && r.translation === item.translation,
    );
  const [r, U] = useState<Row>(old || item);
  return (
    <div className="stack">
      <h2>{r.ref}</h2>
      <p className="serif">{r.text}</p>
      <div className="flex">
        {["#685331", "#2e5144", "#513856", "transparent"].map((c, i) => (
          <button
            className="chip"
            key={c}
            aria-label={["Złoty", "Zielony", "Fioletowy", "Bez koloru"][i]}
            aria-pressed={r.color === c}
            style={{ background: c }}
            onClick={() => U({ ...r, color: c })}
          >
            {i === 3 ? "Usuń kolor" : "Aa"}
          </button>
        ))}
        <Icon
          title="Ulubione"
          onClick={() => U({ ...r, favorite: !r.favorite })}
        >
          <Heart fill={r.favorite ? "currentColor" : "none"} />
        </Icon>
      </div>
      <textarea
        placeholder="Prywatna notatka"
        value={r.note || ""}
        onChange={(e) => U({ ...r, note: e.target.value })}
      />
      <button
        className="primary"
        onClick={() =>
          guard(() => {
            save("bible_bookmarks", {
              ref: r.ref,
              text: r.text,
              translation: r.translation,
              share: r.share,
              color: r.color,
              note: r.note,
              favorite: r.favorite,
              events: old?.events?.length ? old.events : [Date.now()],
              id: old?.id,
            });
            open("");
            notify("Zapisano fragment");
          })
        }
      >
        Zapisz fragment
      </button>
      <button
        className="secondary"
        onClick={() => pray({ ref: r.ref, text: r.text })}
      >
        Módl się tym fragmentem
      </button>
      {r.share && (
        <>
          <button onClick={() => share(r.text + " — " + r.ref, notify)}>
            Udostępnij
          </button>
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(r.text)
                .then(() => notify("Skopiowano"))
            }
          >
            Kopiuj
          </button>
        </>
      )}
      {old && (
        <button
          onClick={() => {
            save("bible_bookmarks", old, true);
            open("");
          }}
        >
          Usuń zakładkę
        </button>
      )}
    </div>
  );
}
export function Admin() {
  let { today, repo, d, save, notify } = useApp(),
    [date, A] = useState(today),
    [reports, R] = useState<Row[]>([]),
    [accounts, U] = useState<Row[]>([]),
    [counts, K] = useState<Row>({});
  const sample = {
    day: date,
    name: "",
    feast: "",
    word: { text: "", ref: "", share: false },
    share: false,
    parts: Object.fromEntries(
      parts.map((s) => [s, { ref: "", text: "", refrain: "" }]),
    ),
  };
  let [json, J] = useState(
    JSON.stringify(
      d.daily_readings.find((r) => r.day === today) || sample,
      null,
      2,
    ),
  );
  async function run(fn: () => Promise<void>) {
    try {
      await fn();
      notify("Gotowe");
    } catch {
      notify("Sprawdź format danych i uprawnienia.");
    }
  }
  async function refresh() {
    if (repo.online) {
      R(unwrap(await db!.from("reports").select("*")) || []);
      U(unwrap(await db!.from("profiles").select("owner,handle")) || []);
      K(unwrap(await db!.rpc("totals")));
    }
  }
  useEffect(() => {
    run(refresh);
  }, []);
  return (
    <div className="stack">
      <PlanAdmin />
      <h2>Kalendarz liturgiczny i słowo dnia</h2>
      <input
        type="date"
        value={date}
        onChange={(e) => {
          let day = e.target.value;
          A(day);
          run(async () => {
            let row = repo.online
              ? unwrap(
                  await db!
                    .from("daily_readings")
                    .select("*")
                    .eq("day", day)
                    .maybeSingle(),
                )
              : d.daily_readings.find((r) => r.day === day);
            J(JSON.stringify(row || { ...sample, day }, null, 2));
          });
        }}
      />
      <textarea rows={16} value={json} onChange={(e) => J(e.target.value)} />
      <button
        className="primary"
        onClick={() =>
          run(async () => {
            let row = { ...JSON.parse(json), day: date };
            if (!repo.online)
              row.id = d.daily_readings.find((x) => x.day === date)?.id || id();
            if (!row.parts || !row.name) throw Error();
            if (repo.online) {
              unwrap(
                await db!
                  .from("daily_readings")
                  .upsert(row, { onConflict: "day" }),
              );
              await repo.sync();
            } else await save("daily_readings", row);
          })
        }
      >
        Zapisz dzień
      </button>
      <h2>Import przekładu JSON</h2>
      <input
        type="file"
        accept=".json"
        onChange={(e) => {
          let f = e.target.files?.[0];
          if (f)
            run(async () => {
              let t = JSON.parse(await f.text());
              if (
                !t.name ||
                !t.verses?.length ||
                !t.verses.every(
                  (r: Row) =>
                    books.some(
                      (b) =>
                        b[1] === r.book && r.chapter >= 1 && r.chapter <= +b[2],
                    ) &&
                    r.verse > 0 &&
                    typeof r.text === "string",
                )
              )
                throw Error();
              let tr = { name: t.name, id: id(), share: !!t.share };
              if (repo.online) {
                unwrap(await db!.from("bible_translations").insert(tr));
                try {
                  for (let i = 0; i < t.verses.length; i += 400)
                    unwrap(
                      await db!
                        .from("bible_verses")
                        .insert(
                          t.verses
                            .slice(i, i + 400)
                            .map((r: Row) => ({ ...r, translation: tr.id })),
                        ),
                    );
                } catch (e) {
                  await db!.from("bible_translations").delete().eq("id", tr.id);
                  throw e;
                }
                await repo.sync();
              } else {
                await save("bible_translations", tr);
                for (let r of t.verses)
                  await save("bible_verses", { ...r, translation: tr.id });
              }
            });
        }}
      />
      {d.bible_translations.map((t) => (
        <button
          key={t.id}
          onClick={() => {
            if (confirm("Usunąć przekład?"))
              save("bible_translations", t, true);
          }}
        >
          {t.name} · Usuń
        </button>
      ))}
      <h2>Moderacja</h2>
      {d.moment_reports
        .filter((r) => !r.resolved)
        .map((r) => (
          <article className="card stack" key={r.id}>
            <strong>Zgłoszony Moment</strong>
            <small>Autor · {r.peer}</small>
            {[true, false].map((remove_photo) => (
              <button
                key={String(remove_photo)}
                onClick={async () => {
                  if (repo.online) {
                    const { error } = await db!.rpc("moderate_moment", {
                      report_id: r.id,
                      remove_photo,
                    });
                    if (error)
                      return notify("Nie udało się rozpatrzyć zgłoszenia.");
                    await repo.sync();
                  } else {
                    if (remove_photo)
                      await save("moments", { id: r.moment }, true);
                    await save("moment_reports", { ...r, resolved: true });
                  }
                }}
              >
                {remove_photo ? "Usuń publikację" : "Zamknij zgłoszenie"}
              </button>
            ))}
          </article>
        ))}
      {reports.map((r) => (
        <button
          key={r.id}
          onClick={() =>
            run(async () => {
              unwrap(await db!.rpc("moderate", { report: r.id }));
              await refresh();
            })
          }
        >
          {r.caption} · Usuń zgłoszony post
        </button>
      ))}
      <h2>Konta i statystyki</h2>
      <p>
        Konta — {counts.users || 0} · Spotkania — {counts.sessions || 0}
      </p>
      {accounts.map((r) => (
        <button
          key={r.owner}
          onClick={() =>
            run(async () => {
              if (confirm("Zablokować konto?"))
                unwrap(await db!.rpc("suspend_user", { person: r.owner }));
            })
          }
        >
          @{r.handle} · Zablokuj
        </button>
      ))}
    </div>
  );
}
