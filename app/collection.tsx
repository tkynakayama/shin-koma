import { useState } from "react";
import { Heart, Search, Check } from "lucide-react";
import { types, skills, deckError, decks, presets } from "../lib/data";
import { challenges } from "../lib/play";
import type { Prefs } from "../lib/settings";
import type { Account } from "../lib/client";
import { Sheet, Tabs, Pick } from "./ui";

export function Tile({ id }: { id: number }) {
  const d = skills[id];
  return (
    <span className="token" style={{ color: d.color }}>
      {types[d.kind]}
    </span>
  );
}
export function Collection({
  edit,
  prefs,
  update,
  owned,
  trySkill,
}: {
  edit: boolean;
  prefs: Prefs;
  update: (v: Partial<Prefs>) => void;
  trySkill: (i: number) => void;
  owned: Account["pieces"];
}) {
  const [previous, backup] = useState<number[]>();
  const [deck, set] = useState(0),
    [query, search] = useState(""),
    [filter, choose] = useState(0),
    [detail, view] = useState(-1),
    [err, error] = useState(""),
    [sort, order] = useState(0);
  const d = skills[detail],
    active = prefs.decks[deck],
    has = (id: number) => owned.some((p) => p.skill === id);
  function save(ids: number[]) {
    const issue = deckError(ids);
    error(issue);
    if (!issue) {
      backup(active);
      update({ decks: prefs.decks.map((x, i) => (i === deck ? ids : x)) });
    }
  }
  const visible = skills.filter(
    (x) =>
      (x.name + x.element + x.rarity + (prefs.names[x.id] || ""))
        .normalize("NFKC")
        .toLowerCase()
        .includes(query.normalize("NFKC").trim().toLowerCase()) &&
      (filter === 0 ||
        (filter === 1 && has(x.id)) ||
        (filter === 2 && prefs.fav.includes(x.id)) ||
        filter === x.kind + 3),
  );
  return (
    <>
      {edit && (
        <>
          <Tabs
            options={["デッキ 1", "デッキ 2", "デッキ 3"]}
            value={deck}
            set={(v) => {
              backup(undefined);
              set(v);
              error("");
            }}
          />
          <div className="between">
            <em>編成 {active.length} / 5</em>
            <em>
              コスト {active.reduce((v, i) => v + skills[i].cost, 0)} / 10
            </em>
          </div>
          <div className="slots">
            {Array.from({ length: 5 }, (_, i) => (
              <button
                key={i}
                disabled={active[i] === undefined}
                aria-label={
                  active[i] === undefined
                    ? "空き枠"
                    : skills[active[i]].name + "を外す"
                }
                onClick={() => save(active.filter((_, j) => i !== j))}
              >
                {active[i] !== undefined ? (
                  <>
                    <Tile id={active[i]} />
                    <small>{skills[active[i]].name}</small>
                  </>
                ) : (
                  "空"
                )}
              </button>
            ))}
          </div>
          <label>
            おすすめ自動編成
            <select value="" onChange={(e) => save(decks[+e.target.value])}>
              <option disabled value="">
                戦術を選択
              </option>
              {presets.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <p>駒に色をつけよう！ 見た目だけが変わり、動きは同じです。</p>
          {previous && (
            <button
              className="secondary"
              onClick={() => {
                save(previous);
                backup(undefined);
              }}
            >
              編成を元に戻す
            </button>
          )}
        </>
      )}
      {!edit && (
        <div className="between">
          <h3>
            所持　{owned.length} / {skills.length}
          </h3>
          <em>駒のデザイン</em>
        </div>
      )}
      <div className="query">
        <Search size={17} />
        <input
          aria-label="神駒を検索"
          placeholder="駒名・愛称・属性で検索"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Pick
          title="絞り込み"
          value={filter}
          set={choose}
          options={[
            "すべて",
            "所持",
            "お気に入り",
            ...types.slice(0, 7).split(""),
          ]}
        />
        <Pick
          title="表示順"
          value={sort}
          set={order}
          options={["駒種順", "レア順", "コスト順"]}
        />
      </div>
      {!visible.length && (
        <div className="center">
          <p>条件に合う神駒がありません。</p>
          <button
            className="secondary"
            onClick={() => {
              search("");
              choose(0);
            }}
          >
            検索条件をクリア
          </button>
        </div>
      )}
      {err && (
        <div className="deckAlert" role="alert">
          {err}
        </div>
      )}
      <div className="cards">
        {visible
          .sort((a, b) =>
            sort === 1 ? b.cost - a.cost : sort === 2 ? a.cost - b.cost : 0,
          )
          .map((x) => (
            <button
              className={edit && active.includes(x.id) ? "on" : ""}
              key={x.id}
              onClick={() =>
                edit
                  ? save(
                      active.includes(x.id)
                        ? active.filter((i) => i !== x.id)
                        : [...active, x.id],
                    )
                  : view(x.id)
              }
            >
              <div className="between" style={{ color: x.color }}>
                {x.rarity}{" "}
                {edit && active.includes(x.id) ? (
                  <Check size={17} />
                ) : prefs.fav.includes(x.id) ? (
                  <Heart size={15} />
                ) : (
                  x.element
                )}
              </div>
              <Tile id={x.id} />
              <b>{x.name}</b>
              {prefs.names[x.id]?.trim() && <small>{prefs.names[x.id]}</small>}
              <small>
                {has(x.id) ? "所持" : "お試し"} ・ 費用{x.cost} <br />
                {types[x.kind]}の飾り
              </small>
            </button>
          ))}
      </div>
      {d && (
        <Sheet title={d.name} close={() => view(-1)}>
          <div className="center">
            <Tile id={detail} />
            <h3>
              {d.rarity} ・ {d.element} ・ {types[d.kind]}の飾り
            </h3>
            <p>デッキで選ぶと駒の色が変わります。動きは通常将棋と同じです。</p>
          </div>
          <button
            className="primary"
            onClick={() =>
              trySkill(challenges.findIndex((x) => x.a === detail))
            }
          >
            この駒の動きを練習
          </button>
          <button
            className="secondary"
            onClick={() =>
              update({
                fav: prefs.fav.includes(detail)
                  ? prefs.fav.filter((x) => x !== detail)
                  : [...prefs.fav, detail],
              })
            }
          >
            <Heart size={18} />
            {prefs.fav.includes(detail) ? "お気に入り解除" : "お気に入り登録"}
          </button>
          {has(detail) && (
            <>
              <label>
                愛称
                <input
                  value={prefs.names[detail] || ""}
                  maxLength={16}
                  placeholder={d.name}
                  onChange={(e) =>
                    update({
                      names: { ...prefs.names, [detail]: e.target.value },
                    })
                  }
                />
              </label>
              <small>
                {owned.find((p) => p.skill === detail)?.source === "challenge"
                  ? "課題達成"
                  : "初期配布"}
                ・ゲーム内デジタル駒
                <br />
                {owned.find((p) => p.skill === detail)?.id}
              </small>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
