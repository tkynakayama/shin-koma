import fs from "node:fs";
const read = (file) =>
  fs.readFileSync(file, "utf8").trim().split("\n").map(JSON.parse);
for (const id of [1, 2]) {
  const rows = read("docs/qa/balance" + id + ".ndjson");
  const subset = read("docs/qa/replace" + id + ".ndjson");
  if (rows.length !== 504 || subset.length !== 56)
    throw Error("run incomplete");
  for (const game of subset) {
    const prior = rows[game.i];
    if (
      Math.min(...game.level) !== 1 ||
      ["level", "styles", "players", "magic"].some(
        (k) => JSON.stringify(game[k]) !== JSON.stringify(prior[k]),
      )
    )
      throw Error("different setting");
    rows[game.i] = game;
  }
  for (const game of rows) console.log(JSON.stringify(game));
}
