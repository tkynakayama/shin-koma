import { matchVersion } from "./orders";
import { z } from "zod";
import { settings, moveInput, skill } from "./schema";
import { challenges, type Match } from "./play";
import { chapters, skills, starter, version } from "./data";
import { apply, legal, same } from "./rules";
const int = z.number().int().nonnegative();
const side = z.union([z.literal(0), z.literal(1)]);
const clocks = z.tuple([z.number().nonnegative(), z.number().nonnegative()]);
const piece = z
  .object({
    id: int.max(80),
    s: side,
    k: int.max(7),
    a: skill.optional(),
    skin: skill.optional(),
    p: z.boolean().optional(),
    spent: z.boolean().optional(),
    paid: z.boolean().optional(),
  })
  .refine((p) => p.a === undefined || skills[p.a].kind === p.k);
const base = z
  .object({
    b: z.array(piece.nullable()).length(81),
    h: z.tuple([z.array(piece), z.array(piece)]),
    magic: z.boolean(),
    energy: z.tuple([int.max(10), int.max(10)]),
    turn: z.literal(0),
    rule: z.enum(["1.1", version, matchVersion]).optional(),
    used: z.tuple([z.boolean(), z.boolean()]).optional(),
    spells: z.tuple([int.max(9), int.max(9)]).optional(),
    timed: z.boolean().optional(),
  })
  .refine((g) => {
    const pieces = [...g.b, ...g.h.flat()].filter((p) => p != null);
    return (
      (g.rule !== matchVersion ||
        ((!g.magic || (g.spells && g.used)) &&
          pieces.every((p) => p.a === undefined))) &&
      new Set(pieces.map((p) => p.id)).size === pieces.length &&
      [0, 1].every(
        (s) => g.b.filter((p) => p?.s === s && p.k === 7).length === 1,
      )
    );
  });
const match = z.object({
  id: z.uuid(),
  version: z.enum(["1.0", "1.1", version, matchVersion]),
  player: side,
  config: settings.shape.config,
  base,
  clocks,
  stamp: int,
  moves: z.array(moveInput).max(5000),
  clockHistory: z.array(clocks).optional(),
  puzzle: int.max(challenges.length - 1).optional(),
  story: int.max(chapters.length - 1).optional(),
  result: z.object({ reason: z.string(), winner: side.nullable() }).optional(),
  online: z.boolean().optional(),
  ranked: z.boolean().optional(),
});
// Local records are for playback only. Never turn them into inventory or ranked results.
export function playable(m: Match) {
  try {
    let g = m.base;
    for (const x of m.moves) {
      if (x.order !== undefined) {
        if (!legal(g).some((v) => same(v, x))) return false;
        g = apply(g, x);
        continue;
      }
      if (
        x.to < 0 ||
        x.to >= 81 ||
        x.from < -1 ||
        x.from >= 81 ||
        x.from === x.to
      )
        return false;
      const p =
        x.from < 0 ? g.h[g.turn].find((p) => p.id === x.id) : g.b[x.from];
      if (
        !p ||
        p.id !== x.id ||
        p.s !== g.turn ||
        g.b[x.to]?.k === 7 ||
        (x.ability !== undefined && x.ability !== p.a)
      )
        return false;
      g = apply(g, x);
    }
    return true;
  } catch {
    return false;
  }
}
const guest = z.object({
  pieces: z
    .array(z.object({ id: z.uuid(), skill }))
    .length(starter.length)
    .refine((a) => starter.every((x) => a.some((p) => p.skill === x))),
});
const progress = z
  .record(z.string(), int.max(10))
  .transform((p) =>
    Object.fromEntries(
      Object.entries(p).filter(
        ([key]) =>
          /^[sq]\d+$/.test(key) &&
          Number(key.slice(1)) <
            (key[0] === "s" ? chapters.length : challenges.length),
      ),
    ),
  );
export function validateLocal(name: string, value: unknown) {
  if (value == null) return value;
  if (name === "room")
    return z
      .string()
      .regex(/^(?:[0-9A-F]{12})?$/)
      .parse(value);
  if (name === "intro") return z.boolean().parse(value);
  if (name === "prefs") return settings.parse(value);
  if (name === "guest") return guest.parse(value);
  if (name.startsWith("progress")) return progress.parse(value);
  if (name.startsWith("active")) {
    const m = match.parse(value);
    if (m.result || m.online || !playable(m)) throw Error();
    return m;
  }
  if (name.startsWith("records")) {
    // Skip invalid entries separately so one damaged game cannot hide the rest.
    return z
      .array(z.unknown())
      .parse(value)
      .slice(0, 60)
      .flatMap((v) => {
        const parsed = match.safeParse(v);
        return parsed.success && parsed.data.result ? [parsed.data] : [];
      });
  }
  return value;
}
