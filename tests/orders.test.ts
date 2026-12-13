import { test, expect } from "vitest";
import { orders } from "../lib/orders";
import { legal, apply, check, initial, key } from "../lib/rules";
import { createMatch, defaults, advance, replay, rewind } from "../lib/play";
import { skills, starter } from "../lib/data";
import { validateLocal } from "../lib/local";
test("全7種に各5つの能力", () => {
  for (let i = 0; i < 7; i++)
    expect(skills.filter((x) => x.kind === i)).toHaveLength(5);
});
test.each(orders.map((o, id) => ({ ...o, id })))(
  "$name の消費・解除・再使用禁止",
  (o) => {
    const m = createMatch({ ...defaults, time: 3 });
    const g = m.base;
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
  ).toEqual([2, 4]);
  g.b[67] = { k: 6, id: 67, s: 1 };
  expect(check(g)).toBe(true);
  expect(legal(g).some((m) => m.order !== undefined)).toBe(false);
});
