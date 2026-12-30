import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { parseRefs } from "./refs.ts";
const cache = new Map<string, { time: number; refs: Record<string, string> }>();
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "apikey, authorization, x-client-info, content-type",
  "Content-Type": "application/json",
};
Deno.serve(async (req) => {
  const reply = (status: number, obj: unknown) =>
    new Response(JSON.stringify(obj), { status, headers });
  if (req.method === "OPTIONS") return reply(200, {});
  if (req.method === "POST")
    return sync(req.headers.get("x-calendar-token") || "");
  if (req.method !== "GET") return reply(405, {});
  const key = req.headers.get("apikey") || "";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  const hash = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (
    hash !== "01a59826f694e7b632b7a05fd6b68ae187d3df959dfeb1621c05549ae3120bf2"
  )
    return reply(401, {});
  const date = new URL(req.url).searchParams.get("date") || "";
  if (
    !/^20\d\d-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    Math.abs(Date.parse(date) - Date.now()) > 32 * 86400000
  )
    return reply(400, {});
  try {
    return reply(200, await read(date));
  } catch {
    return reply(502, {});
  }
});
async function read(date: string) {
  const cached = cache.get(date);
  if (cached && Date.now() - cached.time < 6 * 3600000) return cached.refs;
  const res = await fetch("https://niezbednik.niedziela.pl/dzien/" + date, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error();
  const groups = parseRefs(await res.text());
  const refs = groups.at(-1);
  if (!refs?.Ewangelia || !refs["1. czytanie"]) throw Error();
  cache.set(date, { time: Date.now(), refs });

  return refs;
}
async function sync(token: string) {
  if (token.length !== 72) return new Response(null, { status: 403 });
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const { data: valid, error } = await db.rpc("check_readings_token", {
    candidate: token,
  });
  if (error || valid !== true) return new Response(null, { status: 403 });
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Europe/Warsaw",
  });
  const dates = Array.from({ length: 9 }, (_, i) =>
    new Date(Date.parse(today) + i * 86400000).toISOString().slice(0, 10),
  );
  const { data: existing, error: failure } = await db
    .from("reading_calendar")
    .select("day,updated_at")
    .in("day", dates);
  if (failure) return new Response(null, { status: 500 });
  const needed = dates.filter(
    (d) =>
      !existing.some(
        (x) =>
          x.day === d && Date.now() - Date.parse(x.updated_at) < 20 * 3600000,
      ),
  );
  const failed: string[] = [];
  for (let i = 0; i < needed.length; i += 3)
    await Promise.all(
      needed.slice(i, i + 3).map(async (day) => {
        try {
          const refs = await read(day);
          const { error } = await db
            .from("reading_calendar")
            .upsert(
              { day, refs, updated_at: new Date().toISOString() },
              { onConflict: "day" },
            );
          if (error) throw error;
        } catch {
          failed.push(day);
        }
      }),
    );
  return Response.json(
    { today, added: needed.length - failed.length, failed },
    { status: failed.length ? 502 : 200 },
  );
}
