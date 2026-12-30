import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import * as push from "npm:web-push@4.0.0";
const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
function ok({ error, data }: any) {
  if (error) throw Error("Database operation failed");
  return data;
}
Deno.serve(async (req) => {
  const token = req.headers.get("x-dispatch-token");
  if (req.method !== "POST" || !token || token.length !== 72)
    return new Response(null, { status: 403 });
  const { data: keys, error } = await db.rpc("dispatch_config", {
    token,
    candidate: push.generateVAPIDKeys(),
  });
  if (error || !keys) return new Response(null, { status: 403 });
  const vapidDetails = {
    ...keys,
    subject: "https://namiot-spotkania-online.qjgvvyd8kn.chatgpt.site",
  };
  try {
    ok(await db.rpc("queue_reminders"));
    ok(await db.rpc("queue_moments"));
    const jobs = ok(await db.rpc("take_push_jobs"));
    async function deliver(n: any) {
      const flags =
        ok(
          await db
            .from("user_settings")
            .select("flags")
            .eq("owner", n.owner)
            .maybeSingle(),
        )?.flags || {};
      let retry = false;
      if (flags[n.kind] !== false) {
        let devices = db
          .from("push_subscriptions")
          .select("*")
          .eq("owner", n.owner);
        if (n.test_device) devices = devices.eq("id", n.test_device);
        for (const s of ok(await devices)) {
          try {
            const u = new URL(s.endpoint);
            if (
              s.endpoint !== s.subscription.endpoint ||
              u.protocol !== "https:" ||
              u.port ||
              u.username ||
              u.password ||
              ![
                "web.push.apple.com",
                "fcm.googleapis.com",
                "updates.push.services.mozilla.com",
                "wns.windows.com",
              ].some((h) => u.hostname === h || u.hostname.endsWith("." + h))
            )
              continue;
            const detail = flags[6] === false;
            const payload = JSON.stringify({
              title: detail && n.kind === 11 ? "BibleYet?" : "Namiot",
              body: n.test_device
                ? "Test powiadomień działa."
                : detail
                  ? n.body.replace(/^BibleYet[?] /, "")
                  : "Masz nową wiadomość.",
              destination: n.destination,
              actions: detail && n.kind === 11,
            });
            const { headers, body } = push.generateRequestDetails(
              s.subscription,
              payload,
              { TTL: 3600, vapidDetails },
            );
            const res = await fetch(u, {
              method: "POST",
              headers,
              body,
              redirect: "error",
              signal: AbortSignal.timeout(6000),
            });
            await res.body?.cancel();
            if ([404, 410].includes(res.status))
              ok(await db.from("push_subscriptions").delete().eq("id", s.id));
            else if (!res.ok) retry = true;
          } catch {
            retry = true;
          }
        }
      }
      if (!retry)
        ok(
          await db.from("notifications").update({ sent: true }).eq("id", n.id),
        );
    }
    for (let i = 0; i < jobs.length; i += 10)
      await Promise.all(jobs.slice(i, i + 10).map(deliver));
    const stale = ok(await db.rpc("stale_moment_files"));
    if (stale.length)
      ok(
        await db.storage.from("moments").remove(stale.map((r: any) => r.path)),
      );
    return Response.json({ processed: jobs.length });
  } catch {
    return new Response(null, { status: 500 });
  }
});
