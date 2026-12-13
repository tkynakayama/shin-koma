import { think } from "../lib/ai";
import { initial, entry, legal, same } from "../lib/rules";
import { decks } from "../lib/data";
for (let level = 1; level <= 10; level++) {
  const g = initial(decks.slice(0, 2));
  const start = performance.now();
  const r = think({ g, history: [entry(g)], level, style: 0 });
  console.log(
    level,
    r.depth,
    r.count,
    Math.round(performance.now() - start),
    legal(g).some((m) => same(m, r.move)),
  );
}
