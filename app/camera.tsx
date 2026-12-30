"use client";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Images,
  SwitchCamera,
  X,
  Zap,
  ZapOff,
  Layers,
  RotateCcw,
  LockKeyhole,
  Users,
} from "lucide-react";
import { db, unwrap } from "../lib/data";
import { compose, gallery, upload } from "../lib/media";
import { Row } from "../lib/core";
import { publishFields, lifetime } from "../lib/moments";
import { usePeople } from "./community";
import { Icon } from "./shared";
import { Pick } from "./intentions";
export function Lens({ request, close }: { request: Row; close: () => void }) {
  const { uid, repo, save, notify, d, friends, today, go } = usePeople();
  const dialog = useRef<HTMLDialogElement>(null),
    video = useRef<HTMLVideoElement>(null),
    track = useRef<MediaStreamTrack | null>(null);
  const [front, F] = useState(!!request.react),
    [dual, D] = useState(false),
    [first, A] = useState(""),
    [image, I] = useState(request.image || ""),
    [ready, R] = useState(false),
    [error, E] = useState(""),
    [retry, Y] = useState(0),
    [flash, L] = useState(false),
    [torch, U] = useState(false),
    [busy, B] = useState(false),
    [hidden, H] = useState(false);
  const [caption, C] = useState(""),
    [ref, S] = useState(request.entry?.ref || ""),
    [peers, P] = useState<string[]>([]),
    [groups, G] = useState<string[]>([]),
    [tags, T] = useState<string[]>([]),
    [keep, K] = useState(false),
    [session, J] = useState(request.entry?.id || ""),
    [consent, W] = useState(false);
  const accepted = d.user_consents[0]?.active,
    react = request.react,
    pick = request.pick;
  const studies = d.prayer_sessions.filter((s) => s.day === today);
  function exit() {
    if (!busy) close();
  }
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const change = () => H(document.hidden);
    document.addEventListener("visibilitychange", change);
    window.addEventListener("pagehide", change);
    return () => {
      el.close();
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("pagehide", change);
    };
  }, []);
  useEffect(() => {
    if (image || hidden) return;
    let live = true,
      stream: MediaStream | undefined;
    R(false);
    E("");
    L(false);
    U(false);
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Error();
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: front ? "user" : "environment" },
            width: { ideal: 1600 },
            height: { ideal: 1600 },
          },
          audio: false,
        });
        if (!live) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = video.current!;
        v.srcObject = stream;
        const t = (track.current = stream.getVideoTracks()[0]);
        U(!!(t.getCapabilities?.() as any)?.torch);
        await v.play();
        if (live) R(true);
      } catch (e: any) {
        if (live)
          E(
            e.name === "NotAllowedError"
              ? "Brak dostępu do aparatu. Zezwól na dostęp w ustawieniach przeglądarki."
              : "Aparat jest niedostępny. Sprawdź połączenie z kamerą lub spróbuj ponownie.",
          );
      }
    }
    start();
    return () => {
      live = false;
      stream?.getTracks().forEach((t) => t.stop());
      track.current = null;
    };
  }, [front, image, retry, hidden]);
  async function snap() {
    if (!ready || busy || !video.current?.videoWidth) return;
    B(true);
    try {
      const src = await compose(video.current, front, first, !!react);
      if (dual && !first) {
        A(src);
        F(!front);
        R(false);
      } else I(src);
    } catch {
      E("Nie udało się zrobić zdjęcia. Spróbuj jeszcze raz.");
    } finally {
      B(false);
    }
  }
  async function send(publish: boolean) {
    if (busy) return;
    if (pick) {
      pick(image);
      close();
      return;
    }
    if (!accepted && !consent) {
      E("Potwierdź zgodę przed zapisaniem.");
      return;
    }
    B(true);
    E("");
    try {
      if (!accepted)
        await save("user_consents", {
          active: true,
          version: "1",
          accepted: new Date().toISOString(),
        });
      if (repo.online && (react || publish) && repo.queue.length) {
        await repo.sync();
        if (repo.queue.length) throw Error("sync");
      }
      const created = new Date().toISOString();
      if (react) {
        if (Date.parse(react.expires) <= Date.now()) throw Error("expired");
        const old = d.moment_reactions.find(
          (r) => r.owner === uid && r.moment === react.id,
        );
        if (repo.online) {
          const path = await upload(uid, image);
          unwrap(
            await db!.rpc("moment_react", {
              target: react.id,
              kind: "Selfie",
              asset: path,
            }),
          );
          await repo.sync();
        } else
          await save("moment_reactions", {
            ...old,
            moment: react.id,
            kind: "Selfie",
            photo: image,
          });
        close();
        notify("Wysłano reakcję");
        return;
      }
      if (publish) {
        if (!peers.length && !groups.length) throw Error("audience");
        const fields = publishFields(caption, ref, peers, groups, tags);
        if (repo.online) {
          let asset = await upload(uid, image);
          unwrap(await db!.rpc("publish_moment", { asset, ...fields }));
          await repo.sync();
        } else if (repo.key === "demo") {
          await save("moments", {
            ...fields,
            photo: image,
            created,
            expires: new Date(Date.now() + lifetime).toISOString(),
          });
        } else throw Error("login");
      }
      if (keep || !publish || session)
        await save("moment_archive", {
          photo: image,
          created,
          day: today,
          caption,
          ref,
          session: session || null,
        });
      close();
      if (publish) go("Moments");
      notify(
        publish
          ? "Udostępniono na 24 godziny"
          : "Zapisano prywatnie w kalendarzu",
      );
    } catch (e: any) {
      E(
        e.message === "expired"
          ? "Ten Moment już wygasł."
          : e.message === "login"
            ? "Zaloguj się, by udostępnić zdjęcie."
            : "Nie udało się zapisać. Sprawdź połączenie, uprawnienia i wolne miejsce.",
      );
    } finally {
      B(false);
    }
  }
  function reset() {
    I("");
    A("");
    E("");
    R(false);
  }
  return (
    <dialog
      className="lens"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
    >
      <div className={"cameraBody " + (image ? "review" : "")}>
        <div className="between lensTop">
          <Icon title="Zamknij aparat" onClick={exit}>
            <X />
          </Icon>
          <strong>
            {react
              ? "Reakcja selfie"
              : pick
                ? "Zdjęcie do modlitwy"
                : "Twój Moment"}
          </strong>
          {image ? (
            <Icon title="Zrób ponownie" onClick={reset}>
              <RotateCcw />
            </Icon>
          ) : torch ? (
            <Icon
              title="Lampa"
              onClick={async () => {
                try {
                  await track.current?.applyConstraints({
                    advanced: [{ torch: !flash } as any],
                  });
                  L(!flash);
                } catch {
                  E("Lampa jest niedostępna");
                }
              }}
            >
              {flash ? <Zap /> : <ZapOff />}
            </Icon>
          ) : (
            <span style={{ width: 42 }} />
          )}
        </div>
        {!image ? (
          <>
            <div className={"cameraStage " + (react ? "selfie" : "")}>
              <video
                ref={video}
                muted
                autoPlay
                playsInline
                style={{ transform: front ? "scaleX(-1)" : "" }}
              />
              {first && <img src={first} alt="Pierwsze ujęcie" />}
              {error ? (
                <div className="lensError">
                  <Camera />
                  <p>{error}</p>
                  <button className="chip" onClick={() => Y(retry + 1)}>
                    Spróbuj ponownie
                  </button>
                </div>
              ) : !ready ? (
                <div className="lensError">Uruchamianie aparatu…</div>
              ) : null}
            </div>
            <div className="shootOptions">
              {!react && (
                <button
                  className="chip"
                  aria-pressed={dual}
                  onClick={() => {
                    D(!dual);
                    A("");
                  }}
                >
                  <Layers />
                  {first
                    ? "Drugie ujęcie · 2/2"
                    : dual
                      ? "Pierwsze ujęcie · 1/2"
                      : "Dwa aparaty"}
                </button>
              )}
              {first && (
                <button onClick={() => I(first)}>Użyj pierwszego</button>
              )}
            </div>
            <div className="shootRow">
              {!react ? (
                <label className="gallery">
                  <Images />
                  <span>Galeria</span>
                  <input
                    aria-label="Wybierz z galerii"
                    className="file"
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        try {
                          I(await gallery(f));
                          E("");
                        } catch {
                          E(
                            "Nie można odczytać tego pliku. Wybierz inne zdjęcie.",
                          );
                        }
                    }}
                  />
                </label>
              ) : (
                <span />
              )}
              <button
                className="shutter"
                aria-label="Zrób zdjęcie"
                disabled={!ready || busy}
                onClick={snap}
              />
              {!react ? (
                <Icon
                  title="Przełącz aparat"
                  onClick={() => {
                    R(false);
                    F(!front);
                  }}
                >
                  <SwitchCamera />
                </Icon>
              ) : (
                <span />
              )}
            </div>
          </>
        ) : (
          <>
            <img className="captured" src={image} alt="Podgląd zdjęcia" />
            {!react && !pick && (
              <>
                <input
                  value={caption}
                  maxLength={200}
                  placeholder="Krótki podpis (opcjonalnie)"
                  onChange={(e) => C(e.target.value)}
                />
                <input
                  placeholder="Sigla, np. J 15, 9"
                  maxLength={70}
                  value={ref}
                  onChange={(e) => S(e.target.value)}
                />
                {studies.length > 0 && (
                  <label>
                    Połącz z dzisiejszym Bible Study
                    <select
                      value={session}
                      onChange={(e) => {
                        J(e.target.value);
                        if (e.target.value)
                          S(
                            studies.find((x) => x.id === e.target.value)?.ref ||
                              "",
                          );
                      }}
                    >
                      <option value="">Bez powiązania</option>
                      {studies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.time} · {s.ref || "Namiot Spotkania"}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={keep || !!session}
                    disabled={!!session}
                    onChange={(e) => K(e.target.checked)}
                  />
                  Zachowaj w prywatnym dzienniku
                </label>
                <details open={!!(friends.length || d.groups.length)}>
                  <summary>
                    <Users /> Odbiorcy ·{" "}
                    {peers.length + groups.length || "Tylko ja"}
                  </summary>
                  <div className="stack">
                    <Pick
                      items={friends}
                      value={peers}
                      set={(v) => {
                        P(v);
                        T(tags.filter((t) => v.includes(t)));
                      }}
                    />
                    <Pick
                      items={d.groups.map((g) => ({ ...g, key: g.id }))}
                      value={groups}
                      set={G}
                    />
                    {!friends.length && !d.groups.length && (
                      <p>
                        Dodaj znajomych lub dołącz do grupy, by udostępniać
                        zdjęcia.
                      </p>
                    )}
                  </div>
                </details>
                {peers.length > 0 && (
                  <details>
                    <summary>Oznacz znajomych za ich zgodą</summary>
                    <Pick
                      items={friends.filter((p) => peers.includes(p.owner))}
                      value={tags}
                      set={T}
                    />
                    <small>Oznaczenie pojawi się dopiero po akceptacji.</small>
                  </details>
                )}
                <small>
                  Udostępniasz zdjęcie, podpis i sigla na 24 godziny. Prywatne
                  notatki pozostają w dzienniku.
                </small>
              </>
            )}
            {react && (
              <small>
                Selfie zobaczy tylko autor Momentu. Reakcja wygaśnie razem z
                jego zdjęciem.
              </small>
            )}
            {!accepted && !pick && (
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => W(e.target.checked)}
                />
                Mam co najmniej 16 lat i zgadzam się na zapis danych mogących
                ujawniać moje przekonania religijne{" "}
                {repo.online ? "na koncie i urządzeniu" : "na tym urządzeniu"}.
                Zgodę mogę wycofać w profilu.
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            {pick || react ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() => send(false)}
              >
                {pick ? "Użyj zdjęcia" : "Wyślij selfie"}
              </button>
            ) : (
              <>
                <button
                  className="primary"
                  disabled={busy || !(peers.length || groups.length)}
                  onClick={() => send(true)}
                >
                  {busy ? "Zapisywanie…" : "Udostępnij Moment"}
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => send(false)}
                >
                  <LockKeyhole />
                  Zapisz prywatnie
                </button>
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
