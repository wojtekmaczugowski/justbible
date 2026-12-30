"use client";
import React, { useEffect, useState, createContext, useContext } from "react";
import { X, ChevronRight, UserRound, Camera, Images } from "lucide-react";
import { motion } from "motion/react";
import { db, picture, Repo } from "../lib/data";
import { Row, stats } from "../lib/core";
export type Context = {
  lensOpen: boolean;
  camera: (r?: Row) => void;
  repo: Repo;
  d: Repo["data"];
  uid: string;
  today: string;
  me: Row;
  prefs: Row;
  stat: ReturnType<typeof stats>;
  open: (s: string, r?: Row) => void;
  go: (s: string) => void;
  notify: (s: string) => void;
  save: Repo["change"];
  settings: (r: Row) => void;
  dialog: Row;
  pray: (r?: Row) => void;
  guard: (fn: () => void) => void;
};
export const C = createContext<Context>(null!);
export const useApp = () => useContext(C);
export function Logo() {
  return <img className="logo" src="/logo.svg" alt="" />;
}
export function Icon({
  title,
  children,
  onClick,
}: {
  title: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="icon" aria-label={title} title={title} onClick={onClick}>
      {children}
    </button>
  );
}
export function Photo({
  src,
  avatar = false,
}: {
  src?: string;
  avatar?: boolean;
}) {
  const [url, set] = useState(""),
    zoom = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!src || src.startsWith("/mom-") || src.startsWith("data:")) return;
    const sign = () =>
      db?.storage
        .from("images")
        .createSignedUrl(src, 600)
        .then((r) => set(r.data?.signedUrl || ""));
    sign();
    let a = setInterval(sign, 540000);
    return () => clearInterval(a);
  }, [src]);
  let img = src?.startsWith("data:") || src?.startsWith("/mom-") ? src : url;
  return avatar ? (
    <span className="avatar">
      {img ? <img src={img} alt="Profil" /> : <UserRound />}
    </span>
  ) : img ? (
    <>
      <button className="photo" onClick={() => zoom.current?.showModal()}>
        <img src={img} alt="Powiększ zdjęcie" />
      </button>
      <dialog
        className="zoom"
        ref={zoom}
        onClick={(e) => {
          e.stopPropagation();
          zoom.current?.close();
        }}
      >
        <img src={img} alt="Zdjęcie" />
        <button>Zamknij zdjęcie</button>
      </dialog>
    </>
  ) : (
    <span className="loading" />
  );
}
export function Files({
  add,
  single = false,
}: {
  add: (imgs: string[]) => void;
  single?: boolean;
}) {
  const { notify } = useApp();
  return (
    <div className="flex">
      {[false, true].map((camera) => (
        <label key={+camera} className="chip">
          {camera ? <Camera /> : <Images />}
          {camera ? "Aparat" : "Galeria"}
          <input
            className="file"
            type="file"
            accept="image/*"
            capture={camera ? "environment" : undefined}
            multiple={!camera && !single}
            onChange={async (e) => {
              try {
                add(
                  await Promise.all(
                    Array.from(e.target.files || []).map(picture),
                  ),
                );
              } catch {
                notify("Nie udało się odczytać zdjęcia.");
              }
            }}
          />
        </label>
      ))}
    </div>
  );
}
export function Line({
  icon,
  title,
  sub,
  click,
}: {
  icon?: React.ReactNode;
  title: string;
  sub?: string;
  click: () => void;
}) {
  return (
    <button className="line" onClick={click}>
      {icon}
      <span>
        {title}
        {sub && <small>{sub}</small>}
      </span>
      <ChevronRight size={17} />
    </button>
  );
}
export function Sheet({ children }: { children: React.ReactNode }) {
  let { open, dialog } = useApp();
  useEffect(() => {
    const active = document.activeElement as HTMLElement;
    let el = document.querySelector<HTMLDialogElement>(
      "dialog:not(.zoom):not(.lens)",
    )!;
    el.showModal();
    return () => {
      el.close();
      active?.focus();
    };
  }, []);
  return (
    <dialog
      onCancel={(e) => {
        e.preventDefault();
        open("");
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) open("");
      }}
    >
      <motion.section
        initial={{ y: 45, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 27, stiffness: 300 }}
      >
        <div className="between">
          <h2>{dialog.title}</h2>
          <Icon title="Zamknij" onClick={() => open("")}>
            <X />
          </Icon>
        </div>
        {children}
      </motion.section>
    </dialog>
  );
}
export function swipe(fn: (n: number) => void) {
  let x = 0,
    y = 0;
  return {
    onTouchStart: (e: React.TouchEvent) => {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      let a = e.changedTouches[0];
      if (Math.abs(a.clientX - x) > 65 && Math.abs(a.clientY - y) < 55)
        fn(a.clientX > x ? -1 : 1);
    },
  };
}
export async function share(text: string, notify: Context["notify"]) {
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      notify("Skopiowano");
    }
  } catch (e: any) {
    if (e.name !== "AbortError") notify("Udostępnianie jest niedostępne.");
  }
}
