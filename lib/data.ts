import { liveTables, momentTables, lifetime } from "./moments";
import { createClient } from "@supabase/supabase-js";
import { get, set, del } from "idb-keyval";
import { day, shift, type Row } from "./core";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const db = url && key ? createClient(url, key) : null;
export const dev = process.env.NODE_ENV === "development";
export const id = () => crypto.randomUUID();
export const tables = [
  ...momentTables,
  ..."profiles user_settings user_consents prayer_sessions bible_bookmarks daily_readings bible_translations bible_verses friend_requests friendships shared_streaks shared_posts post_reactions blocked_users notifications widget_preferences home_layout_preferences memory_reflections friend_prayers reading_plans reading_plan_enrollments reading_plan_progress plan_invites groups group_members group_invites group_posts group_reactions group_streaks prayer_intentions intention_prayers intention_testimonies".split(
    " ",
  ),
];
export const empty = () =>
  Object.fromEntries(tables.map((t) => [t, [] as Row[]]));
export const local = "local";
export function demo() {
  const d = empty();
  if (!dev) return d;
  d.profiles = [
    { owner: local, name: "Wojtek", handle: "wojtek" },
    ...["Asia", "Bartek", "Ola"].map((name, i) => ({
      name,
      handle: name.toLowerCase(),
      owner: "friend" + i,
    })),
  ];
  d.profiles[1].avatar = "/mom-1.webp";
  d.profiles[2].avatar = "/mom-2.webp";
  d.moments = [1, 2].map((n) => {
    const created = Date.now() - n * 600000;
    return {
      id: id(),
      owner: d.profiles[n].owner,
      photo: n === 1 ? "/mom-0.webp" : "/mom-3.webp",
      created: new Date(created).toISOString(),
      expires: new Date(created + lifetime).toISOString(),
      caption: n === 1 ? "Chwila ciszy przy kawie." : "Dobrze być razem.",
      ref: n === 1 ? "Ps 23, 1" : "",
    };
  });
  d.prayer_sessions = Array.from({ length: 12 }, (_, i) => ({
    id: id(),
    owner: local,
    day: shift(day(), -i - 1),
    time: "20:15",
    seconds: 600,
    ref: "Ps 23, 1",
    note: i ? "" : "Chcę znaleźć chwilę ciszy przed rozpoczęciem dnia.",
  }));
  d.friendships = d.profiles
    .slice(1, 3)
    .map((p) => ({ id: id(), owner: local, peer: p.owner }));
  d.shared_posts = [
    {
      owner: "friend0",
      id: id(),
      day: day(),
      time: "08:15",
      caption: "Chwila ciszy przed początkiem dnia.",
      ref: "Ps 23, 1",
    },
  ];
  d.shared_streaks = d.friendships.map((p, i) => ({
    ...p,
    status: "ok",
    days: d.prayer_sessions.slice(0, i ? 5 : 12).map((r) => r.day),
    other: !i,
  }));
  d.friend_prayers = [
    {
      id: id(),
      owner: "friend0",
      peer: local,
      day: day(),
      message: "Pamiętam o Tobie.",
    },
  ];
  return d;
}
export async function picture(file: File) {
  const img = await createImageBitmap(file),
    c = document.createElement("canvas"),
    s = Math.min(1, 1400 / Math.max(img.width, img.height));
  c.width = img.width * s;
  c.height = img.height * s;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c.toDataURL("image/jpeg", 0.81);
}
export function unwrap<T>(r: { error: any; data: T }) {
  if (r.error) throw r.error;
  return r.data;
}
export class Repo {
  key = "";
  data = empty();
  queue: Row[] = [];
  running = false;
  constructor(
    public uid: string,
    public render: (d: ReturnType<typeof empty>) => void,
    public status: (s: string) => void,
  ) {
    this.key = uid;
  }
  get online() {
    return !!db && this.uid !== local;
  }
  async load(seed = false) {
    let old = await get(this.key);
    this.data = { ...empty(), ...(old?.data || (seed ? demo() : {})) };
    this.queue = old?.queue || [];
    this.render({ ...this.data });
    if (this.online) await this.sync();
  }
  async reset() {
    this.closed = true;
    await del(this.key);
    await del("bt1-" + this.key);
  }
  closed = false;
  async save() {
    if (this.closed) return;
    const stored = { ...this.data };
    if (this.online) for (const t of liveTables) stored[t] = [];
    await set(this.key, { data: stored, queue: this.queue });
    this.render({ ...this.data });
  }
  async change(t: string, r: Row, remove = false) {
    let row = { owner: this.uid, id: id(), ...r };
    if (!row.id) row.id = id();
    let list = this.data[t] || [];
    this.data[t] = [
      ...(remove ? [] : [row]),
      ...list.filter((x) => x.id !== row.id),
    ];
    if (remove && t === "prayer_sessions")
      this.data.memory_reflections = this.data.memory_reflections.filter(
        (x) => x.session !== row.id,
      );
    if (!this.online && t === "prayer_sessions")
      for (const m of this.data.group_members.filter(
        (x) => x.owner === this.uid && x.participates,
      )) {
        const g = this.data.groups.find((x) => x.id === m.circle);
        if (!g) continue;
        const now = day(),
          prior = this.data.group_streaks.find(
            (r) => r.circle === g.id && r.day === now,
          );
        this.data.group_streaks = [
          {
            id: prior?.id || id(),
            circle: g.id,
            day: now,
            total: 1,
            needed: g.rule ? 1 : g.minimum,
            completed: this.data.prayer_sessions.some((s) => s.day === now)
              ? 1
              : 0,
          },
          ...this.data.group_streaks.filter((x) => x !== prior),
        ];
      }
    if (this.online) this.queue.push({ t, row, remove });
    this.render({ ...this.data });
    await this.save();
    void this.sync();
    return row;
  }
  async sync() {
    if (!this.online || !db || this.closed) return;
    while (this.running)
      await new Promise((resolve) => setTimeout(resolve, 80));
    if (this.closed) return;
    this.running = true;
    try {
      while (this.queue.length) {
        let { t, row, remove } = this.queue[0];
        if (remove) {
          unwrap(await db.from(t).delete().eq("id", row.id));
          const paths = (
            [
              "moment_archive",
              "shared_posts",
              "group_posts",
              "prayer_intentions",
            ].includes(t)
              ? [row.photo]
              : row.photos || []
          ).filter((x: string) => x?.startsWith(this.uid + "/"));
          if (paths.length)
            unwrap(await db.storage.from("images").remove(paths));
        } else {
          let p = { ...row };
          if (t === "prayer_sessions") {
            delete p.share;
            delete p.refrain;
            delete p.translation;
          }
          for (let k of ["photos", "photo", "avatar", "cover"]) {
            if (!p[k]) continue;
            const paths = [];
            for (const src of [p[k]].flat()) {
              if (!src.startsWith("data:")) {
                if (t === "shared_posts") {
                  const file = unwrap(
                    await db.storage.from("images").download(src),
                  );
                  const copy = this.uid + "/" + id() + ".jpg";
                  unwrap(
                    await db.storage
                      .from("images")
                      .upload(copy, file!, { contentType: "image/jpeg" }),
                  );
                  paths.push(copy);
                } else paths.push(src);
                continue;
              }
              const path = this.uid + "/" + id() + ".jpg";
              unwrap(
                await db.storage
                  .from("images")
                  .upload(path, await (await fetch(src)).blob(), {
                    contentType: "image/jpeg",
                  }),
              );
              paths.push(path);
            }
            p[k] = k === "photos" ? paths : paths[0];
          }
          if (t === "group_members" || (t === "groups" && p.owner !== this.uid))
            unwrap(await db.from(t).update(p).eq("id", p.id));
          else unwrap(await db.from(t).upsert(p));
        }
        this.queue.shift();
        await this.save();
      }
      let fresh = empty();
      await Promise.all(
        tables.map(async (t) => {
          if (t === "bible_verses") return;
          let q = db!.from(t).select("*").order("id");
          if (t === "profiles") q = q.eq("owner", this.uid);
          if (t === "daily_readings")
            q = q.gte("day", shift(day(), -14)).lte("day", shift(day(), 14));
          for (let offset = 0; ; offset += 500) {
            let chunk = unwrap(await q.range(offset, offset + 499)) || [];
            fresh[t].push(...chunk);
            if (chunk.length < 500) break;
          }
          if (t === "notifications")
            fresh[t].sort((a, b) => b.created_at.localeCompare(a.created_at));
        }),
      );
      let peers = [
        ...new Set(
          [
            "moments",
            "moment_tags",
            "moment_pairs",
            "moment_reactions",
            "moment_alarms",
            "friendships",
            "friend_requests",
            "shared_posts",
            "shared_streaks",
            "group_members",
            "group_posts",
            "intention_prayers",
            "prayer_intentions",
            "friend_prayers",
          ]
            .flatMap((t) => fresh[t].flatMap((r) => [r.peer, r.owner]))
            .filter((x) => x && x !== this.uid),
        ),
      ];
      if (peers.length)
        fresh.profiles.push(
          ...(unwrap(
            await db.from("profiles").select("*").in("owner", peers),
          ) || []),
        );
      for (let p of fresh.shared_streaks)
        if (p.status === "ok")
          Object.assign(p, unwrap(await db.rpc("pair_days", { pair: p.id })));
      if (!this.queue.length) {
        this.data = fresh;
        await this.save();
        this.status("");
      }
    } catch (e: any) {
      this.status(
        e.code === "23505"
          ? "Ta nazwa lub relacja już istnieje. Sprawdź dane."
          : "Brak synchronizacji. Zmiany czekają na tym urządzeniu.",
      );
    } finally {
      this.running = false;
    }
  }
}
