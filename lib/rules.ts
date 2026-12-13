import { catalog, matchVersion, cast, locked, unavailable } from "./orders";
import { skills, types, deckError, version } from "./data";
export type Side = 0 | 1;
export type Piece = {
  id: number;
  k: number;
  s: Side;
  p?: boolean;
  a?: number;
  skin?: number;
  spent?: boolean;
  paid?: boolean;
};
export type State = {
  b: (Piece | null)[];
  h: Piece[][];
  turn: Side;
  energy: number[];
  magic: boolean;
  shield?: number;
  spells?: number[];
  used?: boolean[];
  timed?: boolean;
  seal?: number;
  // Legacy saved states have no rule field; keep their original move set.
  rule?: string;
};
export type Move = {
  from: number;
  to: number;
  id: number;
  up?: boolean;
  ability?: number;
  order?: number;
};
export type Result = { winner: Side | null; reason: string };
export type Entry = { key: string; check: boolean };
export const other = (s: Side) => (1 - s) as Side;
export const row = (i: number) => Math.floor(i / 9);
export const col = (i: number) => i % 9;
export const coord = (i: number) => 9 - col(i) + "一二三四五六七八九"[row(i)];
export const label = (p: Piece) =>
  p.p ? "と杏圭全金馬龍玉"[p.k] : p.k === 7 && !p.s ? "王" : types[p.k];
export function initial(
  decks?: number[][],
  powers = [2, 2],
  handicap = 0,
  cpu: Side = 1,
): State {
  const g: State = {
    b: Array(81).fill(null),
    h: [[], []],
    turn: 0,
    magic: !!decks,
    rule: version,
    energy: decks ? powers : [0, 0],
  };
  for (const s of [0, 1] as Side[]) {
    const ids = decks?.[s] || [];
    if (deckError(ids)) throw Error(deckError(ids));
    const slots = [
      [58, 56, 60, 54, 62, 55, 61, 57, 59],
      [72, 80],
      [73, 79],
      [74, 78],
      [75, 77],
      [64],
      [70],
      [76],
    ];
    slots.forEach((group, k) =>
      group.forEach((slot, j) => {
        const id = s ? 80 - slot : slot,
          a = ids.filter((i) => skills[i].kind === k)[j];
        if (s === cpu && [[], [64], [70], [70, 64]][handicap].includes(slot))
          return;
        g.b[id] = { id, s, k, a };
      }),
    );
  }
  return g;
}
const straight = [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ],
  diag = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  all = [...straight, ...diag],
  gold = [...straight, ...diag.slice(0, 2)];
const dirs = [
  [[0, -1]],
  [[0, -1]],
  [
    [-1, -2],
    [1, -2],
  ],
  [[0, -1], ...diag],
  gold,
  diag,
  straight,
  all,
];
const normal = (p: Piece) => (p.p && p.k < 4 ? 4 : p.k);
const zone = (i: number, s: Side) => (s ? i >= 54 : i < 27);
const dead = (i: number, p: Piece) =>
  !p.p && p.k < 3 && (p.s ? 8 - row(i) : row(i)) < (p.k === 2 ? 2 : 1);
function step(i: number, x: number, y: number, s: Side) {
  const f = col(i) + x,
    r = row(i) + (s ? -y : y);
  return f < 0 || f > 8 || r < 0 || r > 8 ? -1 : r * 9 + f;
}
// Only ordinary attacks threaten kings. Skills cannot target either king.
export function attacked(g: State, i: number, s: Side) {
  for (let d = 0; d < 8; d++) {
    const [x, y] = all[d];
    for (let n = 1; n < 9; n++) {
      const t = step(i, x * n, y * n, s);
      if (t < 0) break;
      const p = g.b[t];
      if (!p) continue;
      if (p.s !== s) {
        const k = normal(p);
        if ((d < 4 ? k === 6 : k === 5) || (d === 0 && k === 1)) return true;
        if (
          n === 1 &&
          (k === 7 ||
            (p.p && k >= 5) ||
            (k === 0 && d === 0) ||
            (k === 3 && (d >= 4 || d === 0)) ||
            (k === 4 && d < 6))
        )
          return true;
      }
      break;
    }
  }
  for (const x of [-1, 1]) {
    const p = g.b[step(i, x, -2, s)];
    if (p && p.s !== s && normal(p) === 2) return true;
  }
  return false;
}
export function check(g: State, s = g.turn) {
  return attacked(
    g,
    g.b.findIndex((p) => p?.s === s && p.k === 7),
    s,
  );
}
export function apply(g: State, m: Move): State {
  if (
    g.rule === matchVersion &&
    (m.ability !== undefined ||
      (m.order !== undefined && (!g.spells || check(g))))
  )
    throw Error("使用できない能力です");
  if (m.order !== undefined) return cast(g, m.order);
  const s = g.turn,
    t = other(s),
    b = g.b.slice(),
    h = g.h.slice(),
    energy = g.energy.slice();
  const a = m.ability,
    q = b[m.to];
  let p: Piece;
  if (m.from < 0) {
    p = h[s].find((v) => v.id === m.id)!;
    h[s] = h[s].filter((v) => v !== p);
  } else {
    p = b[m.from]!;
    b[m.from] = a === 10 ? q : null;
  }
  if (q && a !== 10) {
    if (g.magic && !q.paid)
      energy[t] = Math.min(10, energy[t] + [1, 2, 2, 3, 3, 4, 5][q.k]);
    h[s] = [...h[s], { id: q.id, s, k: q.k, paid: true }];
  }
  if (a !== undefined) energy[s] -= skills[a].power;
  b[m.to] =
    a !== undefined || m.up
      ? { ...p, p: p.p || m.up, spent: p.spent || a !== undefined }
      : p;
  return {
    turn: t,
    b,
    h,
    energy,
    magic: g.magic,
    used: g.used,
    spells: g.spells,
    timed: g.timed,
    rule: g.rule,
    shield: a === 9 ? p.id : undefined,
  };
}
function duplicates(b: State["b"], s: Side, file: number) {
  let n = 0;
  for (let j = file; j < 81; j += 9) {
    const p = b[j];
    if (p?.s === s && !p.p && p.k === 0) n++;
  }
  return n;
}
export function legal(g: State, onlyBoard = false): Move[] {
  const out: Move[] = [],
    s = g.turn,
    b = g.b,
    king = b.findIndex((p) => p?.s === s && p.k === 7);
  function add(p: Piece, from: number, to: number, a?: number) {
    if (to < 0) return;
    if ((a === 0 || a === 18) && g.rule && duplicates(b, s, col(to))) return;
    const q = b[to];
    if (q && (q.k === 7 || q.id === g.shield || (q.s === s) !== (a === 10)))
      return;
    if (a === 10 && (!q || dead(from, q))) return;
    const forced = dead(to, p);
    if (forced && a !== undefined) return;
    // Temporary board probe keeps move generation allocation-light.
    if (from >= 0) b[from] = a === 10 ? q : null;
    b[to] = p;
    const bad =
      attacked(g, p.k === 7 ? to : king, s) ||
      (a === 10 && q!.k === 0 && !q!.p && duplicates(b, s, col(from)) > 1);
    b[to] = q;
    if (from >= 0) b[from] = p;
    if (bad) return;
    const m: Move = { from, to, id: p.id, ability: a };
    if (!forced) out.push(m);
    if (
      from >= 0 &&
      a === undefined &&
      !p.p &&
      p.k !== 4 &&
      p.k < 7 &&
      (zone(from, s) || zone(to, s))
    )
      out.push({ ...m, up: true });
  }
  for (let i = 0; i < 81; i++) {
    const p = b[i];
    if (!p || p.s !== s) continue;
    const k = normal(p);
    function rays(
      ds: number[][],
      dist = 1,
      kind: "normal" | "jump" | "empty" | "capture" | "any" = "normal",
    ) {
      for (const [x, y] of ds) {
        let crossed = false;
        for (let n = 1; n <= dist; n++) {
          const j = step(i, x * n, y * n, s);
          if (j < 0) break;
          const q = b[j];
          if (kind === "jump" && !crossed) {
            if (!q) continue;
            if (q.s !== s) break;
            crossed = true;
            continue;
          }
          if (
            !(p!.a === 28 && kind === "empty" && n === 1) &&
            (kind !== "empty" || !q) &&
            (kind !== "capture" || q)
          )
            add(p!, i, j, kind === "normal" ? undefined : p!.a);
          if (q) break;
        }
      }
    }
    rays(dirs[k], [1, 5, 6].includes(k) ? 8 : 1);
    if (p.p && (k === 5 || k === 6)) rays(k === 5 ? straight : diag);
    if (
      g.rule === matchVersion ||
      !g.magic ||
      g.seal === 6 ||
      p.p ||
      p.spent ||
      p.a === undefined ||
      g.energy[s] < skills[p.a].power
    )
      continue;
    switch (p.a) {
      case 0:
        rays(diag.slice(0, 2), 1, "capture");
        break;
      case 1:
        if (!b[step(i, 0, -1, s)]) rays([[0, -2]], 1, "empty");
        break;
      case 2:
      case 7:
        rays([[0, 1]], 1, "empty");
        break;
      case 3:
        rays([[0, -1]], 8, "jump");
        break;
      case 4:
        rays([[0, 1]], 2, "empty");
        break;
      case 5:
        rays(
          [
            [1, 2],
            [-1, 2],
          ],
          1,
          "any",
        );
        break;
      case 6:
        rays(
          diag.map(([x, y]) => [x * 2, y]),
          1,
          "any",
        );
        break;
      case 8:
        rays(
          [
            [1, 0],
            [-1, 0],
          ],
          1,
          "capture",
        );
        break;
      case 9:
        rays(gold, 1, "empty");
        break;
      case 10:
        rays(all, 1, "any");
        break;
      case 11:
        rays(diag.slice(2), 1, "empty");
        break;
      case 12:
        rays(straight, 1, "any");
        break;
      case 13:
        rays(diag, 8, "jump");
        break;
      case 14:
        rays(straight, 2, "empty");
        break;
      case 15:
        rays(straight, 3, "jump");
        break;
      case 16:
        rays(diag, 1, "any");
        break;
      case 18:
      case 20:
      case 26:
        rays(
          [
            [1, 0],
            [-1, 0],
          ],
          1,
          "empty",
        );
        break;
      case 19:
      case 29:
      case 30: {
        const distance = p.a === 19 ? 3 : 2;
        const directions =
          p.a === 19
            ? [[0, -1]]
            : p.a === 29
              ? [[0, 1]]
              : [
                  [1, 0],
                  [-1, 0],
                ];
        for (const [x, y] of directions) {
          const j = step(i, x * distance, y * distance, s);
          if (
            j >= 0 &&
            !b[j] &&
            !b[step(i, x, y, s)] &&
            (distance === 2 || !b[step(i, x * 2, y * 2, s)])
          )
            add(p, i, j, p.a);
        }
        break;
      }
      case 21:
        rays(diag.slice(0, 2), 2, "any");
        break;
      case 22:
        rays([[0, 1]], 8, "any");
        break;
      case 23:
        rays(
          [
            [2, 0],
            [-2, 0],
          ],
          1,
          "empty",
        );
        break;
      case 24:
        rays(
          [
            [1, -3],
            [-1, -3],
          ],
          1,
          "any",
        );
        break;
      case 25:
      case 27:
      case 31:
      case 34: {
        const scale = p.a === 34 ? 3 : 2;
        const directions =
          p.a === 31 ? straight : p.a === 27 ? diag.slice(0, 2) : diag;
        rays(
          directions.map(([x, y]) => [scale * x, scale * y]),
          1,
          p.a === 27 ? "any" : "empty",
        );
        break;
      }
      case 28:
        rays(diag, 3, "empty");
        break;
      case 32:
        rays(straight, 3, "any");
        break;
      case 33:
        rays(diag, 2, "any");
        break;
      case 17:
        rays(
          diag.map(([x, y]) => [x * 2, y * 2]),
          1,
          "empty",
        );
        break;
    }
  }
  if (!onlyBoard) {
    const seen = new Set<number>();
    for (const p of g.h[s]) {
      if (locked(g.seal, p.k) || seen.has(p.k)) continue;
      seen.add(p.k);
      for (let j = 0; j < 81; j++) {
        if (b[j] || dead(j, p) || (!p.k && duplicates(b, s, col(j)))) continue;
        const count = out.length;
        add(p, -1, j);
        // Adjacent pawn checks cannot be blocked by a drop. Board replies include skills.
        if (
          !p.k &&
          out.length > count &&
          b[step(j, 0, -1, s)]?.k === 7 &&
          !legal(apply(g, out[count]), true).length
        )
          out.pop();
      }
    }
  }
  if (
    !onlyBoard &&
    out.length &&
    g.magic &&
    g.used &&
    !g.used[s] &&
    !check(g)
  ) {
    catalog(g).forEach((_, order) => {
      if (!unavailable(g, order)) out.push({ order, id: -2, from: -2, to: -2 });
    });
  }
  return out;
}
export function key(g: State) {
  return (
    (g.rule ?? "1.0") +
    "|" +
    g.turn +
    ":" +
    g.b
      .map((p) =>
        !p
          ? ""
          : "" +
            p.s +
            p.k +
            (p.p ? "+" : "") +
            (g.magic
              ? "/" +
                (p.a ?? "") +
                (p.spent ? "u" : "") +
                (p.paid ? "p" : "") +
                (p.id === g.shield ? "s" : "")
              : ""),
      )
      .join(",") +
    "|" +
    g.h
      .map((h) =>
        h
          .map((p) => p.k)
          .sort()
          .join(""),
      )
      .join("|") +
    "|" +
    g.energy.join(",") +
    "|" +
    (g.used?.join(",") ?? "") +
    "|" +
    (g.seal ?? "") +
    "|" +
    Number(!!g.timed) +
    (g.spells ? "|" + g.spells.join(",") : "")
  );
}
export const entry = (g: State) => ({ key: key(g), check: check(g) });
export function end(
  g: State,
  h: Entry[],
  moves = legal(g),
): Result | undefined {
  if (!moves.length)
    return { winner: other(g.turn), reason: check(g) ? "詰み" : "合法手なし" };
  const last = h.length - 1,
    rep = h.flatMap((e, i) => (e.key === h[last].key ? [i] : []));
  if (rep.length >= 4) {
    for (let j = 0; j < 2; j++) {
      let always = true;
      for (let i = last - j; i > rep[rep.length - 4]; i -= 2)
        if (!h[i].check) always = false;
      if (always)
        return {
          winner: j ? other(g.turn) : g.turn,
          reason: "連続王手の千日手",
        };
    }
    return { winner: null, reason: "千日手" };
  }
  if (last >= 500 && !check(g)) return { winner: null, reason: "持将棋" };
}
export function declare(g: State): Result | undefined {
  const s = g.turn,
    camp = g.b.filter((p, i): p is Piece => p?.s === s && zone(i, s));
  if (check(g) || !camp.some((p) => p.k === 7) || camp.length < 11) return;
  const score = [...camp, ...g.h[s]].reduce(
    (v, p) => v + (p.k === 7 ? 0 : p.k >= 5 ? 5 : 1),
    0,
  );
  if (score >= 24)
    return { winner: score >= 31 ? s : null, reason: "入玉宣言" };
}
export function notation(g: State, m: Move) {
  if (m.order !== undefined)
    return (g.turn ? "△" : "▲") + "神術・" + catalog(g)[m.order].name;
  const p = m.from < 0 ? g.h[g.turn].find((p) => p.id === m.id)! : g.b[m.from]!;
  return (
    (g.turn ? "△" : "▲") +
    coord(m.to) +
    label(p) +
    (m.up ? "成" : "") +
    (m.from < 0 ? "打" : " (" + coord(m.from) + ")") +
    (m.ability !== undefined ? " ✦" + skills[m.ability].name : "")
  );
}
export const same = (a: Move, b: Move) =>
  a.order === b.order &&
  a.id === b.id &&
  a.from === b.from &&
  a.to === b.to &&
  !!a.up === !!b.up &&
  a.ability === b.ability;
