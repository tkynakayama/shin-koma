import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import {
  report,
  blocked,
  db,
  configured,
  profile,
  getRoom,
  queue,
  persist,
  type Room,
} from "../../../lib/store";
import {
  challenges,
  puzzleReward,
  timeout,
  createMatch,
  advance,
  replay,
  defaults,
  remaining,
} from "../../../lib/play";
import { starter, version } from "../../../lib/data";
import {
  declare,
  initial,
  other,
  legal,
  same,
  type Side,
} from "../../../lib/rules";
export const runtime = "nodejs";
import {
  number,
  code,
  time,
  deck,
  bool,
  settings,
  moveInput,
} from "../../../lib/schema";
const opts = z.object({
  magic: bool,
  time,
  deck,
  mode: number.min(0).max(2),
  code: z.string().max(12),
});
const revision = number.min(0);
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status") }),
  z.object({ action: z.literal("account") }),
  z.object({
    action: z.literal("solve"),
    puzzle: number.min(0).max(challenges.length - 1),
    move: moveInput,
  }),
  z.object({ action: z.literal("save"), settings, rev: revision }),
  z.object({ action: z.literal("rank"), magic: bool }),
  opts.extend({ action: z.literal("create") }),
  opts.extend({ action: z.literal("join"), code }),
  z.object({ action: z.literal("cancel"), code }),
  z.object({
    action: z.literal("safety"),
    code,
    reason: z.enum(["block", "stall", "abuse", "other"]),
  }),
  z.object({ action: z.literal("read"), code, rev: revision.optional() }),
  z.object({
    action: z.literal("play"),
    code,
    rev: revision,
    nonce: z.uuid(),
    move: z.union([z.literal("resign"), z.literal("declare"), moveInput]),
  }),
]);
const onlineMatchesEnabled: boolean = false;
const buckets = new Map<string, { reset: number; count: number }>();
function limited(id: string, limit: number) {
  const now = Date.now();
  if (buckets.size > 10000)
    for (const [key, b] of buckets) if (b.reset < now) buckets.delete(key);
  const b = buckets.get(id);
  if (b && b.reset > now) return ++b.count > limit;
  if (buckets.size > 11000) return true;
  buckets.set(id, { reset: now + 60000, count: 1 });
  return false;
}
const failure = (error = "要求を確認してください。", status = 400) =>
  Response.json({ error }, { status });
const missing = () => failure("参加できる対局室がありません。", 404);
const conflict = () =>
  failure("他の操作が先に確定しました。再読み込みしてください。", 409);
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("sec-fetch-site") === "cross-site" ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return failure("アクセス拒否", 403);
    if (Number(req.headers.get("content-length")) > 8192) return failure();
    const reader = req.body?.getReader();
    if (!reader) return failure();
    const bytes = new Uint8Array(8192);
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.length > bytes.length - length) {
        await reader.cancel();
        return failure();
      }
      bytes.set(value, length);
      length += value.length;
    }
    const text = new TextDecoder().decode(bytes.subarray(0, length));
    const parsed = input.safeParse(JSON.parse(text));
    if (!parsed.success) return failure();
    const a = parsed.data;
    if (
      !onlineMatchesEnabled &&
      a.action !== "status" &&
      a.action !== "rank" &&
      a.action !== "account" &&
      a.action !== "save" &&
      a.action !== "solve"
    )
      return failure("オンライン対戦は工事中です。", 503);
    if (limited("global", 1500))
      return failure("しばらくお待ちください。", 429);
    if (configured && !db)
      return failure("Supabase 設定が不足しています。", 503);
    if (a.action === "status") {
      await getRoom("000000000000");
      return Response.json({ ready: true, version });
    }
    if (a.action === "rank") {
      if (!db) return Response.json([]);
      const { data, error } = await db
        .from("sk_ratings")
        .select("alias,rating")
        .eq("magic", a.magic)
        .order("rating", { ascending: false })
        .limit(20);
      if (error) throw error;
      return Response.json(data);
    }
    let id: string, cookie: string | undefined;
    if (db) {
      const token = req.headers
        .get("authorization")
        ?.match(/^Bearer (.+)$/)?.[1];
      if (!token) return failure("ログインが必要です。", 401);
      const { data, error } = await db.auth.getUser(token);
      if (error || !data.user || data.user.is_anonymous)
        return failure("再ログインしてください。", 401);
      id = data.user.id;
    } else {
      const existing = req.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)sk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
      cookie =
        existing && /^[a-f0-9]{64}$/.test(existing)
          ? existing
          : randomBytes(32).toString("hex");
      id = createHash("sha256").update(cookie).digest("hex");
    }
    const throttle = a.action === "create" || a.action === "join";
    if (limited(id + throttle, throttle ? 12 : 140))
      return failure("しばらくお待ちください。", 429);
    if (a.action === "solve") {
      if (!db) return failure("未接続です。", 503);
      const skill = puzzleReward(a.puzzle, a.move);
      if (skill === undefined) return failure("課題未達成です。");
      await profile(id);
      const { error } = await db
        .from("sk_pieces")
        .upsert(
          { owner: id, skill, source: "challenge" },
          { ignoreDuplicates: true, onConflict: "owner,skill" },
        );
      if (error) throw error;
      return Response.json((await profile(id)).pieces);
    }
    if (a.action === "account" || a.action === "save") {
      if (!db) return failure("未接続です。", 503);
      if (a.action === "account") {
        const account = await profile(id);
        const { data, error } = await db
          .from("sk_rooms")
          .select("host,guest,code,game")
          .or("host.eq." + id + ",guest.eq." + id)
          .order("created", { ascending: false })
          .limit(30);
        if (error) throw error;
        const records = data
          .filter((r) => r.game.result)
          .map((r) => ({ ...r.game, player: r.host === id ? 0 : 1 }));
        const active = data.find((r) => r.guest && !r.game.result)?.code;
        return Response.json({ ...account, records, active });
      }
      const { data, error } = await db
        .from("sk_profiles")
        .update({ settings: a.settings, rev: a.rev + 1 })
        .eq("id", id)
        .eq("rev", a.rev)
        .select("rev")
        .maybeSingle();
      if (error) throw error;
      return data ? Response.json(data) : conflict();
    }
    const reply = (room: Room) => {
      const seat = room.host === id ? 0 : 1;
      const res = Response.json({
        code: room.code,
        rev: room.rev,
        waiting: !room.guest,
        mode: room.queue ? (room.game.ranked ? 2 : 1) : 0,
        expires: room.created + 900000,
        seat,
        match: { ...room.game, player: seat },
        now: Date.now(),
      });
      if (cookie)
        res.headers.append(
          "Set-Cookie",
          `sk_session=${cookie}; HttpOnly; SameSite=Strict; Path=/api/game; Max-Age=604800${new URL(req.url).protocol === "https:" ? "; Secure" : ""}`,
        );
      return res;
    };
    if (a.action === "create" || a.action === "join") {
      if (a.mode === 2 && !db)
        return failure("ランク戦には認証が必要です。", 403);
      const owns = db
        ? (await profile(id)).pieces.map((p) => p.skill)
        : starter;
      if (a.deck.some((x) => !owns.includes(x)))
        return failure("未所持の駒が含まれます。", 403);
      const now = Date.now(),
        k = a.mode ? a.mode + "-" + a.magic : null,
        cutoff = now - 900000;
      const r =
        a.action === "join"
          ? await getRoom(a.code)
          : k
            ? await queue(k, id, cutoff)
            : undefined;
      if (r) {
        if (
          r.host === id ||
          r.guest ||
          r.created < cutoff ||
          (a.action === "join" && r.queue) ||
          r.game.version !== version
        )
          return missing();
        if (await blocked(id, r.host)) return missing();
        const game = r.game;
        const base = game.base;
        if (base.magic !== a.magic)
          return failure("ルームと同じルールを選んでください。");
        const rival = initial(base.magic ? [[], a.deck] : undefined);
        base.b = base.b.map((p, i) => (p?.s === 1 ? rival.b[i] : p));
        r.guest = id;
        r.queue = null;
        r.game.stamp = Date.now();
        r.rev++;
        return (await persist(r)) ? reply(r) : conflict();
      }
      if (a.action === "join") return missing();
      const game = createMatch(
        {
          ...defaults,
          time: a.mode ? 5 : a.time,
          magic: a.magic,
          hints: false,
          undo: false,
        },
        a.deck,
      );
      game.base.b = initial(a.magic ? [a.deck, []] : undefined).b;
      game.online = true;
      game.ranked = a.mode === 2;
      const room = {
        code: randomBytes(6).toString("hex").toUpperCase(),
        game,
        rev: 0,
        host: id,
        guest: null,
        queue: k,
        created: now,
        nonces: [],
      };
      return (await persist(room)) ? reply(room) : conflict();
    }
    const r = await getRoom(a.code);
    if (!r || (r.host !== id && r.guest !== id)) return missing();
    if (a.action === "safety") {
      if (!r.guest) return missing();
      await report(id, r.host === id ? r.guest : r.host, r.code, a.reason);
      return Response.json({ ok: true });
    }
    if (a.action === "cancel")
      return !r.guest && (await persist(r, true))
        ? Response.json({})
        : conflict();
    const seat: Side = r.host === id ? 0 : 1,
      g = r.game;
    if (g.version !== version && g.version !== "1.0" && g.version !== "1.1")
      return failure("対局バージョンが異なります。", 409);
    const turn = (g.moves.length % 2) as Side,
      now = Date.now();
    const expired = r.guest ? timeout(g, now) : undefined;
    if (expired) {
      r.game = expired;
    } else if (a.action === "read") {
      if (!r.guest && r.created < now - 900000) return missing();
      return a.rev === r.rev ? Response.json({ now }) : reply(r);
    } else {
      if (r.nonces.includes(a.nonce)) return reply(r);
      if (a.rev !== r.rev || g.result || !r.guest) return conflict();
      if (a.move === "resign")
        r.game = {
          ...g,
          result: { winner: other(seat), reason: "投了" },
          clocks: remaining(g, now),
          stamp: now,
        };
      else {
        if (turn !== seat) return failure("手番が違います。", 403);
        const position = replay(g),
          pos = position.g,
          move = a.move;
        if (move === "declare") {
          const result = declare(pos);
          if (!result) return failure();
          r.game = { ...g, result, clocks: remaining(g, now), stamp: now };
        } else {
          const valid = legal(pos).find((m) => same(m, move));
          if (!valid) return failure("その手は指せません。");
          r.game = advance(g, valid, now, position);
        }
      }
      r.nonces.push(a.nonce);
    }
    r.rev++;
    return (await persist(r)) ? reply(r) : conflict();
  } catch (e) {
    return e instanceof SyntaxError
      ? failure()
      : failure("サーバー処理に失敗しました。", 503);
  }
}
