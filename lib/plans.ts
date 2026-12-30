import { books, type Row } from "./core.ts";
const chapters = books.flatMap(([, b, n]) =>
  Array.from({ length: +n }, (_, i) => b + " " + (i + 1)),
);
function divide(list: string[], n: number) {
  return Array.from({ length: n }, (_, i) =>
    list.slice(
      Math.floor((i * list.length) / n),
      Math.floor(((i + 1) * list.length) / n),
    ),
  );
}
const series = (s: string) => s.split("|").map((x) => [x]);
const gospel = chapters.filter((x) => /^(Mt|Mk|Łk|J) /.test(x));
const questions = [
  "Co zatrzymało dziś moją uwagę?",
  "Jak ten fragment łączy się z moim życiem?",
  "Co chcę powiedzieć Bogu po tej lekturze?",
  "Jaką jedną rzecz mogę dziś zrobić dla drugiej osoby?",
  "Co jest dla mnie trudne w tym tekście?",
  "Za co chcę dziś podziękować?",
  "Do których słów zechcę wrócić wieczorem?",
];
const titles = [
  "Zatrzymaj się",
  "Usłysz Słowo",
  "Otwórz serce",
  "Zrób krok",
  "Zadaj pytanie",
  "Zauważ dobro",
  "Zabierz ze sobą",
];
const specs: [string, string, number, string[][]][] = [
  [
    "Pierwsze 7 dni ze Słowem",
    "Od opisu stworzenia po spotkanie w drodze do Emaus.",
    6,
    series("Rdz 1|Ps 23|Mk 1|Mt 6|Łk 15|J 15|Łk 24"),
  ],
  [
    "Poznaj Jezusa – 30 dni",
    "Przejdź z Jezusem od narodzin do zmartwychwstania.",
    8,
    series(
      "Łk 1|Łk 2|Mt 3|Mt 4|J 1|J 2|J 3|J 4|Mk 2|Mt 5|Mt 6|Mt 7|Mk 4|Mk 5|J 6|Mt 14|Mt 16|Mt 17|Łk 10|Łk 15|Łk 19|J 11|J 13|J 15|J 17|Łk 22|Łk 23|J 20|Łk 24|J 21",
    ),
  ],
  [
    "Ewangelia według św. Jana – 21 dni",
    "Jeden rozdział dziennie. Od Prologu do spotkania nad jeziorem.",
    8,
    series(gospel.filter((s) => s.startsWith("J ")).join("|")),
  ],
  [
    "Cztery Ewangelie – 90 dni",
    "Przeczytaj cztery Ewangelie z dniem powtórki na zakończenie.",
    10,
    gospel.flatMap((s) => [[s], ...(["J 21"].includes(s) ? [[s]] : [])]),
  ],
  [
    "Psalmy – 30 dni",
    "Pięć psalmów dziennie. Poznaj język prośby, żalu i uwielbienia.",
    16,
    divide(
      chapters.filter((s) => s.startsWith("Ps ")),
      30,
    ),
  ],
  [
    "Biblia w rok – 365 dni",
    "Wszystkie 73 księgi w kolejności kanonicznej.",
    24,
    divide(chapters, 365),
  ],
  [
    "Adwent",
    "Cztery tygodnie oczekiwania z prorokami i Ewangelią.",
    8,
    series(
      "Iz 2|Iz 7|Iz 9|Iz 11|Iz 25|Iz 35|Ps 25|Iz 40|Iz 41|Iz 43|Iz 45|Iz 49|Iz 52|Ps 85|Iz 60|Iz 61|Iz 62|Mi 5|So 3|Ml 3|Ps 130|Mk 1|Mt 1|Łk 1|J 1|Ps 96|Łk 2|Mt 2",
    ),
  ],
  [
    "Wielki Post",
    "Czterdzieści dni drogi przez skruchę, przebaczenie i nadzieję.",
    10,
    series(
      "Jl 2|Ps 51|Iz 58|Mt 4|Mt 5|Mt 6|Mt 7|Ps 32|Wj 3|Wj 14|Wj 16|Ps 95|J 4|J 5|J 6|Łk 10|Łk 11|Łk 13|Łk 15|Ps 130|J 8|J 9|J 10|J 11|J 12|Iz 42|Iz 49|Iz 50|Iz 53|Ps 22|J 13|J 14|J 15|J 16|J 17|J 18|J 19|Ps 31|J 20|J 21",
    ),
  ],
  [
    "Przygotowanie do Zesłania Ducha Świętego",
    "Dziewięć dni z obietnicą i darami Ducha.",
    8,
    series("Ez 36|Iz 11|J 14|J 16|J 20|Dz 1|Dz 2|1 Kor 12|Ga 5"),
  ],
  [
    "Jak usłyszeć Boga?",
    "Modlitwa słuchania z Samuelem, Eliaszem i Maryją.",
    7,
    series("1 Sm 3|1 Krl 19|Ps 46|Łk 1|Łk 10|J 10|Jk 1"),
  ],
  [
    "Gdy brakuje mi sił",
    "W poszukiwaniu odpoczynku i otuchy.",
    6,
    series("Ps 13|Ps 23|Ps 27|Iz 40|Mt 11|2 Kor 12|Rz 8"),
  ],
  [
    "Miłość i relacje",
    "Przyjrzyj się trosce, przyjaźni i przebaczeniu.",
    8,
    series("Rdz 2|Rt 1|1 Sm 18|Łk 10|J 15|1 Kor 13|1 J 4"),
  ],
  [
    "Odkrywanie powołania",
    "Spotkania, które zmieniły kierunek życia.",
    8,
    series("Rdz 12|Wj 3|Iz 6|Jr 1|Łk 5|J 1|Dz 9"),
  ],
];
export const catalog: Row[] = specs.map(
  ([name, description, minutes, refs], index) => ({
    id: "base-" + index,
    name,
    description,
    minutes,
    level:
      minutes > 15
        ? "Zaawansowany"
        : refs.length > 14
          ? "Średni"
          : "Początkowy",
    cover: index,
    days: refs.map((refs, i) => ({
      refs,
      name:
        i && specs[index][3][i - 1][0] === refs[0]
          ? "Powrót do Ewangelii"
          : titles[i % 7],
      question: questions[i % 7],
    })),
  }),
);
export const validRef = (ref: string) =>
  books.some(
    ([, code, n]) =>
      ref.startsWith(code + " ") &&
      Number.isInteger(+ref.slice(code.length + 1)) &&
      +ref.slice(code.length + 1) > 0 &&
      +ref.slice(code.length + 1) <= +n,
  );
