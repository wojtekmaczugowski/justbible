import { db } from "./data";
import { parts, type Row, day, shift } from "./core";
import { reference, type Verse } from "./scripture";
import { readEdition } from "./edition";
import calendar from "./reading-calendar.json";

type Refs = Record<string, string>;
const requests = new Map<string, Promise<Refs>>();
let week:
  | { today: string; expires: number; data: Promise<Map<string, Refs>> }
  | undefined;
async function calendarWeek(today: string) {
  const map = new Map<string, Refs>();
  if (db && navigator.onLine) {
    const { data } = await db
      .from("reading_calendar")
      .select("day,refs")
      .gte("day", today)
      .lte("day", shift(today, 7))
      .abortSignal(AbortSignal.timeout(4500));
    for (const row of data || []) map.set(row.day, row.refs);
  }
  return map;
}
async function getRefs(date: string): Promise<Refs> {
  const today = day();
  if (!week || week.today !== today || week.expires < Date.now()) {
    requests.clear();
    week = {
      today,
      expires: Date.now() + 15 * 60000,
      data: calendarWeek(today).catch(() => new Map()),
    };
  }
  const synced = (await week.data).get(date);
  if (synced) return synced;
  const bundled: Refs | undefined = (calendar as Record<string, Refs>)[date];
  if (bundled) return bundled;
  const previous = requests.get(date);
  if (previous) return previous;
  const pending = fetch(
    process.env.NEXT_PUBLIC_SUPABASE_URL +
      "/functions/v1/reading-refs?date=" +
      date,
    {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "" },
      signal: AbortSignal.timeout(12000),
    },
  )
    .then(async (res) => {
      if (!res.ok) throw Error("Brak siglów");
      return (await res.json()) as Refs;
    })
    .catch((err) => {
      requests.delete(date);
      throw err;
    });
  requests.set(date, pending);
  return pending;
}

// The PDF numbers whole verses, so merge repeated parts such as 3b and 3c.
export async function passage(raw: string) {
  const ref = raw
    .replace(/^por\.\s*/i, "")
    .replace(/\([^()]*\)/g, "")
    .replace(/[–—]/g, "-")
    .replace(/(\d)[a-e]+/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const head = ref.match(/^(.+?)\s*(\d+)\s*,\s*(.+)$/);
  if (!head) return [];
  const book = reference(head[1] + " " + head[2]);
  if (!book) return [];
  const result = new Map<string, Verse>();
  let chapter = book.chapter;
  const sections = head[3].split(/\s*;\s*/);
  for (const [j, section] of sections.entries()) {
    let body = section;
    const start = section.match(/^(\d+)\s*,\s*(.+)$/);
    if (j && start) {
      chapter = +start[1];
      body = start[2];
    }
    for (const range of body.split(/\s*(?:\.|\+|\bi\b)\s*/).filter(Boolean)) {
      const m = range.trim().match(/^(\d+)(?:\s*-\s*(?:(\d+)\s*,\s*)?(\d+))?$/);
      if (!m) return [];
      const last = m[2] ? +m[2] : chapter,
        lo = +m[1],
        hi = +(m[3] || m[1]);
      if (chapter < 1 || last < chapter || last > 150) return [];
      for (let c = chapter; c <= last; c++) {
        const rows = (await readEdition(book.i, c, "")).filter(
          (v) =>
            (c !== chapter || parseInt(v.verse) >= lo) &&
            (c !== last || parseInt(v.verse) <= hi),
        );
        if (
          !rows.length ||
          (c === chapter && parseInt(rows[0].verse) !== lo) ||
          (c === last && parseInt(rows[rows.length - 1].verse) !== hi)
        )
          return [];
        rows.forEach((v) => result.set(v.id, v));
      }
      chapter = last;
    }
  }
  return [...result.values()];
}

export async function dailyReadings(date: string, manual?: Row) {
  const refs = manual ? {} : await getRefs(date);
  const keys = [
    "1. czytanie",
    "Psalm",
    "2. czytanie",
    "Aklamacja",
    "Ewangelia",
  ];
  const sections: Row = {};
  await Promise.all(
    parts.map(async (label, i) => {
      const r = manual?.parts?.[label];
      const ref = r?.ref || refs[keys[i]]?.replace(/\s*\(R\.:.*$/, "");
      if (r?.text) {
        sections[label] = r;
        return;
      }
      if (!ref) return;
      const verses = await passage(ref);
      sections[label] = {
        ref,
        verses,
        text: verses.map((v) => v.text).join(" "),
      };
    }),
  );
  return {
    ...manual,
    day: date,
    automatic: !manual,
    parts: sections,
    share: manual?.share ?? false,
  };
}
