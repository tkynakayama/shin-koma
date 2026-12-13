import { test, expect } from "vitest";
import { spells, impact, orders } from "../lib/orders";
import { legal, apply, check, initial, key } from "../lib/rules";
import { createMatch, defaults, advance, replay, rewind } from "../lib/play";
import { skills, starter } from "../lib/data";
import { validateLocal } from "../lib/local";
test("全7種に各5つの飾り", () => {
  for (let i = 0; i < 7; i++)
    expect(skills.filter((x) => x.kind === i)).toHaveLength(5);
});
test.each(orders.map((o, id) => ({ ...o, id })))(
  "$name の消費・解除・再使用禁止",
  (o) => {
    const m = createMatch({ ...defaults, time: 3 });
    m.version = "1.2";
    const g = (m.base = initial([starter, starter]));
    g.used = [false, false];
    g.timed = true;
    g.b[18] = null; // Open one file for a legal pawn drop.
    g.energy = [o.id === 3 ? 0 : 8, 10];
    for (const [id, k] of [
      [54, 0],
      [64, 5],
      [70, 6],
      [75, 4],
    ]) {
      g.b[id] = null;
      g.h[1].push({ id, k, s: 1, paid: true });
    }
    const action = legal(g).find((x) => x.order === o.id)!;
    expect(action).toBeDefined();
    const a = advance(m, action, m.stamp + 1000);
    const after = replay(a).g;
    expect(after.energy).toEqual([
      o.id === 2 || o.id === 5 ? 10 : o.id === 3 ? 5 : 8 - o.cost,
      o.id === 4 ? 6 : 10,
    ]);
    expect(a.clocks[0]).toBe(179000 + 1000 * (o.seconds ?? 0));
    expect(after.used).toEqual([true, false]);
    expect(validateLocal("active", JSON.parse(JSON.stringify(a)))).toBeTruthy();
    const replies = legal(after);
    const dropped = new Set(
      replies.filter((x) => x.from === -1).map((x) => x.id),
    );
    expect([...dropped]).toEqual(
      o.id === 9
        ? []
        : o.id === 8
          ? [54, 75]
          : o.id === 7
            ? [64, 70, 75]
            : [54, 64, 70, 75],
    );
    expect(replies.some((x) => x.ability !== undefined)).toBe(o.id !== 6);
    const next = apply(after, replies[0]);
    expect(next.seal).toBeUndefined();
    expect(legal(next).some((x) => x.order !== undefined)).toBe(false);
    expect(rewind(a, a.stamp).clocks[0]).toBe(179000);
    expect(key(next)).not.toBe(key({ ...next, used: [false, false] }));
  },
);
test("通常・旧ルール・王手では神術不可。時間無制限と神力不足を検査", () => {
  const g = createMatch(defaults).base;
  for (const s of [initial(), initial([starter, starter])])
    expect(legal(s).some((m) => m.order !== undefined)).toBe(false);
  expect(
    legal(g)
      .filter((m) => m.order !== undefined)
      .map((m) => m.order),
  ).toEqual([4]);
  g.b[67] = { k: 6, id: 67, s: 1 };
  expect(check(g)).toBe(true);
  expect(legal(g).some((m) => m.order !== undefined)).toBe(false);
});
test.each(spells.map((o, id) => ({ ...o, id })))(
  "神術 $name の選択・効果・復元",
  (o) => {
    const m = createMatch({ ...defaults, time: 3, spell: o.id });
    const g = m.base;
    g.energy = [10, 2];
    for (const id of [54, 72, 73, 74, 75, 64, 70]) {
      g.h[1].push({ ...g.b[id]!, s: 1, paid: true });
      g.b[id] = null;
    }
    const ms = legal(g);
    expect(ms.filter((x) => x.order !== undefined).map((x) => x.order)).toEqual(
      [o.id],
    );
    expect(ms.some((x) => x.ability !== undefined)).toBe(false);
    const action = ms.find((x) => x.order === o.id)!;
    const a = advance(m, action, m.stamp + 1000);
    const after = replay(a).g;
    expect(after.b).toEqual(g.b);
    expect(after.energy).toEqual([10 - o.cost, o.id === 4 ? 0 : 2]);
    expect(after.used).toEqual([true, false]);
    expect(impact(g, o.id)).toBeTruthy();
    expect(a.clocks[0]).toBe(179000 + 1000 * (o.seconds ?? 0));
    if ([2, 3, 5, 6].includes(o.id)) {
      const id = [54, 73, 75, 70][[2, 3, 5, 6].indexOf(o.id)];
      expect(after.h[0][0]).toMatchObject({ id, s: 0, paid: true });
      expect(after.h[1].some((p) => p.id === id)).toBe(false);
    }
    expect(validateLocal("active", JSON.parse(JSON.stringify(a)))).toBeTruthy();
    const next = apply(after, legal(after)[0]);
    expect(next.seal).toBeUndefined();
    expect(legal(next).some((x) => x.order !== undefined)).toBe(false);
    expect(rewind(a, a.stamp).clocks[0]).toBe(179000);
  },
);

test("後手の選択を固定し、選ばなかった神術や駒の能力を拒否", () => {
  const g = createMatch({ ...defaults, first: 1, npc: 3, spell: 2 }).base;
  expect(g.spells).toEqual([4, 2]);
  expect(() => apply(g, { from: -2, to: -2, id: -2, order: 9 })).toThrow();
  expect(() => apply(g, { from: 58, to: 40, id: 58, ability: 1 })).toThrow();
  expect(g.used).toEqual([false, false]);
  const plain = createMatch({ ...defaults, magic: false }).base;
  expect(plain.spells).toBeUndefined();
  expect(
    legal(plain).some((m) => m.order !== undefined || m.ability !== undefined),
  ).toBe(false);
});

test("飾りの有無で駒の合法手が変わらない", () => {
  const g = createMatch(defaults).base;
  expect(g.b.some((p) => p?.skin !== undefined)).toBe(true);
  expect(legal(g).filter((m) => m.order === undefined)).toEqual(
    legal(initial()),
  );
});
