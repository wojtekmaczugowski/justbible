import { createClient } from "@supabase/supabase-js";
import * as push from "web-push";
const env = process.env;
const db = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);
function ok({ error, data }) {
  if (error) throw new Error(error.code || "Błąd serwera");
  return data;
}
if (process.argv.includes("--readings")) {
  const res = await fetch(env.READINGS_URL, { redirect: "error" });
  if (!res.ok) throw Error("Źródło niedostępne");
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.every((r) => r.day && r.name && r.parts))
    throw Error("Błędny format czytań");
  ok(await db.from("daily_readings").upsert(rows, { onConflict: "day" }));
} else {
  push.setVapidDetails(
    env.VAPID_SUBJECT,
    env.NEXT_PUBLIC_VAPID_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  ok(await db.rpc("queue_reminders"));
  ok(await db.rpc("queue_moments"));
  const stale = ok(await db.rpc("stale_moment_files"));
  if (stale.length)
    ok(await db.storage.from("moments").remove(stale.map((r) => r.path)));
  for (const n of ok(
    await db
      .from("notifications")
      .select("*")
      .eq("sent", false)
      .order("created_at")
      .limit(200),
  )) {
    const flags =
      ok(
        await db
          .from("user_settings")
          .select("flags")
          .eq("owner", n.owner)
          .maybeSingle(),
      )?.flags || {};
    let retry = false;
    if (flags[n.kind] !== false)
      for (const s of ok(
        await db.from("push_subscriptions").select("*").eq("owner", n.owner),
      )) {
        if (n.test_device && s.id !== n.test_device) continue;
        const endpoint = new URL(s.subscription.endpoint);
        if (
          endpoint.protocol !== "https:" ||
          endpoint.port ||
          ![
            "fcm.googleapis.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com",
            "wns.windows.com",
          ].some(
            (h) =>
              endpoint.hostname === h || endpoint.hostname.endsWith("." + h),
          )
        )
          continue;
        try {
          await push.sendNotification(
            s.subscription,
            JSON.stringify({
              title:
                flags[6] === false && n.kind === 11 ? "BibleYet?" : "Namiot",
              body:
                flags[6] === false
                  ? n.body.replace(/^BibleYet[?] /, "")
                  : "Masz nową wiadomość.",
              destination: n.destination,
              actions: n.kind === 11 && flags[6] === false,
            }),
            { TTL: 3600 },
          );
        } catch (e) {
          if ([404, 410].includes(e.statusCode))
            ok(await db.from("push_subscriptions").delete().eq("id", s.id));
          else retry = true;
        }
      }
    if (!retry)
      ok(await db.from("notifications").update({ sent: true }).eq("id", n.id));
  }
}
