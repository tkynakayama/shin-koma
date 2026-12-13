// Mirror each character and deck. Use the usual Lv1 and Lv2 node budgets.
import { npcs } from "../lib/data";
import { initial, legal, entry, apply, declare, end, same } from "../lib/rules";
import { think } from "../lib/ai";
let seed = 678909;
Math.random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
for (const mode of [false, true]) {
  for (const npc of npcs) {
    const totals = [0, 0, 0, 0];
    for (let i = 0; i < 16; i++) {
      let g = initial(mode ? [npc.deck, npc.deck] : undefined);
      const history = [entry(g)];
      for (let n = 0; n <= 600; n++) {
        const moves = legal(g);
        const result = end(g, history, moves) ?? declare(g);
        if (result || n === 600) {
          totals[
            !result
              ? 3
              : result.winner === null
                ? 2
                : result.winner === i % 2
                  ? 0
                  : 1
          ]++;
          break;
        }
        const { move } = think({
          g,
          level: g.turn === i % 2 ? 1 : 2,
          style: npc.style,
          history,
        });
        if (!moves.some((x) => same(x, move))) throw Error("illegal");
        g = apply(g, move);
        history.push(entry(g));
      }
    }
    console.log(JSON.stringify({ mode, npc: npc.name, totals }));
  }
}
