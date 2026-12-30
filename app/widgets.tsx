"use client";
import { Children, ReactNode } from "react";
import { motion } from "motion/react";
import {
  ArrowUp,
  ArrowDown,
  PanelsTopLeft,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { widgets } from "../lib/widgets";
import { Row } from "../lib/core";
import { useApp, Icon, Line, Logo, Photo } from "./shared";
import { Tabs, usePeople } from "./community";
const sections = [
  "Regularność i czytania",
  "Aktywne plany",
  "Intencje",
  "Wspomnienia",
  "Ktoś o Tobie pamięta",
  "Aktywność znajomych",
];
function useLayout() {
  const { d, save } = useApp();
  const layout = d.home_layout_preferences[0] || {
    positions: sections.map((_, i) => i),
    hidden: [],
  };
  return {
    layout,
    update: (r: Row) => save("home_layout_preferences", { ...layout, ...r }),
  };
}
export function HomeSections({ children }: { children: ReactNode }) {
  const { layout } = useLayout(),
    items = Children.toArray(children);
  return (
    <>
      {layout.positions.map(
        (k: number) =>
          !layout.hidden.includes(k) && (
            <motion.div layout key={k}>
              {items[k]}
            </motion.div>
          ),
      )}
    </>
  );
}
export function LayoutLink() {
  const { open } = useApp();
  return (
    <button
      className="chip customize"
      onClick={() => open("Ekran Dzisiaj", { View: Layout })}
    >
      <SlidersHorizontal />
      Dostosuj ekran
    </button>
  );
}
function Layout() {
  let { layout, update } = useLayout(),
    { positions, hidden } = layout;
  function move(i: number, n: number) {
    let list = [...positions];
    list.splice(i + n, 0, ...list.splice(i, 1));
    update({ positions: list });
  }
  return (
    <div className="stack">
      {positions.map((k: number, i: number) => (
        <motion.div layout key={k} className="between">
          <label>
            <input
              type="checkbox"
              checked={!hidden.includes(k)}
              onChange={(e) =>
                update({
                  hidden: e.target.checked
                    ? hidden.filter((x: number) => x !== k)
                    : [...hidden, k],
                })
              }
            />
            {sections[k]}
          </label>
          <div className="flex noWrap">
            {i > 0 && (
              <Icon
                title={"W górę · " + sections[k]}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </Icon>
            )}
            {i < positions.length - 1 && (
              <Icon title={"W dół · " + sections[k]} onClick={() => move(i, 1)}>
                <ArrowDown />
              </Icon>
            )}
          </div>
        </motion.div>
      ))}
      <button
        className="secondary"
        onClick={() =>
          update({ positions: sections.map((_, i) => i), hidden: [] })
        }
      >
        Przywróć układ
      </button>
    </div>
  );
}
export function WidgetLink() {
  let { open } = useApp();
  return (
    <Line
      icon={<PanelsTopLeft />}
      title="Widżety"
      click={() => open("Widżety", { View: Widgets })}
    />
  );
}
function Widgets() {
  let { d, uid, today, save, find, go, pray } = usePeople();
  const prefs = d.widget_preferences[0] || { size: 1 },
    pairs = d.shared_streaks
      .filter((r) => r.status === "ok")
      .map((r) => find(r.owner === uid ? r.peer : r.owner)),
    peer = pairs.find((x) => x.owner === prefs.peer)?.owner || pairs[0]?.owner;
  const { regularity: r, word, pair } = widgets(d, today, uid, peer);
  const update = (v: Row) =>
    save("widget_preferences", { ...prefs, peer, ...v });
  return (
    <div className="stack">
      <p>
        Podgląd dla iOS i Androida. Instalacja będzie dostępna z przyszłą
        aplikacją natywną.
      </p>
      <Tabs
        labels={["Mały", "Średni", "Duży"]}
        value={prefs.size}
        set={(size) => update({ size })}
      />
      <section className={"widgets size" + prefs.size}>
        <button onClick={() => go("Dzisiaj")}>
          <small>
            <Sun /> Słowo dnia
          </small>
          <span className="serif">{word.text}</span>
          <small>
            {word.ref}
            {word.paraphrase ? " · Parafraza" : ""}
          </small>
        </button>
        <button onClick={() => go("Kalendarz")}>
          <small>Regularność</small>
          <strong>
            {r.series} {r.series === 1 ? "dzień" : "dni"}
          </strong>
          <div className="wdays">
            {r.week.map((b, i) => (
              <i key={i} className={b ? "lit" : ""} />
            ))}
          </div>
          <small>{r.today ? "Dzisiaj ukończono" : "Chwila dla Ciebie"}</small>
        </button>
        <div>
          <Logo />
          <button onClick={() => pray()}>Rozpocznij Bible Study</button>
          <button className="gold" onClick={() => go("Czytania")}>
            Czytania dnia
          </button>
        </div>
        <button onClick={() => go("Znajomi")}>
          <small>Wspólny pas</small>
          {pair ? (
            <>
              <Photo avatar src={pair.avatar} />
              <strong>
                {pair.name} · {pair.days} dni
              </strong>
              <small>
                {pair.done ? "Dzisiaj ukończono" : "Jeszcze dziś jest czas"}
              </small>
            </>
          ) : (
            <span>Rozpocznij serię ze znajomym</span>
          )}
        </button>
      </section>
      {pairs.length > 0 && (
        <label>
          Wybierz osobę
          <select
            value={peer}
            onChange={(e) => update({ peer: e.target.value })}
          >
            {pairs.map((p) => (
              <option key={p.owner} value={p.owner}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <small>
        Podgląd pozostaje w aplikacji. Safari nie instaluje widżetów
        systemowych.
      </small>
    </div>
  );
}
