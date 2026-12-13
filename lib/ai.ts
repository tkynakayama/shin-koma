import {
  type State,
  type Move,
  type Entry,
  apply,
  attacked,
  check,
  legal,
  key,
  other,
  row,
  col,
  entry,
  end,
  declare,
} from "./rules";
import { skills } from "./data";
export const depths = [1, 1, 2, 2, 3, 3, 4, 4, 5, 6];
export const limits = [90, 140, 230, 320, 470, 650, 850, 1100, 1500, 2100];
export const budgets = [
  250, 500, 1600, 3500, 6500, 11000, 20000, 36000, 60000, 100000,
];
const values = [100, 305, 345, 450, 550, 790, 950, 0];
export const value = (k: number, p?: boolean) =>
  p ? (k < 4 ? 540 : values[k] + 220) : values[k];
function score(g: State, style: number, level: number) {
  let v = 0;
  const kings = [
    g.b.findIndex((p) => p?.s === 0 && p.k === 7),
    g.b.findIndex((p) => p?.s === 1 && p.k === 7),
  ];
  for (let i = 0; i < 81; i++) {
    const p = g.b[i];
    if (!p) continue;
    const sign = p.s === g.turn ? 1 : -1,
      advance = p.s ? row(i) : 8 - row(i);
    let n = value(p.k, p.p);
    if (p.k !== 7) {
      const distance = (j: number) =>
        Math.max(Math.abs(col(j) - col(i)), Math.abs(row(j) - row(i)));
      const focus = [[0], [1, 2], [5, 6], [3], [3, 4], [4, 5, 6]][
        style
      ].includes(p.k);
      n +=
        advance * (focus ? 7 : 2) +
        (4 - Math.abs(col(i) - 4)) * (style === 1 ? 0 : 2);
      if (level >= 3) {
        // Penalize vulnerable major pieces and avoid walking into a free capture.
        if (p.k >= 5 && g.shield !== p.id && attacked(g, i, p.s)) {
          const defended = attacked(g, i, other(p.s));
          n -=
            value(p.k, p.p) *
            (defended ? 0.06 : 0.28) *
            (p.s === g.turn ? 0.5 : 1);
        }
        if (distance(kings[p.s]) === 1) n += style === 4 ? 43 : 17;
        n += (8 - distance(kings[other(p.s)])) * (style === 2 ? 5 : 2);
        if (p.k >= 5 || p.k === 1) {
          for (const d of p.k === 5
            ? [-10, -8, 8, 10]
            : p.k === 6
              ? [-9, 9, -1, 1]
              : [p.s ? 9 : -9]) {
            for (
              let j = i + d;
              j >= 0 && j < 81 && Math.abs(col(j) - col(j - d)) <= 1;
              j += d
            ) {
              if (g.b[j]) {
                if (g.b[j]!.s !== p.s) n += level * 2;
                break;
              }
              n += level / 2;
            }
          }
        }
      }
    }
    if (g.magic && p.a !== undefined && !p.spent && !p.p)
      n += g.energy[p.s] >= skills[p.a].power ? 22 : 8;
    if (g.shield === p.id) n += 40;
    v += sign * n;
  }
  for (const s of [0, 1] as const) {
    const sign = s === g.turn ? 1 : -1;
    for (const p of g.h[s]) v += sign * values[p.k] * 1.1;
    v += sign * g.energy[s] * (style === 3 ? 12 : 4);
  }
  return v - (check(g) ? level * 6 : 0);
}
export type RequestAI = {
  g: State;
  level: number;
  style: number;
  history: Entry[];
  ms?: number;
  nodes?: number;
};
export function think({ g, level, style, history, ms, nodes }: RequestAI) {
  const l = level - 1,
    deadline = performance.now() + (ms ?? limits[l]),
    cap = nodes ?? budgets[l];
  let count = 0,
    done = 0,
    stop = false;
  const seen = new Map<string, number>();
  for (const h of history) seen.set(h.key, (seen.get(h.key) || 0) + 1);
  // No leaf can reach fourfold repetition until the path has a triple.
  let triples = Array.from(seen.values()).filter((n) => n >= 3).length;
  const path = history.slice(),
    table = new Map<string, number>();
  function order(g: State, m: Move) {
    const q = g.b[m.to];
    if (m.order !== undefined) return -80;
    return (
      (q && m.ability !== 10
        ? value(q.k, q.p) * 10 - value(g.b[m.from]!.k)
        : 0) +
      (m.up ? 650 : 0) +
      (m.ability !== undefined ? (style === 3 ? 10 : 150) : 0)
    );
  }
  // At the horizon, follow exchanges on the last capture square.
  const exchangeDepth = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4][l];
  function evaluate(
    pos: State,
    target: number,
    remaining: number,
    alpha: number,
    beta: number,
    ply: number,
  ): number {
    const inCheck = check(pos);
    if (inCheck && !legal(pos).length) return -100000 + ply;
    let best = score(pos, style, level);
    if (inCheck || !remaining || target < 0 || best >= beta) return best;
    if (!pos.magic && !attacked(pos, target, other(pos.turn))) return best;
    const replies = legal(pos, true).filter((m) => m.to === target);
    for (const reply of replies) {
      if (count >= cap || performance.now() >= deadline) {
        stop = true;
        break;
      }
      count++;
      const v = -evaluate(
        apply(pos, reply),
        target,
        remaining - 1,
        -beta,
        -Math.max(alpha, best),
        ply + 1,
      );
      best = Math.max(best, v);
      if (best >= beta || stop) break;
    }
    return best;
  }
  function search(
    pos: State,
    d: number,
    a: number,
    b: number,
    ply: number,
    target: number,
  ): number {
    if (count >= cap || ((count & 15) === 0 && performance.now() >= deadline)) {
      stop = true;
      return 0;
    }
    count++;
    if (!d && !triples && path.length < 500) {
      return evaluate(pos, target, exchangeDepth, a, b, ply);
    }
    const k = key(pos),
      n = seen.get(k) || 0;
    if (n >= 3 || path.length >= 500) {
      const result = end(pos, [...path, entry(pos)]);
      if (result)
        return result.winner === null
          ? 0
          : result.winner === pos.turn
            ? 99990
            : -99990;
    }
    if (!d) {
      return evaluate(pos, target, exchangeDepth, a, b, ply);
    }
    const cacheKey = k + ";" + d;
    if (!n && !triples && table.has(cacheKey)) return table.get(cacheKey)!;
    const list = legal(pos);
    if (!list.length) return -100000 + ply;
    if (declare(pos)?.winner === pos.turn) return 99999 - ply;
    list.sort((x, y) => order(pos, y) - order(pos, x));
    path.push({ key: k, check: check(pos) });
    seen.set(k, n + 1);
    if (n === 2) triples++;
    let best = -Infinity;
    const start = a;
    for (const m of list) {
      const v = -search(
        apply(pos, m),
        d - 1,
        -b,
        -a,
        ply + 1,
        pos.b[m.to] && m.ability !== 10 ? m.to : -1,
      );
      if (stop) break;
      best = Math.max(best, v);
      a = Math.max(a, v);
      if (a >= b) break;
    }
    path.pop();
    if (n === 2) triples--;
    if (n) seen.set(k, n);
    else seen.delete(k);
    if (
      !stop &&
      !triples &&
      !n &&
      best > start &&
      best < b &&
      table.size < 8000
    )
      table.set(cacheKey, best);
    return best;
  }
  const options = legal(g);
  // Use the equipped spell at its first legal opportunity. Never skip a check evasion.
  const spell = g.spells && options.find((m) => m.order !== undefined);
  if (spell) {
    // Prefer a forced win to spending a turn on a spell.
    for (const move of options) {
      if (count >= cap || performance.now() >= deadline) break;
      if (move.order !== undefined) continue;
      const after = apply(g, move);
      count++;
      if (check(after) && !legal(after).length)
        return { move, count, depth: 1 };
    }
    return { move: spell, count, depth: 1 };
  }
  const list = options
    .filter((m) => m.order !== 0 && m.order !== 1)
    .sort((a, b) => order(g, b) - order(g, a));
  let move = list[0];
  for (let d = 1; d <= depths[l]; d++) {
    let best = -Infinity,
      candidate = move;
    for (const m of list) {
      const extra =
        m.ability !== undefined
          ? style === 3
            ? -35
            : style === 1
              ? 75
              : 45
          : 0;
      const noise = Math.random() * [315, 120, 65, 40, 24, 14, 8, 5, 3, 1][l];
      const child = apply(g, m);
      // Conserving energy must not preclude a tactical exchange or teleport.
      const rescue = m.ability === 10 || m.ability === 17;
      const bonus =
        (rescue &&
        (check(child) || score(g, style, level) < -score(child, style, level))
          ? 68
          : extra) + noise;
      const v =
        -search(
          child,
          d - 1,
          -Infinity,
          bonus - best,
          1,
          g.b[m.to] && m.ability !== 10 ? m.to : -1,
        ) + bonus;
      if (stop) break;
      if (v > best) {
        best = v;
        candidate = m;
      }
    }
    if (stop) {
      if (!done && best > -Infinity) move = candidate;
      break;
    }
    move = candidate;
    done = d;
    list.unshift(...list.splice(list.indexOf(move), 1));
    if (best > 90000) break;
  }
  // Beginners sometimes overlook tactics. No handicap on forced replies or spotted mates.
  if (
    level <= 2 &&
    done === 1 &&
    list.length > 1 &&
    !check(g) &&
    Math.random() < (level === 1 ? 0.42 : 0.09)
  ) {
    const child = apply(g, move);
    if (!check(child) || legal(child).length)
      move = list[Math.floor(Math.random() * list.length)];
  }
  return { move, count, depth: done };
}
