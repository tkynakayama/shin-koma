import { think, value } from "../lib/ai";
import { createMatch, defaults } from "../lib/play";
import { npcSpell, matchVersion, spells } from "../lib/orders";
import { npcs } from "../lib/data";
import {
  apply,
  legal,
  entry,
  end,
  same,
  declare,
  type Result,
} from "../lib/rules";
import { appendFileSync, existsSync } from "node:fs";
const target = process.argv[4] || "sim.ndjson";
if (existsSync(target))
  throw Error("保存先を変更してください。既存の検証記録は上書きしません。");
let seed = Number(process.argv[5] || 1234);
Math.random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < Number(process.argv[2] || 1000); i++) {
  const low = 1 + ((i >> 2) % 9),
    level = i % 4 < 2 ? [low, low + 1] : [low + 1, low],
    magic = !!(i % 2),
    styles = [(i >> 2) % 6, Math.floor(i / 24) % 6];
  if (process.argv[9] === "intro" && low !== 1) continue;
  const roster = process.argv[7] === "cast";
  const pair = (i >> 2) + Number(process.argv[8] || 0) * 9;
  const players = roster
    ? [pair % 8, (pair + 1 + (Math.floor(pair / 8) % 7)) % 8]
    : styles.slice();
  if (roster) {
    if (i % 4 >= 2) players.reverse();
    styles.splice(0, 2, ...players.map((id) => npcs[id].style));
  }
  let g = createMatch(
      { ...defaults, magic, spell: npcSpell[players[0]], npc: players[1] },
      [],
    ).base,
    hist = [entry(g)],
    uses: number[][] = [[], []],
    cost = [0, 0],
    result: Result | undefined;
  const opportunities = new Set<number>();
  let behind = [false, false];
  const start = performance.now();
  for (let ply = 0; ply <= Number(process.argv[6] || 600); ply++) {
    const s = g.turn,
      moves = legal(g);
    result = end(g, hist, moves) || declare(g);
    if (result || ply === Number(process.argv[6] || 600)) break;
    if (magic)
      for (const m of moves)
        if (m.order !== undefined)
          opportunities.add(s * spells.length + m.order);
    const { move } = think({
      g,
      level: level[s],
      style: styles[s],
      history: hist,
      ms: 10000,
      nodes: Math.max(moves.length, Number(process.argv[3] || 160)),
    });
    if (!moves.some((m) => same(m, move))) throw Error("illegal");
    if (move.order !== undefined) {
      uses[s].push(move.order);
      const diff = [...g.b, ...g.h.flat()].reduce(
        (n, p) => (!p ? n : n + value(p.k, p.p) * (p.s === s ? 1 : -1)),
        0,
      );
      if (diff < -400) behind[s] = true;
    }
    const next = apply(g, move);
    cost[s] += g.energy[s] - next.energy[s];
    g = next;
    hist.push(entry(g));
  }
  const record = {
    version: matchVersion,
    i,
    level,
    styles,
    players,
    magic,
    uses,
    opportunities: [...opportunities],
    cost,
    behind,
    result,
    plies: hist.length - 1,
    ms: Math.round(performance.now() - start),
  };
  appendFileSync(target, JSON.stringify(record) + "\n");
  if (i % 50 === 0) console.log(record);
}
