"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, animate } from "motion/react";
import { X, Pause, Play, Share, Download, Sparkles } from "lucide-react";
import { useApp, Logo, Icon, Line, Photo } from "./shared";
import { recap, storyImage } from "../lib/recap";
import { dateLabel, Row } from "../lib/core";
export function Recaps({ month }: { month: string }) {
  let { open } = useApp();
  return (
    <section className="card extras">
      <Line
        icon={<Sparkles />}
        title="Twój rok z Bogiem"
        sub={month.slice(0, 4)}
        click={() =>
          open("Twój rok z Bogiem", { View: Story, period: month.slice(0, 4) })
        }
      />
      <Line
        icon={<Sparkles />}
        title="Podsumowanie miesiąca"
        sub={dateLabel(month + "-01", { month: "long", year: "numeric" })}
        click={() =>
          open("Podsumowanie miesiąca", { View: Story, period: month })
        }
      />
    </section>
  );
}
function NumberUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const anim = animate(0, value, {
      duration: 0.8,
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = String(Math.round(v));
      },
    });
    return () => anim.stop();
  }, [value, reduce]);
  return <span ref={ref}>{value}</span>;
}
function Story() {
  const { d, today, uid, dialog, open, notify } = useApp(),
    period = dialog.period,
    year = period.length === 4;
  const values = recap(d, period, today, uid),
    slides: Row[] = [
      { value: year ? "To był wyjątkowy rok." : "Chwile z Bogiem." },
      ...values,
      { value: "Każde spotkanie ma znaczenie." },
    ];
  const [idx, I] = useState(0),
    [paused, P] = useState(false),
    [held, H] = useState(false),
    [exporting, E] = useState(false),
    [chosen, S] = useState<string[]>(
      values.filter((x) => x.safe).map((x) => x.label),
    ),
    [file, F] = useState<File>(),
    [url, U] = useState("");
  const [mosaic, showMosaic] = useState(false),
    pictures = d.prayer_sessions
      .filter((r) => r.day.startsWith(period))
      .flatMap((r) => r.photos || [])
      .slice(0, 6);
  const pressed = useRef(0),
    bar = useRef<HTMLDivElement>(null),
    elapsed = useRef(0),
    reduce = useReducedMotion();
  const last = slides.length - 1,
    current = slides[Math.min(idx, last)],
    label = year
      ? "Rok " + period
      : dateLabel(period + "-01", { month: "long", year: "numeric" });
  function jump(i: number) {
    elapsed.current = 0;
    I(Math.min(last, Math.max(0, i)));
  }
  useEffect(() => {
    if (paused || held || exporting || idx === last || reduce) return;
    let prev = performance.now(),
      frame = 0;
    function tick(now: number) {
      if (!document.hidden) elapsed.current += Math.min(100, now - prev);
      prev = now;
      if (bar.current)
        bar.current.style.transform =
          "scaleX(" + Math.min(1, elapsed.current / 6000) + ")";
      if (elapsed.current >= 6000) jump(idx + 1);
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [idx, paused, held, exporting, last, reduce]);
  useEffect(() => {
    if (!exporting || !chosen.length) return;
    let alive = true,
      path = "";
    F(undefined);
    U("");
    storyImage(
      label,
      values.filter((x) => x.safe && chosen.includes(x.label)),
    )
      .then((f) => {
        if (alive) {
          path = URL.createObjectURL(f);
          F(f);
          U(path);
        }
      })
      .catch(() => notify("Nie udało się utworzyć grafiki."));
    return () => {
      alive = false;
      if (path) URL.revokeObjectURL(path);
    };
  }, [chosen, exporting]);
  if (!values.length)
    return <p>W tym okresie nie ma jeszcze danych do podsumowania.</p>;
  if (exporting)
    return (
      <div className="stack">
        <strong>Grafika do Stories · 1080 × 1920</strong>
        <small>
          Wybierz liczby, które chcesz pokazać. Grafika nie zawiera prywatnych
          treści.
        </small>
        {values
          .filter((x) => x.safe)
          .map((x) => (
            <label key={x.label}>
              <input
                type="checkbox"
                checked={chosen.includes(x.label)}
                onChange={(e) =>
                  S(
                    e.target.checked
                      ? [...chosen, x.label]
                      : chosen.filter((k) => k !== x.label),
                  )
                }
              />
              {x.label}
            </label>
          ))}
        {url && chosen.length > 0 && (
          <>
            <img className="storyPreview" src={url} alt="Podgląd grafiki" />
            <a className="secondary" download="namiot-spotkania.png" href={url}>
              <Download />
              Pobierz PNG
            </a>
            {file && navigator.canShare?.({ files: [file] }) && (
              <button
                className="primary"
                onClick={() =>
                  navigator.share({ files: [file] }).catch(() => {})
                }
              >
                Udostępnij grafikę
              </button>
            )}
          </>
        )}
        <button onClick={() => E(false)}>Wróć do podsumowania</button>
      </div>
    );
  return (
    <div className="story" data-paused={held || paused}>
      <div className="storyArt" />
      <div className="tracks">
        {slides.map((_, i) => (
          <span key={i}>
            <div
              ref={i === idx ? bar : null}
              style={{
                transform:
                  "scaleX(" +
                  (i < idx || (i === idx && (idx === last || reduce)) ? 1 : 0) +
                  ")",
              }}
            />
          </span>
        ))}
      </div>
      <div className="between">
        <strong>{label}</strong>
        <div className="flex">
          {!reduce && (
            <Icon title={paused ? "Wznów" : "Pauza"} onClick={() => P(!paused)}>
              {paused ? <Play /> : <Pause />}
            </Icon>
          )}
          <Icon title="Zamknij podsumowanie" onClick={() => open("")}>
            <X />
          </Icon>
        </div>
      </div>
      <motion.div
        className="storyBody"
        key={idx}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Logo />
        <div className="serif">
          {typeof current.value === "number" ? (
            <NumberUp value={current.value} />
          ) : (
            current.value
          )}
        </div>
        <p>{current.label || "NAMIOT SPOTKANIA"}</p>
        {current.label === "Najdłuższa seria w dniach" && (
          <div className="sparkGrid">
            {Array.from({ length: Math.min(current.value, 366) }, (_, i) => (
              <motion.i
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.003 }}
                key={i}
              />
            ))}
          </div>
        )}
        {idx === last && <small>namiot-spotkania.online</small>}
      </motion.div>
      {[-1, 1].map((n) => (
        <button
          key={n}
          aria-label={n === 1 ? "Następna plansza" : "Poprzednia plansza"}
          className={"zone " + (n > 0 ? "right" : "")}
          onPointerDown={(e) => {
            pressed.current = Date.now();
            e.currentTarget.setPointerCapture(e.pointerId);
            H(true);
          }}
          onPointerCancel={() => H(false)}
          onPointerUp={() => H(false)}
          onClick={(e) => {
            if (e.detail === 0 || Date.now() - pressed.current < 350)
              jump(idx + n);
          }}
        />
      ))}
      {current.label === "Zapisane refleksje" && pictures.length > 0 && (
        <div className="mosaic">
          {mosaic ? (
            <div className="photos">
              {pictures.map((src, i) => (
                <Photo src={src} key={i} />
              ))}
            </div>
          ) : null}
          <button
            className="chip"
            onClick={() => {
              P(true);
              showMosaic(!mosaic);
            }}
          >
            {mosaic ? "Ukryj zdjęcia" : "Pokaż prywatne zdjęcia"}
          </button>
        </div>
      )}
      <div className="between">
        {idx !== last ? (
          <button onClick={() => jump(last)}>Pomiń</button>
        ) : (
          <button onClick={() => jump(0)}>Od początku</button>
        )}
        {values.some((x) => x.safe) && (
          <button className="chip" onClick={() => E(true)}>
            <Share />
            Udostępnij
          </button>
        )}
      </div>
    </div>
  );
}
