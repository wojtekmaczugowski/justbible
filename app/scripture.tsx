"use client";
import { get, set, del } from "idb-keyval";
import { useEffect, useState, useMemo } from "react";
import { BookOpen, Download, Search, X } from "lucide-react";
import {
  fold,
  indexVerses,
  localBible,
  readBT,
  reference,
  type Verse,
} from "../lib/scripture";

export function useLibrary(
  key: string,
  enabled: boolean,
  change: (id: string) => void,
) {
  const [rows, R] = useState<Verse[]>([]),
    [progress, P] = useState(-1),
    [error, E] = useState("");
  const slot = "bt1-" + key;
  const search = useMemo(() => indexVerses(rows), [rows]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    get<Verse[]>(slot)
      .then((r) => {
        if (active && r?.length) {
          R(r);
          change(localBible);
        }
      })
      .catch(() => E("Nie można otworzyć biblioteki urządzenia."));
    return () => {
      active = false;
    };
  }, [slot, enabled]);
  async function upload(file?: File) {
    if (!file) return;
    E("");
    P(0);
    try {
      const map = await (await fetch("/bt-map.json")).json();
      const data = await readBT(await file.arrayBuffer(), map, P);
      await set(slot, data);
      R(data);
      change(localBible);
    } catch (e) {
      E(
        e instanceof Error && e.message.startsWith("Wybierz")
          ? e.message
          : "Nie udało się dodać Biblii. Sprawdź plik i wolne miejsce na urządzeniu.",
      );
    } finally {
      P(-1);
    }
  }
  const control = (
    <div className="bibleLocal">
      {rows.length ? (
        <details>
          <summary>
            <BookOpen size={17} /> Biblia Tysiąclecia · offline
          </summary>
          <small>
            Pallottinum · PISMO-SW 3.0 BETA · 2002. Tekst z Twojego PDF-u. W
            Księdze Estery dostępne są tylko wersety 1,1a–1,1r. Numeracja
            pochodzi z pliku.
          </small>
          <button
            className="danger"
            onClick={async () => {
              if (
                confirm(
                  "Usunąć przekład z tego urządzenia? Zakładki pozostaną.",
                )
              ) {
                await del(slot);
                R([]);
                change("");
              }
            }}
          >
            Usuń lokalną kopię
          </button>
        </details>
      ) : progress >= 0 ? (
        <div role="status">
          Przygotowuję wersety · {progress}%
          <progress max={100} value={progress} />
        </div>
      ) : (
        <label className="importBT">
          <Download size={20} />
          <span>
            Dodaj Biblię Tysiąclecia
            <small>
              Wybierz PDF Pallottinum · 1974 strony. Plik zostaje na urządzeniu.
            </small>
          </span>
          <input
            aria-label="Wybierz PDF Biblii"
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
  return { control, rows, search };
}
export function SearchBox({
  q,
  set,
  open,
  installed,
  chaptersFor,
}: {
  q: string;
  set: (s: string) => void;
  open: (i: number, c: number, v?: string, end?: string) => void;
  installed: boolean;
  chaptersFor: (i: number) => number;
}) {
  const ref = reference(q);
  const valid = ref && ref.chapter > 0 && ref.chapter <= chaptersFor(ref.i);
  function submit() {
    if (valid) open(ref.i, ref.chapter, ref.from, ref.to);
  }
  return (
    <div className="findWord">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Search size={20} />
        <input
          aria-label="Szukaj w Biblii"
          type="search"
          autoComplete="off"
          placeholder={
            installed
              ? "Księga, fragment lub słowa…"
              : "Księga lub sigla, np. J 3,16"
          }
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        {q && (
          <button
            type="button"
            className="icon"
            aria-label="Wyczyść wyszukiwanie"
            onClick={() => set("")}
          >
            <X size={17} />
          </button>
        )}
      </form>
      {!q && (
        <div className="flex">
          {[
            "J 3,16",
            "Ps 23",
            "1 Kor 13",
            ...(installed ? ["nie lękaj się"] : []),
          ].map((s) => (
            <button className="chip" key={s} onClick={() => set(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {valid ? (
        <button className="secondary" onClick={submit}>
          <BookOpen size={18} />
          Otwórz {ref.book} {ref.chapter}
          {ref.from ? ", " + ref.from + (ref.to ? "–" + ref.to : "") : ""}
        </button>
      ) : ref ? (
        <small>
          {chaptersFor(ref.i)
            ? "Liczba rozdziałów w tej księdze: " + chaptersFor(ref.i)
            : "Brak tej księgi w wybranym przekładzie."}
        </small>
      ) : null}
    </div>
  );
}
export function Highlight({ text, q }: { text: string; q: string }) {
  const words = fold(q).split(" ");
  return (
    <>
      {text
        .split(/([\p{L}\p{N}]+)/u)
        .map((w, i) =>
          i % 2 && words.some((k) => k && fold(w).includes(k)) ? (
            <mark key={i}>{w}</mark>
          ) : (
            w
          ),
        )}
    </>
  );
}
