import { expect, test } from "vitest";
import {
  initial,
  legal,
  apply,
  check,
  end,
  entry,
  key,
  declare,
  same,
  type State,
} from "../lib/rules";
import { skills, deckError, decks, npcs } from "../lib/data";
import { think } from "../lib/ai";
function blank() {
  const g = initial([[], []], [10, 10]);
  g.b.fill(null);
  g.b[80] = { id: 80, s: 0, k: 7 };
  g.b[0] = { id: 0, s: 1, k: 7 };
  return g;
}
test("平手の合法手数 perft", () => {
  function perft(g: State, d: number): number {
    return d ? legal(g).reduce((n, m) => n + perft(apply(g, m), d - 1), 0) : 1;
  }
  expect([1, 2, 3].map((d) => perft(initial(), d))).toEqual([30, 900, 25470]);
});
test("強制成り・任意成り・二歩・行き所", () => {
  const g = blank();
  g.b[12] = { id: 12, s: 0, k: 0 };
  g.b[23] = { id: 23, s: 0, k: 3 };
  g.h[0] = [
    { id: 5, s: 0, k: 0 },
    { id: 6, s: 0, k: 2 },
  ];
  const ms = legal(g);
  expect(ms.filter((m) => m.from === 12).map((m) => m.up)).toEqual([true]);
  expect(ms.filter((m) => m.from === 23 && m.to === 14)).toHaveLength(2);
  expect(
    ms.some(
      (m) =>
        (m.id === 5 && (m.to % 9 === 3 || m.to < 9)) ||
        (m.id === 6 && m.to < 18),
    ),
  ).toBe(false);
});
test("打ち歩詰めと特殊回避", () => {
  const g = blank();
  g.b[1] = { id: 1, s: 1, k: 1 };
  g.b[18] = { id: 18, s: 0, k: 4 };
  g.h[0] = [{ id: 23, k: 0, s: 0 }];
  expect(legal(g).some((m) => m.id === 23 && m.to === 9)).toBe(false);
  g.b[10] = { id: 10, s: 1, k: 3, a: 8 };
  expect(legal(g).some((m) => m.id === 23 && m.to === 9)).toBe(true);
});
test("王手放置禁止・詰み", () => {
  const g = blank();
  g.b[71] = { id: 71, s: 1, k: 6 };
  g.b[61] = { id: 61, s: 1, k: 4 };
  g.b[79] = { id: 79, s: 0, k: 1 };
  expect(check(g)).toBe(true);
  expect(legal(g)).toHaveLength(0);
  expect(end(g, [entry(g)])?.winner).toBe(1);
});
test("神力・駒ID・持駒化", () => {
  const g = blank();
  g.energy = [1, 2];
  g.b[40] = { id: 5, s: 0, k: 6, a: 16 };
  g.b[31] = { id: 8, s: 1, k: 5, a: 12, p: true };
  const n = apply(
    g,
    legal(g).find((m) => m.to === 31)!,
  );
  expect(n.energy).toEqual([1, 6]);
  expect(n.h[0][0]).toEqual({ id: 8, k: 5, s: 0, paid: true });
  n.turn = 0;
  n.b[23] = { id: 23, s: 1, k: 3 };
  const dropped = apply(
    n,
    legal(n).find((m) => m.id === 8 && m.to === 33)!,
  );
  const taken = apply(
    dropped,
    legal(dropped).find((m) => m.from === 23 && m.to === 33)!,
  );
  expect(taken.energy).toEqual([1, 6]);
  expect(taken.h[1][0].id).toBe(8);
});
test("通常・千日手・連続王手・持将棋", () => {
  const g = initial();
  const h = Array.from({ length: 7 }, (_, i) => ({
    key: i % 2 ? "x" : key(g),
    check: false,
  }));
  expect(end(g, h)?.winner).toBeNull();
  expect(
    end(
      g,
      h.map((e, i) => ({ ...e, check: i % 2 === 0 })),
    )?.winner,
  ).toBe(0);
  expect(
    end(
      g,
      Array.from({ length: 501 }, (_, i) => ({ key: "" + i, check: false })),
    )?.reason,
  ).toBe("持将棋");
  expect(declare(g)).toBeUndefined();
});
test("編成", () => {
  for (const d of decks) expect(deckError(d)).toBe("");
  expect(deckError([12, 13])).toBeTruthy();
  expect(deckError([15, 10, 9])).toBeTruthy();
});
test.each(skills)("$name の発動・消費・制限", (skill) => {
  const g = blank(),
    a = skill.id;
  const origin = a === 24 ? 49 : 40;
  g.b[origin] = { id: 40, s: 0, k: skill.kind, a };
  if ([0, 8].includes(a)) {
    const i = a ? 41 : 30;
    g.b[i] = { id: i, k: 2, s: 1 };
  }
  if ([3, 10, 13, 15].includes(a)) {
    const i = a === 13 ? 30 : 31;
    g.b[i] = { id: i, k: 0, s: 0 };
  }
  const m = legal(g).find((m) => m.ability === a)!;
  expect(m).toBeDefined();
  const next = apply(g, m);
  expect(next.energy[0]).toBe(10 - skill.power);
  expect(next.b[m.to]?.spent).toBe(true);
  expect(next.shield).toBe(a === 9 ? 40 : undefined);
  next.turn = 0;
  expect(legal(next).some((m) => m.ability === a)).toBe(false);
  g.energy[0] = 0;
  expect(legal(g).some((m) => m.ability === a)).toBe(false);
});
test.each(Array.from({ length: 10 }, (_, i) => i + 1))(
  "Lv.%i 合法手",
  (level) => {
    const g = initial(decks.slice(0, 2));
    const { move } = think({
      g,
      level,
      style: level % 6,
      history: [entry(g)],
      ms: 55,
    });
    expect(legal(g).some((m) => same(move, m))).toBe(true);
  },
);
import { npcSpell } from "../lib/orders";
import {
  legacyChallenges,
  challenges,
  createMatch,
  advance,
  defaults,
} from "../lib/play";
test.each(challenges.map((q, i) => ({ ...q, i })))("$title", (q) => {
  const m = createMatch(defaults, [], q.i);
  const move = legal(m.base).find((m) => m.from === q.from && m.to === q.to)!;
  expect(move).toBeDefined();
  expect(advance(m, move).result?.winner).toBe(0);
});
import { puzzleReward, rewards } from "../lib/play";
test("課題報酬のサーバー検証", () => {
  for (const [i, q] of challenges.entries()) {
    const solution = legal(q.base).find(
      (m) => m.from === q.from && m.to === q.to,
    )!;
    expect(puzzleReward(i, solution)).toBe(rewards[i]);
    expect(puzzleReward(i, { ...solution, id: 100 })).toBeUndefined();
    expect(puzzleReward(i, { ...solution, ability: q.a })).toBeUndefined();
  }
});
test("交換による二歩・行き所のない駒は禁止", () => {
  const g = blank();
  g.b[40] = { k: 4, id: 40, a: 10, s: 0 };
  g.b[41] = { k: 0, id: 41, s: 0 };
  g.b[58] = { k: 0, id: 58, s: 0 };
  expect(legal(g).some((m) => m.ability === 10)).toBe(false);
  g.b[58] = null;
  expect(legal(g).some((m) => m.ability === 10)).toBe(true);
  g.b[4] = g.b[40];
  g.b[40] = null;
  g.b[5] = g.b[41];
  g.b[41] = null;
  expect(legal(g).some((m) => m.ability === 10)).toBe(false);
});
test("不動明王の保護期間", () => {
  const g = blank();
  g.b[49] = { id: 49, k: 4, s: 0, a: 9 };
  g.b[31] = { id: 31, k: 6, s: 1 };
  const n = apply(
    g,
    legal(g).find((m) => m.ability === 9 && m.to === 40)!,
  );
  expect(legal(n).some((m) => m.to === 40)).toBe(false);
  expect(legal({ ...n, shield: undefined }).some((m) => m.to === 40)).toBe(
    true,
  );
  expect(apply(n, legal(n)[0]).shield).toBeUndefined();
});
test("入玉宣言の点数", () => {
  const g = blank();
  g.b[4] = g.b[80];
  g.b[80] = null;
  for (let i = 9; i < 19; i++) g.b[i] = { id: i, s: 0, k: 4 };
  g.h[0] = [5, 5, 6].map((k, i) => ({ id: 60 + i, k, s: 0 }));
  expect(declare(g)?.winner).toBeNull();
  g.h[0].push({ id: 64, k: 6, s: 0 }, { id: 65, k: 0, s: 0 });
  expect(declare(g)?.winner).toBe(0);
});
test("NPCが神力を使って飛車を取る", () => {
  const g = legacyChallenges[0].base;
  const { move } = think({ g, history: [entry(g)], level: 4, style: 2 });
  expect(move.ability).toBe(0);
});
test("成駒からの能力発動・玉の直接捕獲を拒否", () => {
  const g = blank();
  g.b[10] = { id: 10, k: 0, s: 0, a: 0 };
  expect(legal(g).some((m) => m.to === 0)).toBe(false);
  g.b[2] = { id: 2, k: 6, s: 1 };
  g.b[10]!.p = true;
  expect(legal(g).some((m) => m.ability === 0)).toBe(false);
});
test.each(npcs)("棋士 $name のデッキと戦術", (npc) => {
  expect(npcs[npc.id]).toBe(npc);
  expect(deckError(npc.deck)).toBe("");
  const { base } = createMatch({
    ...defaults,
    npc: npc.id,
    level: npc.level,
    first: 1,
  });
  const special = base.b.flatMap((p) =>
    p?.s === 0 && p.a !== undefined ? [p.a] : [],
  );
  expect(special).toEqual([]);
  expect(base.spells?.[0]).toBe(npcSpell[npc.id]);
  base.energy[0] = 10;
  for (const id of [54, 72, 73, 74, 75, 64, 70]) {
    base.h[1].push({ ...base.b[id]!, s: 1, paid: true });
    base.b[id] = null;
  }
  const { move } = think({
    g: base,
    level: npc.level,
    history: [entry(base)],
    style: npc.style,
    ms: 50,
  });
  expect(move.order).toBe(npcSpell[npc.id]);
  expect(legal(base).some((m) => same(m, move))).toBe(true);
});
