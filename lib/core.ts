export const zone = "Europe/Warsaw";
export function day(d = new Date(), tz = zone) {
  return d.toLocaleDateString("sv-SE", { timeZone: tz });
}
export function shift(s: string, n: number) {
  let d = new Date(s + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function dateLabel(
  s: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
  },
) {
  let t = new Date(s + "T12:00Z").toLocaleDateString("pl-PL", {
    ...options,
    timeZone: zone,
  });
  return t[0].toUpperCase() + t.slice(1);
}
export function stats(rows: Row[], today = day()) {
  let days = [
      ...new Set<string>(rows.map((r) => r.day).filter((d) => d <= today)),
    ].sort(),
    run = 0,
    best = 0;
  days.forEach((v, i) => {
    run = i && shift(days[i - 1], 1) === v ? run + 1 : 1;
    best = Math.max(run, best);
  });
  return {
    days,
    best,
    current: days.length && days.at(-1)! >= shift(today, -1) ? run : 0,
    total: rows.reduce((n, r) => n + (r.seconds || 0), 0),
  };
}
export function duration(sec: number) {
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export type Row = Record<string, any>;
export const books =
  "Księga Rodzaju|Rdz|50;Księga Wyjścia|Wj|40;Księga Kapłańska|Kpł|27;Księga Liczb|Lb|36;Księga Powtórzonego Prawa|Pwt|34;Księga Jozuego|Joz|24;Księga Sędziów|Sdz|21;Księga Rut|Rt|4;1 Księga Samuela|1 Sm|31;2 Księga Samuela|2 Sm|24;1 Księga Królewska|1 Krl|22;2 Księga Królewska|2 Krl|25;1 Księga Kronik|1 Krn|29;2 Księga Kronik|2 Krn|36;Księga Ezdrasza|Ezd|10;Księga Nehemiasza|Ne|13;Księga Tobiasza|Tb|14;Księga Judyty|Jdt|16;Księga Estery|Est|10;1 Księga Machabejska|1 Mch|16;2 Księga Machabejska|2 Mch|15;Księga Hioba|Hi|42;Księga Psalmów|Ps|150;Księga Przysłów|Prz|31;Księga Koheleta|Koh|12;Pieśń nad Pieśniami|Pnp|8;Księga Mądrości|Mdr|19;Mądrość Syracha|Syr|51;Księga Izajasza|Iz|66;Księga Jeremiasza|Jr|52;Lamentacje|Lm|5;Księga Barucha|Ba|6;Księga Ezechiela|Ez|48;Księga Daniela|Dn|14;Księga Ozeasza|Oz|14;Księga Joela|Jl|4;Księga Amosa|Am|9;Księga Abdiasza|Ab|1;Księga Jonasza|Jon|4;Księga Micheasza|Mi|7;Księga Nahuma|Na|3;Księga Habakuka|Ha|3;Księga Sofoniasza|So|3;Księga Aggeusza|Ag|2;Księga Zachariasza|Za|14;Księga Malachiasza|Ml|3;Ewangelia wg św. Mateusza|Mt|28;Ewangelia wg św. Marka|Mk|16;Ewangelia wg św. Łukasza|Łk|24;Ewangelia wg św. Jana|J|21;Dzieje Apostolskie|Dz|28;List do Rzymian|Rz|16;1 List do Koryntian|1 Kor|16;2 List do Koryntian|2 Kor|13;List do Galatów|Ga|6;List do Efezjan|Ef|6;List do Filipian|Flp|4;List do Kolosan|Kol|4;1 List do Tesaloniczan|1 Tes|5;2 List do Tesaloniczan|2 Tes|3;1 List do Tymoteusza|1 Tm|6;2 List do Tymoteusza|2 Tm|4;List do Tytusa|Tt|3;List do Filemona|Flm|1;List do Hebrajczyków|Hbr|13;List św. Jakuba|Jk|5;1 List św. Piotra|1 P|5;2 List św. Piotra|2 P|3;1 List św. Jana|1 J|5;2 List św. Jana|2 J|1;3 List św. Jana|3 J|1;List św. Judy|Jud|1;Apokalipsa św. Jana|Ap|22"
    .split(";")
    .map((s) => s.split("|"));
export const parts = [
  "Pierwsze czytanie",
  "Psalm",
  "Drugie czytanie",
  "Aklamacja",
  "Ewangelia",
];
export const stages = [
  [
    "Wyciszenie",
    "Usiądź wygodnie. Zrób kilka spokojnych oddechów. Pomyśl, że Bóg jest tutaj z Tobą.",
  ],
  [
    "Modlitwa do Ducha Świętego",
    "Duchu Święty, otwórz moje serce. Pomóż mi usłyszeć to, co Bóg mówi dziś do mnie.",
  ],
  [
    "Czytanie Słowa Bożego",
    "Przeczytaj fragment powoli. Wróć do zdania, które przyciąga Twoją uwagę.",
  ],
  [
    "Rozważanie",
    "Które słowa szczególnie mnie poruszyły? Co Bóg chce mi dzisiaj powiedzieć?",
  ],
  [
    "Rozmowa z Bogiem",
    "Jak mogę odpowiedzieć na to Słowo? Za co chcę dzisiaj podziękować?",
  ],
  ["Postanowienie", "Wybierz jedną konkretną rzecz, którą zrobisz dzisiaj."],
  [
    "Zakończenie",
    "Podziękuj Bogu za ten czas. Zakończ modlitwę znakiem krzyża.",
  ],
];
