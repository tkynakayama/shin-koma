import { useRef } from "react";
import { type Config, defaults } from "../lib/play";
import {
  npcs,
  presets,
  levels,
  portrait,
  rin,
  yu,
  chapters,
} from "../lib/data";
import { Pick, Toggle, Tabs } from "./ui";
import { Swords, Sparkles } from "lucide-react";
const advice = [
  "歩を前に１マス！",
  "味方の守りをチェック！",
  "取り返しに注意！",
  "飛車と角を大切に！",
  "玉のそばに金や銀を！",
  "持ち駒で反撃！",
  "玉の逃げ道をふさごう！",
  "駒の取り合いは慎重に！",
  "連続王手に注意！",
  "先に詰みを見つけよう！",
];
export function Setup({
  c,
  set,
  start,
}: {
  c: Config;
  set: (c: Config) => void;
  start: () => void;
}) {
  const manual = useRef(c.level !== npcs[c.npc].level);
  const change = (diff: Partial<Config>) => {
    if (diff.level !== undefined && diff.npc === undefined)
      manual.current = true;
    set({ ...c, ...diff });
  };
  return (
    <>
      <Tabs
        value={+!c.magic}
        set={(v) => change({ magic: !v })}
        options={["神駒バトル", "通常将棋"]}
      />
      <div className="between">
        <h3>対戦相手</h3>
        <button
          className="textlink"
          onClick={() => {
            manual.current = false;
            set({
              ...defaults,
              npc: c.npc,
              level: npcs[c.npc].level,
              magic: c.magic,
            });
          }}
        >
          <Sparkles size={16} />
          おすすめ設定
        </button>
      </div>
      <div className="faces">
        {[rin, yu, ...npcs.slice(0, chapters.length)].map(
          ({ name, id: i, level }) => (
            <button
              key={name}
              aria-pressed={c.npc === i}
              className={c.npc === i ? "on" : ""}
              onClick={() =>
                change({
                  npc: i,
                  style: -1,
                  enemy: -1,
                  level: manual.current ? c.level : level,
                })
              }
            >
              <img alt="" src={portrait(i)} />
              {name}
            </button>
          ),
        )}
      </div>
      <p className="speech">
        <em>{npcs[c.npc].name}</em>「{npcs[c.npc].greeting}」
        <small>
          {presets[c.style < 0 ? npcs[c.npc].style : c.style]}　おすすめ Lv.
          {npcs[c.npc].level}
        </small>
      </p>
      <div className="between">
        <h3>難易度</h3>
        <em>
          Lv.{c.level}　{levels[c.level - 1]}
        </em>
      </div>
      <div className="lvl">
        {levels.map((name, i) => (
          <button
            key={name}
            title={name}
            aria-label={"Lv." + (i + 1) + " " + name}
            aria-pressed={c.level === i + 1}
            className={c.level === i + 1 ? "on" : ""}
            onClick={() => change({ level: i + 1 })}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="lesson">
        <p aria-live="polite">{advice[c.level - 1]}</p>
        <button
          className="easyplay"
          aria-pressed={
            c.level === 1 &&
            c.first === 0 &&
            c.hints &&
            c.undo &&
            !c.time &&
            !c.handicap &&
            c.bonus === (c.magic ? 3 : 0)
          }
          onClick={() =>
            change({
              level: 1,
              first: 0,
              hints: true,
              undo: true,
              time: 0,
              handicap: 0,
              bonus: c.magic ? 3 : 0,
            })
          }
        >
          <img src={portrait(rin.id, true)} alt="" />
          <span>
            <span>はじめての練習</span>
            <small>ヒント・待ったOK{c.magic && "・神力+3"}</small>
          </span>
          <b>Lv.1</b>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-x-4">
        <Pick
          title="手番"
          options={["先手", "後手", "ランダム"]}
          value={c.first}
          set={(v) => change({ first: v })}
        />
        <Pick
          title="持ち時間"
          options={["なし", "3分", "5分", "10分", "15分", "30分"]}
          value={[0, 3, 5, 10, 15, 30].indexOf(c.time)}
          set={(v) => change({ time: [0, 3, 5, 10, 15, 30][v] })}
        />
      </div>
      {c.magic && (
        <Pick
          title="使用デッキ"
          options={[
            "デッキ 1",
            "デッキ 2",
            "デッキ 3",
            ...presets.map((s) => "お試し・" + s),
          ]}
          value={c.deck}
          set={(v) => change({ deck: v })}
        />
      )}
      <details>
        <summary>練習・ハンディキャップ設定</summary>
        <Pick
          title="NPCの戦術"
          options={["棋士の得意戦術", ...presets]}
          value={c.style + 1}
          set={(v) => change({ style: v - 1 })}
        />
        {c.magic && (
          <Pick
            title="NPCのデッキ"
            options={["棋士の専用デッキ", ...presets]}
            value={c.enemy + 1}
            set={(v) => change({ enemy: v - 1 })}
          />
        )}
        <Pick
          title="NPC駒落ち"
          options={["なし", "角落ち", "飛車落ち", "二枚落ち"]}
          value={c.handicap}
          set={(v) => change({ handicap: v })}
        />
        {c.magic && (
          <Pick
            title="初期神力"
            options={["両者 2", "自分 +3", "自分 +8", "相手 +3", "相手 +8"]}
            value={[0, 3, 8, -3, -8].indexOf(c.bonus)}
            set={(v) => change({ bonus: [0, 3, 8, -3, -8][v] })}
          />
        )}
        <Toggle
          name="ヒント"
          value={c.hints}
          set={(v) => change({ hints: v })}
        />
        <Toggle name="待った" value={c.undo} set={(v) => change({ undo: v })} />
        <Toggle name="演出" value={c.fx} set={(v) => change({ fx: v })} />
      </details>
      <div className="stickybtn">
        <button className="primary" onClick={start}>
          <Swords />
          対局開始
        </button>
      </div>
      <small>
        練習対局 ・ 報酬なし{c.handicap > 0 ? " ・ NPC駒落ち" : ""}
        {c.magic
          ? " ・ 初期神力 " +
            (2 + Math.max(c.bonus, 0)) +
            " 対 " +
            (2 + Math.max(-c.bonus, 0))
          : ""}
      </small>
    </>
  );
}
