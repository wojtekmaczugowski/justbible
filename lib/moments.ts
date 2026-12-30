import { day, stats, zone, type Row } from "./core.ts";
export const lifetime = 86400000;
export const reactions = [
  "Amen",
  "Serce",
  "Modlę się za Ciebie",
  "Wspieram Cię",
];
export const clock = (s: string) =>
  new Date(s).toLocaleTimeString("pl-PL", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
  });
export const onDay = (m: Row, today: string) =>
  day(new Date(m.created)) === today;
export function activeMoments(
  d: Record<string, Row[]>,
  uid: string,
  now = Date.now(),
) {
  return d.moments
    .filter(
      (m) =>
        Date.parse(m.expires) > now &&
        !d.blocked_users.some((b) => b.peer === m.owner) &&
        !d.moment_reports.some((r) => r.owner === uid && r.moment === m.id),
    )
    .sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
}
export function streak(d: Record<string, Row[]>, peer: string, today: string) {
  const p = d.shared_streaks.find(
    (r) => r.status === "ok" && [r.owner, r.peer].includes(peer),
  );
  if (!p) return { days: 0, both: false };
  const both = !!p.other && d.prayer_sessions.some((s) => s.day === today);
  return {
    days: stats(
      [...(p.days || []), ...(both ? [today] : [])].map((day) => ({ day })),
      today,
    ).current,
    both,
  };
}
export const liveTables = [
  "moments",
  "moment_reactions",
  "moment_views",
  "moment_tags",
  "moment_pairs",
  "moment_reports",
];
export const momentTables = [
  ...liveTables,
  "moment_archive",
  "moment_settings",
  "moment_alarms",
];
export function publishFields(
  caption: string,
  ref: string,
  peers: string[],
  circles: string[],
  tags: string[],
) {
  return {
    caption: caption.trim().slice(0, 200),
    ref: ref.trim().slice(0, 70),
    peers,
    circles,
    tags: tags.filter((k) => peers.includes(k)),
  };
}
