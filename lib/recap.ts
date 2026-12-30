import { stats, books, day, type Row } from "./core.ts";
function top(items: string[]) {
  const freq = new Map<string, number>();
  items.forEach((x) => freq.set(x, (freq.get(x) || 0) + 1));
  return [...freq].sort((a, b) => b[1] - a[1])[0];
}
export function recap(
  d: Record<string, Row[]>,
  period: string,
  today: string,
  uid: string,
) {
  const inside = (s: string) => s?.startsWith(period) && s <= today;
  const rows = d.prayer_sessions.filter((r) => inside(r.day)),
    s = stats(rows, today);
  const refs = [
    ...rows.map((r) => r.ref),
    ...d.bible_bookmarks.flatMap((r) =>
      (r.events || [r.visited])
        .filter((v: number) => v && inside(day(new Date(v))))
        .map(() => r.ref),
    ),
  ].filter(Boolean);
  const book = top(
    refs
      .map((ref) => books.find((b) => ref.startsWith(b[1] + " "))?.[0])
      .filter(Boolean) as string[],
  );
  const favorite = top(
    refs.filter((r) => books.some((b) => r.startsWith(b[1] + " "))),
  );
  const common = Math.max(
    0,
    ...d.shared_streaks.map(
      (p) =>
        stats(
          (p.days || []).filter(inside).map((day: string) => ({ day })),
          today,
        ).best,
    ),
  );
  const journal =
    rows.filter((r) => r.note?.trim()).length +
    d.memory_reflections.filter((r) => inside(r.day)).length;
  const intentions = new Set([
    ...rows.flatMap((r) => r.intentions || []),
    ...d.intention_prayers
      .filter((r) => r.owner === uid && inside(r.day))
      .map((r) => r.intent),
  ]).size;
  const slides: Row[] = [];
  function add(value: number | string, label: string, safe = false) {
    if (value) slides.push({ value, label, safe });
  }
  add(s.days.length, "Dni modlitwy", true);
  if (s.total)
    add(
      [
        Math.floor(s.total / 3600) + " godz.",
        (Math.floor(s.total / 60) % 60) + " min",
        (s.total % 60) + " s",
      ]
        .filter((x) => !x.startsWith("0 "))
        .join(" "),
      "Zmierzony czas",
      true,
    );
  add(s.best, "Najdłuższa seria w dniach", true);
  if (period.length === 4) {
    if (book) add(book[0], "Księga, do której wracasz");
    if (favorite && favorite[1] > 1)
      add(favorite[0], "Najczęściej wybierany fragment");
    add(common, "Najdłuższa wspólna seria w dniach");
  }
  add(journal, "Zapisane refleksje", true);
  add(intentions, "Intencje otoczone modlitwą");
  return slides;
}
export async function storyImage(period: string, values: Row[]) {
  let canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext("2d")!;
  await document.fonts.ready;
  async function image(src: string) {
    let img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  const sky = await image("/dusk.webp");
  c.fillStyle = "#080807";
  c.fillRect(0, 0, 1080, 1920);
  c.drawImage(sky, -1800, 680, 3600, 1440);
  let fade = c.createLinearGradient(0, 680, 0, 1920);
  fade.addColorStop(0, "#080807");
  fade.addColorStop(0.4, "#080807dd");
  fade.addColorStop(0.86, "#08080722");
  fade.addColorStop(1, "#080807e6");
  c.fillStyle = fade;
  c.fillRect(0, 680, 1080, 1240);
  c.drawImage(await image("/logo.svg"), 475, 135, 130, 130);
  c.textAlign = "center";
  c.fillStyle = "#e8d5b5";
  c.font = '500 33px "Inter Variable"';
  c.fillText("N A M I O T   S P O T K A N I A", 540, 333);
  c.fillStyle = "#fff";
  c.font = '500 74px "Lora Variable"';
  c.fillText(period, 540, 484, 955);
  values.forEach(({ value, label }, i) => {
    let y = 1000 + (i - (values.length - 1) / 2) * 212;
    c.fillStyle = "#fff";
    c.font = '540 108px "Inter Variable"';
    c.fillText(String(value), 540, y, 930);
    c.fillStyle = "#e8d5b5";
    c.font = '430 40px "Inter Variable"';
    c.fillText(label, 540, y + 66, 950);
  });
  c.font = '400 35px "Inter Variable"';
  c.fillText("namiot-spotkania.online", 540, 1810);
  return new File(
    [
      await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej())),
      ),
    ],
    "namiot-spotkania.png",
    { type: "image/png" },
  );
}
