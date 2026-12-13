import { orders, matchVersion, npcSpell, selectedSpell } from "./orders";
import {
  initial,
  same,
  legal,
  apply,
  end,
  entry,
  coord,
  check,
  type Move,
  type Result,
  type State,
  type Side,
} from "./rules";
import { starter, rin, skills, types } from "./data";
export const defaults = {
  spell: 4,
  npc: rin.id,
  level: 2,
  magic: true,
  first: 0,
  time: 0,
  deck: 0,
  style: -1,
  enemy: -1,
  hints: true,
  undo: true,
  handicap: 0,
  bonus: 0,
  fx: true,
};
export type Config = typeof defaults;
export type Match = {
  id: string;
  version: string;
  config: Config;
  player: Side;
  base: State;
  moves: Move[];
  clocks: number[];
  stamp: number;
  result?: Result;
  puzzle?: number;
  story?: number;
  online?: boolean;
  ranked?: boolean;
  clockHistory?: number[][];
};
export const legacyChallenges = (
  [
    [0, 40, 30, 30, "歩で飛車を奪え", "斜め前の飛車を取ろう。"],
    [7, 49, 58, 54, "銀狼の守り", "横からの飛車の王手を銀で遮ろう。"],
    [1, 49, 31, -1, "二段の進軍", "歩を一気に前へ2マス進めよう。"],
    [8, 41, 40, 40, "忍びの一撃", "銀の隣にいる飛車を取ろう。"],
    [5, 40, 59, 59, "背後の奇襲", "後ろの飛車を桂で取ろう。"],
    [6, 40, 29, 29, "雷獣の跳躍", "左に2、前に1。飛車を取ろう。"],
    [3, 58, 22, 22, "風を越えて", "味方を越えて飛車を取ろう。"],
    [13, 60, 30, 30, "幻の斜線", "味方の歩を越えて飛車を取ろう。"],
    [15, 40, 43, 43, "時空の裂け目", "横へ3マス、飛車を取ろう。"],
    [12, 20, 11, -1, "雷鳴の一手詰", "縦に1マス動かし、角の利きで詰ませよう。"],
    [2, 49, 58, 54, "小さな盾", "歩を引き、横からの王手を防ごう。"],
    [4, 40, 58, 54, "向かい風", "香を引いて、飛車の王手を遮ろう。"],
    [
      9,
      49,
      40,
      36,
      "一手の結界",
      "金を真っすぐ前へ。捕獲不可にして王手を防ごう。",
    ],
    [10, 40, 41, 5, "飛車を救え", "狙われた隣の飛車を、金との交換で逃がそう。"],
    [11, 49, 57, 54, "鋼の受け", "金を左斜め後ろに引き、王手を遮ろう。"],
    [
      14,
      40,
      42,
      -1,
      "鳳凰の翼",
      "角を右へ2マス動かし、斜めから王手をかけよう。",
    ],
    [
      16,
      40,
      30,
      30,
      "炎の切り返し",
      "飛車で相手の飛車を取り、同時に王手をかけよう。",
    ],
    [
      17,
      40,
      20,
      -1,
      "星を渡る飛車",
      "左斜め前の歩を飛び越え、縦の利きで王手をかけよう。",
    ],
    [
      18,
      40,
      41,
      -1,
      "横陣の歩兵の試練",
      "左右1マスの空きへ。二歩不可。目標は4五。",
    ],
    [
      19,
      40,
      13,
      -1,
      "神速の歩兵の試練",
      "前方3マスが空なら3マス前へ。目標は5二。",
    ],
    [20, 40, 39, -1, "横風の香車の試練", "左右1マスの空きへ。目標は6五。"],
    [
      21,
      40,
      24,
      -1,
      "烈風の香車の試練",
      "斜め前2マス以内へ直進。捕獲可。目標は3三。",
    ],
    [
      22,
      40,
      67,
      -1,
      "天地逆転の香車の試練",
      "真後ろに直進。捕獲可。目標は5八。",
    ],
    [23, 40, 42, -1, "白銀の天馬の試練", "左右2マスの空きへ跳躍。目標は3五。"],
    [
      24,
      49,
      21,
      -1,
      "流星の桂馬の試練",
      "前に3、左右に1跳ぶ。捕獲可。目標は6三。",
    ],
    [25, 40, 60, -1, "月光の桂馬の試練", "斜め2マスの空きへ跳躍。目標は3七。"],
    [26, 40, 41, -1, "疾風の銀将の試練", "左右1マスの空きへ。目標は4五。"],
    [
      27,
      40,
      20,
      -1,
      "白狼の銀将の試練",
      "斜め前2マスへ跳躍。捕獲可。目標は7三。",
    ],
    [
      28,
      40,
      70,
      -1,
      "妖狐の銀将の試練",
      "斜めに2〜3マス直進。空き限定。目標は2八。",
    ],
    [
      29,
      40,
      58,
      -1,
      "黄金の門番の試練",
      "後方2マスが空なら2マス後ろへ。目標は5七。",
    ],
    [
      30,
      40,
      38,
      -1,
      "城壁の金将の試練",
      "左右2マスへ直進。空き限定。目標は7五。",
    ],
    [31, 40, 22, -1, "月輪の角の試練", "縦横2マスの空きへ跳躍。目標は5三。"],
    [
      32,
      40,
      43,
      -1,
      "星降りの角神の試練",
      "縦横3マス以内へ直進。捕獲可。目標は2五。",
    ],
    [
      33,
      40,
      56,
      -1,
      "紅蓮の飛車の試練",
      "斜め2マス以内へ直進。捕獲可。目標は7七。",
    ],
    [34, 40, 10, -1, "竜巻の飛車の試練", "斜め3マスの空きへ跳躍。目標は8二。"],
  ] as [number, number, number, number, string, string][]
).map(([a, from, to, enemy, title, goal], index) => {
  const base = initial([[], []], [skills[a].power, 2]);
  const b = base.b;
  b.fill(null);
  const put = (i: number, k: number, s: Side = 0, a?: number) =>
    (b[i] = { id: i, k, s, a });
  put([1, 10, 11, 14].includes(index) ? 62 : index === 12 ? 44 : 76, 7);
  const enemyKing: Record<number, number> = {
    8: 3,
    9: 1,
    11: 3,
    15: 22,
    16: 3,
    17: 2,
  };
  put(enemyKing[index] ?? (index >= 18 ? 3 : 4), 7, 1);
  if (index === 13) put(41, 6);
  if (index === 17) put(30, 0);
  put(from, skills[a].kind, 0, a);
  if (enemy >= 0) put(enemy, 6, 1);
  if (index === 6) put(49, 0);
  if (index === 7) put(50, 0);
  if (index === 8) put(41, 0);
  if (index === 9) {
    put(19, 4);
    put(0, 1, 1);
    put(2, 2, 1);
    put(21, 3);
  }
  return {
    a,
    base,
    title,
    goal,
    from,
    to,
    hint: coord(from) + "の" + skills[a].name + " → " + coord(to),
  };
});
// Keep the original reward indices. Each new exercise uses a standard capture.
const routes = [
  [
    [40, 31],
    [48, 39],
    [41, 32],
    [57, 48],
    [43, 34],
  ],
  [
    [58, 31],
    [51, 33],
    [64, 28],
    [43, 34],
    [74, 29],
  ],
  [
    [58, 39],
    [51, 32],
    [46, 29],
    [59, 42],
    [53, 34],
  ],
  [
    [40, 30],
    [48, 40],
    [40, 31],
    [58, 66],
    [43, 53],
  ],
  [
    [40, 41],
    [57, 48],
    [50, 40],
    [33, 42],
    [43, 42],
  ],
  [
    [40, 30],
    [58, 34],
    [56, 36],
    [31, 61],
    [49, 73],
  ],
  [
    [40, 43],
    [58, 31],
    [56, 62],
    [33, 69],
    [43, 37],
  ],
];
export const challenges = legacyChallenges.map(({ a }, index) => {
  const k = skills[a].kind,
    j = legacyChallenges
      .slice(0, index)
      .filter((q) => skills[q.a].kind === k).length;
  const [from, to] = routes[k][j];
  const base = initial();
  base.rule = matchVersion;
  const enemy = [6, 5, 4, 3, 2][j];
  base.b.fill(null);
  base.b[from] = { id: from, k, s: 0 };
  base.b[to] = { id: to, k: enemy, s: 1 };
  base.b[80] = { id: 80, k: 7, s: 0 };
  for (const square of [0, 8, 4, 2, 6]) {
    base.b[square] = { id: square, k: 7, s: 1 };
    if (!check(base, 1)) break;
    base.b[square] = null;
  }
  const title =
    types[k] +
    "で" +
    ["歩", "香車", "桂馬", "銀", "金", "角", "飛車"][enemy] +
    "を取ろう";
  return {
    a,
    from,
    to,
    base,
    title,
    goal: title + "！",
    hint: coord(from) + "の" + types[k] + " → " + coord(to),
  };
});
export function createMatch(
  c: Config,
  _deck = starter,
  puzzle?: number,
  story?: number,
): Match {
  const player = (
    puzzle !== undefined
      ? 0
      : c.first === 2
        ? Math.floor(Math.random() * 2)
        : c.first
  ) as Side;
  const power = [2 + Math.max(c.bonus, 0), 2 + Math.max(-c.bonus, 0)];
  const base =
    puzzle !== undefined
      ? challenges[puzzle].base
      : initial(
          c.magic ? (player ? [[], _deck] : [_deck, []]) : undefined,
          player ? power.reverse() : power,
          c.handicap,
          player ? 0 : 1,
        );
  base.rule = matchVersion;
  if (base.magic && puzzle === undefined) {
    for (const p of base.b)
      if (p?.a !== undefined) {
        p.skin = p.a;
        delete p.a;
      }
    const ids = [selectedSpell(c.spell, !!c.time), npcSpell[c.npc]];
    base.spells = player ? ids.reverse() : ids;
    base.used = [false, false];
    base.timed = !!c.time;
  }
  return {
    id: crypto.randomUUID(),
    version: matchVersion,
    player,
    base,
    moves: [],
    clockHistory: c.time ? [] : undefined,
    config: c,
    clocks: [c.time * 60000, c.time * 60000],
    stamp: Date.now(),
    puzzle,
    story,
  };
}
export function replay(m: Match) {
  const states = [m.base],
    history = [entry(m.base)];
  let g = m.base;
  for (const move of m.moves) {
    g = apply(g, move);
    states.push(g);
    history.push(entry(g));
  }
  return { states, history, g };
}
export function remaining(m: Match, now = Date.now()) {
  const clocks = m.clocks.slice();
  if (!m.result && m.config.time) {
    const s = m.moves.length % 2;
    clocks[s] = Math.max(0, clocks[s] - Math.max(0, now - m.stamp));
  }
  return clocks;
}
export function timeout(m: Match, now = Date.now()): Match | undefined {
  if (m.result || !m.config.time) return;
  const clocks = remaining(m, now);
  const turn = m.moves.length % 2;
  if (clocks[turn] > 0) return;
  return {
    ...m,
    stamp: now,
    clocks,
    result: { winner: turn === 0 ? 1 : 0, reason: "時間切れ" },
  };
}
export function finishLocal(m: Match, result: Result, now = Date.now()): Match {
  if (m.online || m.result) return m;
  return (
    timeout(m, now) ?? { ...m, clocks: remaining(m, now), stamp: now, result }
  );
}
export function rewind(m: Match, now = Date.now()): Match {
  if (
    m.online ||
    m.result ||
    !m.config.undo ||
    m.puzzle !== undefined ||
    m.story !== undefined
  )
    return m;
  const expired = timeout(m, now);
  if (expired) return expired;
  const n = m.moves.length;
  const target = n - (n % 2 === m.player ? 2 : 1);
  if (target < m.player) return m;
  const clocks = remaining(m, now);
  for (let i = target; i < n; i++) {
    const order = m.moves[i].order;
    if (order === undefined) continue;
    clocks[i % 2] -= (orders[order].seconds ?? 0) * 1000;
    if (clocks[i % 2] <= 0) return m;
  }
  return {
    ...m,
    moves: m.moves.slice(0, target),
    clockHistory: m.clockHistory?.slice(0, target),
    clocks,
    stamp: now,
  };
}
export function advance(
  m: Match,
  move: Move,
  now = Date.now(),
  position = replay(m),
): Match {
  if (m.result) return m;
  const expired = timeout(m, now);
  if (expired) return expired;
  const { g, history } = position,
    next = apply(g, move);
  let result = end(next, [...history, entry(next)]);
  if (m.puzzle !== undefined) {
    const q = (m.version === matchVersion ? challenges : legacyChallenges)[
      m.puzzle
    ];
    const success =
      m.version === matchVersion
        ? move.from === q.from && move.to === q.to && move.ability === undefined
        : move.ability === q.a &&
          move.to === q.to &&
          (m.puzzle !== 9 || result?.reason === "詰み");
    result = {
      winner: success ? 0 : 1,
      reason: success ? "課題達成" : "もう一度挑戦しよう",
    };
  }
  const clocks = remaining(m, now);
  if (move.order !== undefined)
    clocks[g.turn] += (orders[move.order].seconds ?? 0) * 1000;
  return {
    ...m,
    clocks,
    clockHistory: m.clockHistory ? [...m.clockHistory, clocks] : undefined,
    stamp: now,
    moves: [...m.moves, move],
    result,
  };
}
// Each puzzle is a one-ply, fixed position. Only the server can redeem its solution.
// Additional exercises without a reward are intentionally repeatable practice.
export const rewards: (number | undefined)[] = [
  2,
  4,
  1,
  8,
  6,
  9,
  11,
  13,
  17,
  12,
  undefined,
  undefined,
  undefined,
  10,
  undefined,
  14,
  undefined,
  15,
  ...skills.slice(18).map((x) => x.id),
];
export function puzzleReward(index: number, submitted: Move) {
  const puzzle = challenges[index];
  if (!puzzle) return;
  const real = legal(puzzle.base).find((m) => same(m, submitted));
  if (
    real &&
    advance(createMatch(defaults, [], index), real).result?.winner === 0
  )
    return rewards[index];
}
