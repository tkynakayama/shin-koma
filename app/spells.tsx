import { npcSpell, selectedSpell, spells } from "../lib/orders";
import { npcs } from "../lib/data";

export function SpellPick({
  npc,
  value,
  set,
  time = 0,
}: {
  npc: number;
  value: number;
  set: (id: number) => void;
  time?: number;
}) {
  const selected = selectedSpell(value, !!time);
  const opponent = spells[npcSpell[npc]];
  return (
    <section className="spellPick">
      <label>
        自分の神術
        <select value={selected} onChange={(e) => set(+e.target.value)}>
          {spells.map((s, id) => (
            <option key={id} value={id} disabled={id < 2 && !time}>
              {s.name} {id < 2 && !time ? "（時間制のみ）" : "✦" + s.cost}
            </option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        <b>✦ {spells[selected].cost}</b> {spells[selected].desc}
      </div>
      <div>
        <b>
          {npcs[npc].name} ・ {opponent.name} ✦{opponent.cost}
        </b>
        <br />
        {opponent.desc}
      </div>
      <small>１人１つ、１局１回。発動で１手使います。</small>
    </section>
  );
}
