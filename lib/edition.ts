import { books } from "./core";
import {
  indexVerses,
  fold,
  reference,
  matchesVerse,
  type Verse,
} from "./scripture";

const cache = new Map<number, Promise<Verse[]>>();
function loadBook(i: number): Promise<Verse[]> {
  const hit = cache.get(i);
  if (hit) return hit;
  const pending = fetch("/bt-test/" + i + ".json", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw Error("Brak księgi");
      const rows: [number, string, string, string][] = await response.json();
      return rows.map(([chapter, verse, text, id]) => ({
        book: books[i][1],
        chapter,
        verse,
        text,
        id,
      }));
    })
    .catch((e) => {
      cache.delete(i);
      throw e;
    });
  cache.set(i, pending);
  return pending;
}
let search: Promise<ReturnType<typeof indexVerses>> | undefined;
async function prepareSearch() {
  const blocks: Verse[][] = [];
  for (let i = 0; i < books.length; i += 6)
    blocks.push(
      ...(await Promise.all(
        books.slice(i, i + 6).map((_, k) => loadBook(i + k)),
      )),
    );
  return indexVerses(blocks.flat());
}
export async function readEdition(i: number, ch: number, q: string) {
  if (ch || books[i]?.[1] === "Syr")
    return (await loadBook(i)).filter((v) => v.chapter === ch);
  const ref = reference(q);
  if (ref)
    return (await loadBook(ref.i)).filter(
      (v) =>
        v.chapter === ref.chapter && matchesVerse(v.verse, ref.from, ref.to),
    );
  if (fold(q).length < 2) return [];
  search ??= prepareSearch().catch((e) => {
    search = undefined;
    throw e;
  });
  return (await search)(q);
}
