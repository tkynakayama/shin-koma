import { skills, version } from "../lib/data";
import { orders } from "../lib/orders";
import { PGlite } from "@electric-sql/pglite";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("Postgres RLS、二重付与・所有権変更拒否、対局分離とレート確定", async () => {
  const db = new PGlite();
  try {
    const a = crypto.randomUUID(),
      b = crypto.randomUUID(),
      c = crypto.randomUUID();
    await db.exec(`create schema auth;create role anon;create role authenticated;create role service_role bypassrls;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid stable language sql as $$select current_setting('test.uid')::uuid$$;
 grant usage on schema auth to authenticated;
 insert into auth.users values('${a}'),('${b}'),('${c}');`);
    await db.exec(
      readFileSync("supabase/migrations/202612120001_shinkoma.sql", "utf8"),
    );
    await db.exec(
      readFileSync("supabase/migrations/202612120002_sk_skills.sql", "utf8"),
    );
    await db.exec(
      readFileSync("supabase/migrations/202612120003_sk_catalog.sql", "utf8"),
    );
    await db.exec(`set role service_role;
 select sk_bootstrap('${a}'),sk_bootstrap('${b}'),sk_bootstrap('${c}');select sk_bootstrap('${a}');
 insert into sk_rooms(code,host,guest,created,game) values('FEDCBA987654','${a}','${b}',10,'{"ranked":true,"base":{"magic":true}}');
 set role authenticated;set test.uid='${a}';`);
    expect((await db.query("select * from sk_pieces")).rows).toHaveLength(5);
    expect((await db.query("select * from sk_profiles")).rows).toHaveLength(1);
    expect((await db.query("select * from sk_rooms")).rows).toHaveLength(1);
    for (const [category, expected] of [
      ["piece", skills],
      ["order", orders.map((o, id) => ({ ...o, id }))],
    ] as const) {
      const result = await db.query(
        "select definition from sk_catalog where category=$1 and rule_version=$2 order by id",
        [category, version],
      );
      expect(result.rows).toEqual(
        expected.map((definition) => ({ definition })),
      );
    }
    for (const sql of [
      "delete from sk_catalog",
      "update sk_pieces set skill=4",
      "update sk_rooms set rev=0",
      "delete from sk_profiles",
      `select sk_bootstrap('${a}')`,
      "insert into sk_pieces(skill) values(2)",
      "select * from sk_ratings",
    ]) {
      await expect(db.exec(sql)).rejects.toThrow(/permission denied/);
    }
    await db.exec(`set test.uid='${c}'`);
    expect((await db.query("select * from sk_rooms")).rows).toHaveLength(0);
    await db.exec(`set role service_role;
 update sk_rooms set game=game||'{"result":{"winner":0}}'::jsonb,rev=1 where rev=0;
 update sk_rooms set game=game where rev=1;
 update sk_rooms set rev=2 where rev=0;`);
    expect(
      (await db.query("select rating,played from sk_ratings order by rating"))
        .rows,
    ).toEqual([
      { rating: 1488, played: 1 },
      { rating: 1512, played: 1 },
    ]);
    expect((await db.query("select rev from sk_rooms")).rows).toEqual([
      { rev: 1 },
    ]);
  } finally {
    await db.close();
  }
}, 30000);
