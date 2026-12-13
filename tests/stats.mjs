import fs from "node:fs";
const games = fs
  .readFileSync(process.argv[2] || "docs/sim.ndjson", "utf8")
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x));
const add = (a) => a.reduce((v, w) => v + w, 0);
for (const magic of [false, true]) {
  const group = games.filter((g) => g.magic === magic);
  const freq = {},
    wins = Array.from({ length: 10 }, () => [0, 0, 0, 0]),
    bydeck = Array.from({ length: 8 }, () => [0, 0, 0, 0]),
    pairs = Array.from({ length: 9 }, () => [0, 0, 0, 0]),
    uses = Array(35).fill(0),
    chances = Array(35).fill(0);
  let reverse = 0,
    first = 0,
    cost = 0;
  for (const g of group) {
    for (const a of g.opportunities ?? []) chances[a % 35]++;
    const w = g.result?.winner;
    freq[g.result?.reason] = (freq[g.result?.reason] || 0) + 1;
    if (w === 0) first++;
    if (w != null && g.behind[w]) reverse++;
    cost += add(g.cost);
    for (const i of [0, 1]) {
      const idx = !g.result ? 3 : w === null ? 2 : w === i ? 0 : 1;
      wins[g.level[i] - 1][idx]++;
      bydeck[(g.players ?? g.styles)[i]][idx]++;
      if (g.level[i] < g.level[1 - i]) pairs[g.level[i] - 1][idx]++;
      for (const a of g.uses[i]) uses[a]++;
    }
  }
  console.log(
    JSON.stringify({
      magic,
      n: group.length,
      freq,
      first,
      reverse,
      meanCost: cost / group.length / 2,
      ms: add(group.map((g) => g.ms)),
      meanPly: add(group.map((g) => g.plies)) / group.length,
      uses,
      chances,
      wins,
      bydeck,
      pairs,
    }),
  );
}
