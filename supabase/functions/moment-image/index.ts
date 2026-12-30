// Service credentials remain inside the Edge Function. RLS is evaluated with the caller's JWT.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const denied = () => new Response(null, { status: 403, headers });
  try {
    const auth = req.headers.get("authorization");
    if (!auth || req.method !== "POST") return denied();
    const { path, erase } = await req.json();
    if (erase === true) {
      const {
        data: { user },
        error,
      } = await service.auth.getUser(auth.replace(/^Bearer /i, ""));
      if (error || !user) return denied();
      const bucket = service.storage.from("moments");
      for (;;) {
        const { data, error } = await bucket.list(user.id, { limit: 100 });
        if (error || !data) return denied();
        if (!data.length) break;
        if (
          (await bucket.remove(data.map((item) => user.id + "/" + item.name)))
            .error
        )
          return denied();
      }
      return Response.json({ ok: true }, { headers });
    }
    if (
      typeof path !== "string" ||
      !/^[-a-f0-9]{36}\/[-a-f0-9]{36}\.jpg$/.test(path)
    )
      return denied();
    const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false },
    });
    const allowed = async () =>
      (await client.rpc("moment_asset", { path })).data === true;
    if (!(await allowed())) return denied();
    const { data, error } = await service.storage
      .from("moments")
      .download(path);
    if (error || !data || !(await allowed())) return denied();
    return new Response(data, {
      headers: { ...headers, "Content-Type": "application/octet-stream" },
    });
  } catch {
    return denied();
  }
});
