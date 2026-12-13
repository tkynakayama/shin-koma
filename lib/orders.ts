import type { State } from "./rules";
export const orders = [
  {
    name: "時の砂",
    rank: "R",
    cost: 1,
    desc: "持ち時間を60秒延長",
    seconds: 60,
  },
  {
    name: "時空の祝福",
    rank: "SSR",
    cost: 5,
    desc: "持ち時間を3分延長",
    seconds: 180,
  },
  { name: "神泉", rank: "R", cost: 0, desc: "神力を3回復（上限10）" },
  { name: "背水の祈り", rank: "SR", cost: 0, desc: "自分の神力が0なら5回復" },
  { name: "月蝕", rank: "SR", cost: 2, desc: "相手の神力を最大4減らす" },
  {
    name: "鏡の祭壇",
    rank: "SSR",
    cost: 0,
    desc: "相手の方が神力が多い時、同じ値まで回復",
  },
  {
    name: "静寂の結界",
    rank: "SR",
    cost: 3,
    desc: "次の相手手番、駒の特殊能力を封印",
  },
  { name: "封歩の印", rank: "R", cost: 1, desc: "次の相手手番、歩打ちを禁止" },
  {
    name: "龍虎封じ",
    rank: "SSR",
    cost: 4,
    desc: "次の相手手番、飛・角打ちを禁止",
  },
  {
    name: "天牢封印",
    rank: "UR",
    cost: 8,
    desc: "次の相手手番、全持ち駒の打ち込みを禁止",
  },
];
export function locked(seal: number | undefined, kind: number) {
  return seal === 9 || (seal === 8 && kind >= 5) || (seal === 7 && kind === 0);
}
export function unavailable(g: State, id: number) {
  const side = g.turn,
    enemy = side === 0 ? 1 : 0,
    own = g.energy[side],
    other = g.energy[enemy];
  if (g.used?.[side]) return "使用済み";
  if (id < 2 && !g.timed) return "持ち時間あり限定";
  if (orders[id].cost > own) return "神力不足";
  if (id === 2 && own === 10) return "神力満タン";
  if (id === 3 && own !== 0) return "神力0限定";
  if (id === 4 && !other) return "相手の神力0";
  if (id === 5 && own >= other) return "相手の神力が上の時のみ";
  if (
    id === 6 &&
    !g.b.some((p) => p?.s === enemy && p.a !== undefined && !p.spent && !p.p)
  )
    return "対象なし";
  if (id >= 7 && !g.h[enemy].some((p) => locked(id, p.k)))
    return "対象の持ち駒なし";
  return "";
}
export function cast(g: State, id: number): State {
  const s = g.turn,
    t = s === 0 ? 1 : 0,
    energy = g.energy.slice(),
    used = g.used!.slice();
  used[s] = true;
  energy[s] -= orders[id].cost;
  if (id === 2) energy[s] = Math.min(10, energy[s] + 3);
  if (id === 3) energy[s] = 5;
  if (id === 4) energy[t] = Math.max(0, energy[t] - 4);
  if (id === 5) energy[s] = energy[t];
  return {
    ...g,
    energy,
    turn: t,
    used,
    shield: undefined,
    seal: id >= 6 ? id : undefined,
  };
}
