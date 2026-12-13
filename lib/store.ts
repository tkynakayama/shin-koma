import { createClient } from "@supabase/supabase-js";
import type { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import type { Match } from "./play";
import { settings } from "./schema";
import { starter } from "./data";
import type { Account } from "./client";
export type Room = {
  code: string;
  rev: number;
  host: string;
  guest: string | null;
  queue: string | null;
  game: Match;
  nonces: string[];
  created: number;
};
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const configured = !!(
  url ||
  secret ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);
export const db =
  url && secret && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createClient(url, secret, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
let local: DatabaseSync;
function sqlite() {
  if (configured) throw Error("Supabase configuration incomplete");
  if (!local) {
    mkdirSync(".data", { recursive: true, mode: 0o700 });
    const { DatabaseSync } = process.getBuiltinModule(
      "node:sqlite",
    ) as typeof import("node:sqlite");
    local = new DatabaseSync(".data/shin-koma.sqlite");
    local.exec(
      "PRAGMA busy_timeout=2000;CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, rev INTEGER, queue TEXT, data TEXT NOT NULL);CREATE INDEX IF NOT EXISTS rooms_queue ON rooms(queue);CREATE TABLE IF NOT EXISTS safety(owner TEXT,target TEXT,code TEXT,reason TEXT,PRIMARY KEY(owner,target,code,reason))",
    );
  }
  return local;
}
export async function getRoom(code: string): Promise<Room | undefined> {
  if (db) {
    const { data, error } = await db
      .from("sk_rooms")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data ?? undefined;
  }
  const row = sqlite().prepare("SELECT data FROM rooms WHERE code=?").get(code);
  return row ? JSON.parse(String(row.data)) : undefined;
}
export async function queue(
  k: string,
  id: string,
  cutoff: number,
): Promise<Room | undefined> {
  if (db) {
    const { data, error } = await db
      .from("sk_rooms")
      .select("*")
      .eq("queue", k)
      .neq("host", id)
      .gt("created", cutoff)
      .order("created")
      .limit(30);
    if (error) throw error;
    if (!data.length) return;
    const blocks = await db
      .from("sk_blocks")
      .select("owner,target")
      .or("owner.eq." + id + ",target.eq." + id);
    if (blocks.error) throw blocks.error;
    const skip = new Set(
      blocks.data.map((b) => (b.owner === id ? b.target : b.owner)),
    );
    return data.find((r) => !skip.has(r.host));
  }
  const row = sqlite()
    .prepare(
      "SELECT data FROM rooms WHERE queue=? AND json_extract(data,'$.host')<>? AND json_extract(data,'$.created')>? AND NOT EXISTS (SELECT 1 FROM safety WHERE reason='block' AND ((owner=? AND target=json_extract(rooms.data,'$.host')) OR (target=? AND owner=json_extract(rooms.data,'$.host')))) ORDER BY rowid LIMIT 1",
    )
    .get(k, id, cutoff, id, id);
  return row ? JSON.parse(String(row.data)) : undefined;
}
export async function persist(room: Room, remove = false) {
  const { code, rev } = room;
  if (db) {
    const q = db.from("sk_rooms");
    const { data, error } = await (
      remove
        ? q.delete().eq("code", code).eq("rev", rev)
        : rev === 0
          ? q.insert(room)
          : q
              .update(room)
              .eq("code", code)
              .eq("rev", rev - 1)
    ).select("rev");
    if (error) throw error;
    return data?.length === 1;
  }
  const store = sqlite();
  if (remove)
    return (
      store.prepare("DELETE FROM rooms WHERE code=? AND rev=?").run(code, rev)
        .changes === 1
    );
  const json = JSON.stringify(room);
  return (
    (rev === 0
      ? store
          .prepare("INSERT INTO rooms VALUES(?,?,?,?)")
          .run(code, rev, room.queue, json)
      : store
          .prepare(
            "UPDATE rooms SET rev=?, queue=?, data=? WHERE code=? AND rev=?",
          )
          .run(rev, room.queue, json, code, rev - 1)
    ).changes === 1
  );
}
export async function profile(id: string): Promise<Account> {
  if (!db) throw Error();
  const r = await db.rpc("sk_bootstrap", { uid: id });
  if (r.error) throw r.error;
  const { data, error } = await db
    .from("sk_profiles")
    .select("settings,rev")
    .eq("id", id)
    .single();
  const p = await db
    .from("sk_pieces")
    .select("id,skill,source")
    .eq("owner", id);
  if (
    error ||
    p.error ||
    !p.data ||
    starter.some((skill) => !p.data.some((x) => x.skill === skill))
  )
    throw Error();
  return {
    ...data,
    settings: data.settings === null ? null : settings.parse(data.settings),
    pieces: p.data,
  };
}

export async function blocked(a: string, b: string) {
  if (db) {
    const { data, error } = await db
      .from("sk_blocks")
      .select("owner")
      .in("owner", [a, b])
      .in("target", [a, b])
      .limit(1);
    if (error) throw error;
    return !!data.length;
  }
  return !!sqlite()
    .prepare(
      "SELECT 1 FROM safety WHERE reason='block' AND ((owner=? AND target=?) OR (owner=? AND target=?))",
    )
    .get(a, b, b, a);
}
export async function report(
  owner: string,
  target: string,
  code: string,
  reason: string,
) {
  if (db) {
    const block = reason === "block";
    const { error } = await db
      .from(block ? "sk_blocks" : "sk_reports")
      .upsert(block ? { owner, target } : { owner, target, code, reason }, {
        ignoreDuplicates: true,
      });
    if (error) throw error;
  } else
    sqlite()
      .prepare("INSERT OR IGNORE INTO safety VALUES (?,?,?,?)")
      .run(owner, target, code, reason);
}
