import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { stats, day, books, shift } from "../lib/core.ts";
test("Daty, duplikaty, edycje i czas w Polsce", () => {
  assert.equal(books.length, 73);
  assert.equal(day(new Date("2026-03-29T22:15Z")), "2026-03-30");
  assert.equal(day(new Date("2026-10-25T22:15Z")), "2026-10-25");
  const today = "2026-10-26",
    rows = [0, 0, -1, -2, -4].map((i) => ({ day: shift(today, i) }));
  assert.equal(stats(rows, today).current, 3);
  rows.splice(2, 1);
  assert.equal(stats(rows, today).current, 1);
});
test("Migracja, RLS, zaproszenie, zgoda na serię, blokada i cofnięcie dostępu", async () => {
  const db = new PGlite();
  const a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    c = crypto.randomUUID();
  const exec = (s) => db.exec(s);
  await exec(
    `create role service_role;create role anon;create role authenticated;create schema auth;create schema storage;create table auth.users(id uuid primary key,banned_until timestamptz);create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text,created_at timestamptz default now());grant usage on schema auth,storage to authenticated;insert into auth.users(id) values ('${a}'),('${b}'),('${c}');`,
  );
  await exec(await readFile("supabase/001.sql", "utf8"));
  await exec(await readFile("supabase/002.sql", "utf8"));
  await exec(await readFile("supabase/003.sql", "utf8"));
  await exec(await readFile("supabase/004.sql", "utf8"));
  await exec(await readFile("supabase/005.sql", "utf8"));
  await exec(await readFile("supabase/006.sql", "utf8"));
  await exec(await readFile("supabase/007.sql", "utf8"));
  await exec(await readFile("supabase/008.sql", "utf8"));
  await exec(await readFile("supabase/009.sql", "utf8"));
  await exec(await readFile("supabase/010.sql", "utf8"));
  const as = (u) => exec("set role authenticated;set app.uid='" + u + "'");
  const first = async (s) => Object.values((await db.query(s)).rows[0])[0];
  await as(a);
  const device = await first(
    `insert into push_subscriptions(owner,endpoint,subscription) values ('${a}','https://web.push.apple.com/test','{"endpoint":"https://web.push.apple.com/test","keys":{"auth":"x","p256dh":"y"}}') returning id`,
  );
  await as(b);
  await assert.rejects(exec(`select request_push_test('${device}')`));
  await as(a);
  await exec(`select request_push_test('${device}')`);
  await assert.rejects(exec(`select request_push_test('${device}')`));
  await assert.rejects(exec("select take_push_jobs()"));
  await exec("reset role;set role service_role");
  await exec(
    "select flags from user_settings limit 0;select subscription from push_subscriptions limit 0;update notifications set sent=true where false",
  );
  assert.equal(await first("select test_device from take_push_jobs()"), device);
  assert.equal(await first("select count(*) from take_push_jobs()"), 0);
  await exec("reset role");
  await as(a);
  await exec(
    `insert into prayer_sessions(owner,day,time,note) values('${a}',(now() at time zone 'Europe/Warsaw')::date,'12:00','private');select social('invite','${b}');`,
  );
  await as(b);
  assert.equal(await first("select count(*) from prayer_sessions"), 0);
  await assert.rejects(
    exec(
      `insert into prayer_sessions(owner,day,time) values('${a}',(now() at time zone 'Europe/Warsaw')::date,'12:00')`,
    ),
  );
  await exec(
    `select social('accept','${a}',(select id from friend_requests));select social('pair','${a}');insert into prayer_sessions(owner,day,time) values('${b}',(now() at time zone 'Europe/Warsaw')::date,'12:00')`,
  );
  await as(a);
  await exec(
    `select social('join','${b}',(select id from shared_streaks));insert into shared_posts(owner,day,recipients) values('${a}',(now() at time zone 'Europe/Warsaw')::date,array['${b}'::uuid]);select social('remind','${b}')`,
  );
  await assert.rejects(exec(`select social('remind','${b}')`));
  assert.equal(await first("select count(*) from shared_streak_days"), 1);
  const group = crypto.randomUUID(),
    intent = crypto.randomUUID(),
    plan = crypto.randomUUID(),
    prayer = crypto.randomUUID();
  const date = "(now() at time zone 'Europe/Warsaw')::date";
  await exec(`insert into profiles(owner,name,handle) values('${a}','Adam','adam');
  insert into friend_prayers(id,owner,peer,day) values('${prayer}','${a}','${b}',${date});
  insert into groups(id,owner,name,code,access,minimum) values('${group}','${a}','Wspólnota','kod','code',1);
  update group_members set participates=true where owner='${a}';
  insert into prayer_intentions(id,owner,name,starts) values('${intent}','${a}','Intencja',${date});
  insert into intention_testimonies(owner,intent,body) values('${a}','${intent}','Świadectwo');
  insert into memory_reflections(owner,session,day,body) select '${a}',id,${date},'Refleksja' from prayer_sessions;
  insert into reading_plan_enrollments(id,owner,plan,starts,length_days) values('${plan}','${a}','base-0',${date},7);
  insert into reading_plan_progress(owner,enrollment,idx,note) values('${a}','${plan}',0,'Notatka');
  insert into widget_preferences(owner,peer) values('${a}','${b}')`);
  await assert.rejects(
    exec(
      `insert into friend_prayers(owner,peer,day) values('${a}','${b}',${date})`,
    ),
  );
  assert.equal((await first("select widget_data('regularity')")).series, 1);
  await exec(
    `insert into profiles(owner,name,handle) values ('${a}','Adam','adam') on conflict(owner) do nothing`,
  );
  await as(b);
  await exec(
    `insert into profiles(owner,name,handle) values('${b}','Barbara','barbara')`,
  );
  await as(a);
  assert.equal((await first("select widget_data('pair')")).series, 1);
  await as(b);
  assert.equal(await first("select count(*) from groups"), 0);
  assert.equal(await first("select count(*) from prayer_intentions"), 0);
  await exec(
    `select respond_prayer('${prayer}','Amen');select join_circle('kod');update group_members set participates=true where owner='${b}'`,
  );
  assert.equal(await first("select total from group_streaks"), 2);
  assert.equal(await first("select needed from group_streaks"), 2);
  await assert.rejects(
    exec(`update group_members set role='admin' where owner='${b}'`),
  );
  await assert.rejects(
    exec(
      `insert into group_posts(owner,circle,announcement) values('${b}','${group}',true)`,
    ),
  );
  await as(a);
  assert.equal(await first("select answer from friend_prayers"), "Amen");
  await exec(
    `update prayer_intentions set circles=array['${group}'::uuid];insert into group_posts(owner,circle,announcement) values('${a}','${group}',true)`,
  );
  await as(b);
  assert.equal(await first("select count(*) from prayer_intentions"), 1);
  assert.equal(await first("select count(*) from group_announcements"), 1);
  for (const t of [
    "intention_testimonies",
    "reading_plan_progress",
    "memory_reflections",
    "widget_preferences",
  ])
    assert.equal(await first("select count(*) from " + t), 0);
  await exec(
    `insert into intention_prayers(owner,intent,day) values('${b}','${intent}',${date})`,
  );
  await as(a);
  assert.equal(await first("select count(*) from intention_prayers"), 1);
  await as(c);
  for (const t of [
    "groups",
    "group_members",
    "group_posts",
    "prayer_intentions",
    "friend_prayers",
    "monthly_recaps",
  ])
    assert.equal(await first("select count(*) from " + t), 0);
  await as(b);
  // Only test fixtures supply storage metadata. Production uploads use Storage.
  const paths = [a, b, b, a, a, a].map(
    (owner) => owner + "/" + crypto.randomUUID() + ".jpg",
  );
  await exec(
    "reset role;insert into storage.objects(bucket_id,name) values " +
      paths.map((p) => "('moments','" + p + "')").join(","),
  );
  for (const owner of [a, b]) {
    await as(owner);
    await exec(
      `insert into user_consents(owner,active,accepted) values('${owner}',true,now())`,
    );
  }
  await as(a);
  const publish = (file, peer, circle, tags = false) =>
    first(
      `select publish_moment('${file}','Zdjęcie','Ps 23','{${peer || ""}}','{${circle || ""}}','{${tags ? peer : ""}}')`,
    );
  await assert.rejects(publish(paths[0], null, null));
  await assert.rejects(publish(paths[0], c, null));
  await assert.rejects(publish(paths[1], b, null));
  const m1 = await publish(paths[0], b, null, true),
    mGroup = await publish(paths[3], null, group);
  assert.equal(
    await first(
      "select extract(epoch from (expires-created))::int from moments limit 1",
    ),
    86400,
  );
  const asset = (p) => first(`select moment_asset('${p}')`);
  await as(c);
  assert.equal(await asset(paths[0]), false);
  assert.equal(await asset(paths[3]), false);
  await assert.rejects(exec(`select moment_react('${m1}','Amen',null)`));
  await as(b);
  assert.equal(await asset(paths[0]), true);
  assert.equal(await asset(paths[3]), true);
  await exec(
    `select moment_react('${m1}','Selfie','${paths[2]}');select moment_answer((select id from moment_tags),true,false)`,
  );
  const m2 = await publish(paths[1], a, null);
  await as(c);
  assert.equal(await asset(paths[2]), false);
  await as(a);
  assert.equal(await asset(paths[2]), true);
  assert.equal(await first("select status from moment_tags"), "accepted");
  await exec(`select request_moment_pair('${m1}','${m2}')`);
  await assert.rejects(
    exec("select moment_answer((select id from moment_pairs),true,true)"),
  );
  await as(b);
  await exec("select moment_answer((select id from moment_pairs),true,true)");
  assert.equal(await first("select status from moment_pairs"), "accepted");
  await as(a);
  await exec(`select moment_manage('${m1}','delete')`);
  await as(b);
  assert.equal(await asset(paths[0]), false);
  assert.equal(await asset(paths[2]), false);
  await as(a);
  const old = await publish(paths[4], b, null);
  await exec(
    `reset role;update moments set created=now()-interval '25 hours',expires=now()-interval '1 hour' where id='${old}'`,
  );
  await as(b);
  assert.equal(await asset(paths[4]), false);
  await assert.rejects(exec(`select moment_react('${old}','Amen',null)`));
  await as(a);
  await exec(`insert into moment_settings(owner,mode,at_time,target) values('${a}','friends','09:00','camera');
  select invite_moment_alarm('${b}','08:00');select invite_moment_alarm('${b}','09:00')`);
  await as(b);
  await exec(
    `insert into moment_settings(owner,mode,target) values('${b}','shared','prayer');select answer_alarm((select id from moment_alarms),true)`,
  );
  await exec(
    "reset role;select queue_moments('2026-01-02 09:00');select queue_moments('2026-01-02 09:00')",
  );
  assert.equal(
    await first("select count(*) from notifications where kind=11"),
    2,
  );
  await exec(
    `update moment_settings set mode='random',at_time='10:00',until_time='10:01' where owner='${a}';select queue_moments('2026-01-03 10:00');update groups set moment_time='13:00';select queue_moments('2026-01-03 13:00')`,
  );
  assert.equal(
    await first(
      "select count(*) from notifications where kind=11 and tag like '%10:00'",
    ),
    1,
  );
  assert.equal(
    await first(
      "select count(*) from notifications where kind=11 and tag like '%13:00'",
    ),
    2,
  );
  await as(b);
  await exec(`delete from group_members where owner='${b}'`);
  assert.equal(await first("select count(*) from prayer_intentions"), 0);
  await as(a);
  assert.equal(await asset(paths[3]), true);
  await as(b);
  assert.equal(await asset(paths[3]), false);
  await exec("reset role;select queue_reminders()");
  await as(a);
  await as(c);
  assert.equal(await first("select count(*) from shared_posts"), 0);
  await as(b);
  assert.equal(await first("select count(*) from shared_posts"), 1);
  await exec(`select social('block','${a}')`);
  assert.equal(await first("select count(*) from shared_posts"), 0);
  assert.equal(await asset(paths[0]), false);
  await as(a);
  assert.equal(await asset(paths[1]), false);
  await db.close();
});
import { catalog, validRef } from "../lib/plans.ts";
import { recap } from "../lib/recap.ts";
test("13 planów, poprawne rozdziały i pełny rok", () => {
  assert.equal(catalog.length, 13);
  assert.deepEqual(
    catalog.slice(0, 6).map((p) => p.days.length),
    [7, 30, 21, 90, 30, 365],
  );
  const refs = catalog[5].days.flatMap((d) => d.refs);
  assert.equal(
    new Set(refs).size,
    books.reduce((n, b) => n + Number(b[2]), 0),
  );
  for (let p of catalog)
    for (let d of p.days) assert.ok(d.refs.length && d.refs.every(validRef));
});
test("Podsumowania bez podwójnego naliczenia i bez ujawniania treści", () => {
  const d = {
    prayer_sessions: [
      { day: "2026-01-01", note: "prywatne", seconds: 120, intentions: ["a"] },
      { day: "2026-01-01", seconds: 0, intentions: ["a"] },
      { day: "2025-12-31", seconds: 999 },
    ],
    intention_prayers: [],
    memory_reflections: [],
    shared_streaks: [],
    bible_bookmarks: [],
  };
  const slides = recap(d, "2026", "2026-12-23", "me");
  assert.deepEqual(
    slides.map((x) => x.value),
    [1, "2 min", 1, 1, 1],
  );
  assert.ok(!JSON.stringify(slides).includes("prywatne"));
  assert.equal(recap(d, "2026-02", "2026-12-23", "me").length, 0);
});
test("Vault i zadanie push · tylko serwer inicjalizuje klucze", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role authenticated;create role anon;create role service_role;
create schema vault;create table vault.secrets(name text unique,decrypted_secret text);
create view vault.decrypted_secrets as select * from vault.secrets;
create function vault.create_secret(text,text) returns void language sql as $$insert into vault.secrets values($2,$1)$$;
create schema cron;create function cron.schedule(text,text,text) returns text language sql as $$select $3$$;`);
    const sql = (await readFile("supabase/push-cron.sql", "utf8"))
      .replaceAll("PROJECT_REF", "abcdefghijklmnopqrst")
      .replace(/^create extension .*$/gm, "");
    await db.exec(sql);
    const token = (
      await db.query(
        "select decrypted_secret from vault.secrets where name='namiot_dispatch'",
      )
    ).rows[0].decrypted_secret;
    assert.equal(token.length, 72);
    await db.exec("set role authenticated");
    await assert.rejects(db.exec("select dispatch_config('bad','{}')"));
    await db.exec("reset role;set role service_role");
    await assert.rejects(db.exec("select dispatch_config('bad','{}')"));
    for (const key of ["original", "alternate"])
      await db.query("select dispatch_config($1,$2::jsonb)", [
        token,
        JSON.stringify({ publicKey: key, privateKey: "test" }),
      ]);
    await db.exec("reset role;set role authenticated");
    assert.equal(
      (await db.query("select push_public_key() as key")).rows[0].key,
      "original",
    );
    await assert.rejects(db.exec("select * from vault.decrypted_secrets"));
  } finally {
    await db.close();
  }
});
