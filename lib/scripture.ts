import { books } from "./core.ts";
export const localBible = "b104a407-873c-4c7e-9546-11efdc334907";
export type Verse = {
  book: string;
  chapter: number;
  verse: string;
  text: string;
  id: string;
};
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const compact = (s: string) => fold(s).replaceAll(" ", "");
const names = books.map(([name, code], i) => {
  const short = fold(name)
    .replace(/\b(ksiega|list|do|sw|wg|ewangelia)\b/g, "")
    .trim();
  return [
    name,
    code,
    short,
    ...((
      {
        18: ["estera"],
        22: ["psalm", "psalmy", "psalmow"],
        45: ["malachiasz"],
        46: ["mateusz"],
        47: ["marek"],
        48: ["lukasz"],
        49: ["jan", "jana", "jn"],
        50: ["dzieje"],
        51: ["rzymian"],
        52: ["1koryntian"],
        72: ["apokalipsa"],
      } as Record<number, string[]>
    )[i] || []),
  ].map(compact);
});
export function matchBooks(q: string) {
  const key = compact(q);
  if (!key) return [];
  return names
    .map((a, i) => ({
      i,
      score: a.includes(key)
        ? 0
        : a.some((n) => n.startsWith(key))
          ? 1
          : a.some((n) => n.includes(key))
            ? 2
            : 3,
    }))
    .filter((x) => x.score < 3)
    .sort((a, b) => a.score - b.score)
    .map((x) => x.i);
}
export function reference(q: string) {
  const m = q
    .trim()
    .match(
      /^((?:[123]\s*)?[^0-9]+?)\s*(\d{1,3})(?:\s*[,.:;\s]\s*(\d{1,3}[a-z]?)(?:\s*[-–—]\s*(\d{1,3}[a-z]?))?)?$/i,
    );
  if (!m) return null;
  const i = names.findIndex((a) => a.includes(compact(m[1])));
  if (i < 0) return null;
  const from = m[3]?.toLowerCase(),
    to = m[4]?.toLowerCase();
  return { i, book: books[i][1], chapter: +m[2], from, to };
}
export function matchesVerse(v: string | number, from?: string, to?: string) {
  if (!from) return true;
  if (!to && /[a-z]/.test(from)) return String(v) === from;
  return (
    parseInt(String(v)) >= parseInt(from) &&
    parseInt(String(v)) <= parseInt(to || from)
  );
}
export type Layout = {
  sha: string;
  streams: [number, number][];
  chars: Record<number, string>;
};
export async function readBT(
  bytes: ArrayBuffer,
  map: Layout,
  progress: (n: number) => void,
) {
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== map.sha)
    throw Error(
      "Wybierz oryginalny PDF Biblia Tysiąclecia Pallotinum (1974 strony) z załącznika.",
    );
  const verses: Verse[] = [];
  const decode = (a: string) => {
    let s = "";
    for (const token of a.matchAll(/\(((?:\\.|[^\\)])*)\)|(-?\d+)/g)) {
      if (token[1] !== undefined)
        s += token[1]
          .replace(/\\([0-7]{1,3}|.)/g, (_, v: string) =>
            /^[0-7]/.test(v) ? String.fromCharCode(parseInt(v, 8)) : v,
          )
          .replace(/[\s\S]/g, (c) => map.chars[c.charCodeAt(0)] || c);
      else if (+token[2] < -130) s += " ";
    }
    return s.normalize("NFKC").trim();
  };
  let current: Verse | undefined;
  let refs = 0;
  for (let j = 0; j < map.streams.length; j += 16) {
    const pages = await Promise.all(
      map.streams.slice(j, j + 16).map(async ([pos, len]) => {
        const stream = new Blob([bytes.slice(pos, pos + len)])
          .stream()
          .pipeThrough(new DecompressionStream("deflate"));
        return new Response(stream).text();
      }),
    );
    for (const page of pages) {
      let font = "";
      for (const token of page.matchAll(/\/F(\d+) [\d.]+ Tf|\[(\(.*?)\]TJ/gs)) {
        if (token[1]) {
          font = token[1];
          continue;
        }
        if (font !== "16" && font !== "40") continue;
        const line = decode(token[2]);
        if (font === "40") {
          refs++;
          const m = line.match(/^(.+?)\s*(\d+),(\d+)([a-z]?)/);
          if (!m) throw Error("Nie rozpoznano numeracji w PDF.");
          if (
            current &&
            !current.text &&
            current.book === "Dn" &&
            current.chapter === 3 &&
            +current.verse >= 91
          )
            continue;
          const book = m[1] === "Kpl" ? "Kpł" : m[1];
          current = {
            book,
            chapter: +m[2] || (book === "Syr" ? 0 : 1),
            verse: String(+m[3]) + m[4],
            text: "",
            id: String(refs),
          };
          verses.push(current);
        } else if (current && line && !/^\d+$/.test(line)) {
          const t = current.text;
          current.text =
            t.endsWith("-") && !t.endsWith(" -")
              ? t.slice(0, -1) + line
              : t
                ? t + " " + line
                : line;
        }
      }
    }
    progress(
      Math.round(
        (Math.min(j + 16, map.streams.length) * 100) / map.streams.length,
      ),
    );
  }

  if (
    refs !== 35303 ||
    !books.every(([, c]) => verses.some((v) => v.book === c))
  )
    throw Error("Nie udało się odczytać wszystkich ksiąg.");
  return verses.filter((v) => v.text);
}
export function indexVerses(rows: Verse[]) {
  const plain = rows.map((v) => fold(v.text));
  return (query: string) => {
    const ref = reference(query);
    if (ref)
      return rows.filter(
        (v) =>
          v.book === ref.book &&
          v.chapter === ref.chapter &&
          matchesVerse(v.verse, ref.from, ref.to),
      );
    const text = fold(query);
    if (text.length < 2) return [];
    const words = text.split(" ");
    const exact: Verse[] = [],
      other: Verse[] = [];
    plain.forEach((s, i) => {
      if (s.includes(text)) exact.push(rows[i]);
      else if (words.length > 1 && words.every((w) => s.includes(w)))
        other.push(rows[i]);
    });
    return exact.concat(other);
  };
}
