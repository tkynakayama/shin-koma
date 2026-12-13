import { expect, test } from "vitest";
import { initial, check, legal, key, apply, entry, same } from "../lib/rules";
import {
  createMatch,
  defaults,
  advance,
  timeout,
  finishLocal,
  rewind,
  replay,
  rewards,
  challenges,
  puzzleReward,
} from "../lib/play";
import { validateLocal, playable } from "../lib/local";
import { starter, skills, version } from "../lib/data";
import { prefs } from "../lib/settings";
import { think } from "../lib/ai";
const clone = <T>(input: T) => JSON.parse(JSON.stringify(input));
const timed = () => ({ ...createMatch({ ...defaults, time: 3 }), stamp: 100 });
test("全能力に練習局面を用意。初期配布と検証報酬を合わせて全種、重複なし", () => {
  expect(challenges.map((q) => q.a).sort((a, b) => a - b)).toEqual(
    skills.map((x) => x.id),
  );
  expect(
    [...starter, ...rewards.filter((x) => x !== undefined)].sort(
      (a, b) => a - b,
    ),
  ).toEqual(skills.map((x) => x.id));
});
test.each(challenges.map((q, i) => ({ ...q, i })))(
  "第$i 番目の局面は初手で相手玉が安全、解答は一意、盤上の効果が成立",
  (q) => {
    const g = q.base;
    expect(check(g, 1)).toBe(false);
    const moves = legal(g);
    const solutions = moves.filter((m) => m.ability === q.a && m.to === q.to);
    expect(solutions).toHaveLength(1);
    const after = apply(g, solutions[0]);
    expect(check(after, 0)).toBe(false);
    expect(after.energy[0]).toBe(0);
    if ([1, 10, 11, 12, 14].includes(q.i)) expect(check(g)).toBe(true);
    if ([9, 15, 16, 17].includes(q.i)) expect(check(after)).toBe(true);
    if (q.i === 12) expect(after.shield).toBe(q.from);
    if (q.i === 13) expect(after.b[40]?.k).toBe(6);
    for (const m of moves)
      if (!same(m, solutions[0])) expect(puzzleReward(q.i, m)).toBeUndefined();
  },
);
test("反逆の歩兵の二歩・旧ルール互換・と金は除外", () => {
  const g = structuredClone(challenges[0].base);
  g.b[48] = { id: 48, k: 0, s: 0 };
  const has = () => legal(g).some((x) => x.ability === 0 && x.to === 30);
  expect(has()).toBe(false);
  const newKey = key(g);
  delete g.rule;
  expect(key(g)).not.toBe(newKey);
  expect(has()).toBe(true);
  g.rule = version;
  g.b[48].p = true;
  expect(has()).toBe(true);
});
test("締切と同時なら投了・着手・待ったより時間切れを優先", () => {
  const m = timed();
  expect(timeout(m, 180099)).toBeUndefined();
  for (const x of [
    advance(m, legal(m.base)[0], 180100),
    finishLocal(m, { winner: 0, reason: "入玉宣言" }, 180100),
    rewind(m, 180100),
  ]) {
    expect(x.result).toEqual({ winner: 1, reason: "時間切れ" });
    expect(x.clocks).toEqual([0, 180000]);
    expect(x.moves).toHaveLength(0);
  }
});
test("待ったは消費時間を巻き戻さず、投了時は時計を固定する", () => {
  const m = timed();
  const a = advance(m, legal(m.base)[0], 1100);
  const b = advance(a, legal(replay(a).g)[0], 3100);
  expect(b.clockHistory).toEqual([
    [179000, 180000],
    [179000, 178000],
  ]);
  const r = rewind(b, 4100);
  expect(r.clocks).toEqual([178000, 178000]);
  expect(r.clockHistory).toEqual([]);
  const end = finishLocal(b, { reason: "投了", winner: 1 }, 5100);
  expect(end.clocks).toEqual([177000, 178000]);
  expect(rewind(end, 7100)).toBe(end);
  expect(timeout(end, 900000)).toBeUndefined();
  expect(advance(end, legal(m.base)[0])).toBe(end);
});
test("旧版の対局と新しい棋譜を併読し、破損分だけ隔離", () => {
  const old = clone(createMatch(defaults));
  old.version = "1.0";
  delete old.base.rule;
  const played = advance(old, legal(old.base)[0]);
  expect(validateLocal("active", clone(played))).toMatchObject({
    version: "1.0",
  });
  const record = finishLocal(played, { winner: 0, reason: "投了" });
  expect(validateLocal("records", [clone(record), { id: "bad" }])).toHaveLength(
    1,
  );
  expect(playable({ ...record, moves: [{ ...record.moves[0], id: 82 }] })).toBe(
    false,
  );
  expect(() => validateLocal("active", clone(record))).toThrow();
  expect(() =>
    validateLocal("active", { ...old, moves: [{ from: 45, id: 2, to: 1 }] }),
  ).toThrow();
  expect(() =>
    validateLocal("prefs", { ...prefs, decks: [[70], [], []] }),
  ).toThrow();
  expect(validateLocal("prefs", clone(prefs))).toMatchObject(prefs);
});
test("ゼロ秒・探索1ノード制限でも合法手を返し、入力を保持", () => {
  const g = initial(),
    before = key(g);
  for (let i = 1; i <= 10; i++) {
    const res = think({
      g,
      level: i,
      style: 0,
      ms: 0,
      nodes: 1,
      history: [entry(g)],
    });
    expect(res.count).toBeLessThanOrEqual(1);
    expect(legal(g).some((m) => same(m, res.move))).toBe(true);
    expect(key(g)).toBe(before);
  }
});
test("通常初期局面の合法手数と二手、三手の分岐数を照合", () => {
  const root = initial();
  const replies = legal(root).flatMap((m) => {
    const g = apply(root, m);
    return legal(g).map((x) => apply(g, x));
  });
  expect(replies).toHaveLength(900);
  expect(replies.reduce((n, g) => n + legal(g).length, 0)).toBe(25470);
});
