import { stats, shift, type Row } from "./core.ts";
export function dailyWord(d: Record<string, Row[]>, today: string) {
  let word = d.daily_readings.find((r) => r.day === today)?.word;
  if (!word?.text) word = null;
  const fallback = [
    ["Pan jest moim pasterzem, niczego mi nie zabraknie.", "Ps 23, 1"],
    ["Twoje słowo oświetla moje kroki i rozjaśnia moją drogę.", "Ps 119, 105"],
    ["W Tobie, Boże, moja dusza odnajduje ciszę.", "Ps 62, 2"],
    [
      "Panie, pokaż mi swoje drogi. Naucz mnie chodzić Twoimi ścieżkami.",
      "Ps 25, 4",
    ],
  ][(Number(today.slice(-2)) + 1) % 4];
  return {
    text: word?.text || fallback[0],
    ref: word?.ref || fallback[1],
    share: !word || word.share,
    paraphrase: !word,
  };
}
export const links = {
  word: "/?screen=word",
  regularity: "/?screen=calendar",
  prayer: "/?screen=prayer",
  readings: "/?screen=readings",
  pair: "/?screen=friends",
};
export function widgets(
  d: Record<string, Row[]>,
  today: string,
  uid: string,
  peer?: string,
) {
  const s = stats(d.prayer_sessions, today),
    pair = d.shared_streaks.find(
      (r) =>
        r.status === "ok" &&
        [r.owner, r.peer].includes(peer) &&
        [r.owner, r.peer].includes(uid),
    ),
    p = d.profiles.find((r) => r.owner === peer);
  return {
    word: dailyWord(d, today),
    regularity: {
      series: s.current,
      week: Array.from({ length: 7 }, (_, i) =>
        s.days.includes(shift(today, i - 6)),
      ),
      today: s.days.includes(today),
    },
    pair:
      pair && p
        ? {
            name: p.name,
            avatar: p.avatar,
            days: stats(
              (pair.days || []).map((day: string) => ({ day })),
              today,
            ).current,
            done: !!pair.other,
          }
        : null,
    links,
  };
}
