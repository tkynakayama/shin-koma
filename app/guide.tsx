import { useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  Hand,
  RotateCcw,
} from "lucide-react";
import { portrait, rin, yu } from "../lib/data";
import { Tabs } from "./ui";

const moves = [
  ["歩", "前に１マス", [7]],
  ["香", "前にまっすぐ", [2, 7]],
  ["桂", "前に２、横に１。飛びこせるよ", [1, 3]],
  ["銀", "前と、ななめ４方向", [6, 7, 8, 16, 18]],
  ["金", "ななめ後ろ以外の６方向", [6, 7, 8, 11, 13, 17]],
  ["角", "ななめにまっすぐ", [0, 4, 6, 8, 16, 18, 20, 24]],
  ["飛", "たて・よこにまっすぐ", [2, 7, 10, 11, 13, 14, 17, 22]],
  ["玉", "どの方向にも１マス", [6, 7, 8, 11, 13, 16, 17, 18]],
] as const;
function Atlas() {
  const [index, pick] = useState(0);
  const [piece, caption, spots] = moves[index];
  return (
    <details>
      <summary>ほかの駒はどう動く？</summary>
      <div className="kinds">
        {moves.map(([p], i) => (
          <button key={p} aria-pressed={i === index} onClick={() => pick(i)}>
            {p}
          </button>
        ))}
      </div>
      <div className="atlas" aria-hidden>
        {Array.from({ length: 25 }, (_, i) => (
          <span key={i}>
            {i === 12
              ? piece
              : (spots as readonly number[]).includes(i)
                ? "●"
                : ""}
          </span>
        ))}
      </div>
      <div aria-live="polite">{caption}</div>
      {[1, 5, 6].includes(index) && (
        <small>駒にぶつかるまで、何マスでも！</small>
      )}
    </details>
  );
}
function Demo({ magic }: { magic: boolean }) {
  const [step, set] = useState(0);
  const dest = magic ? 5 : 4;
  const Arrow = magic ? ArrowUpRight : ArrowUp;
  return (
    <>
      {magic && (
        <div className="power">反逆の歩兵　✦ 神力 {step === 2 ? "0" : "3"}</div>
      )}
      <div className="trygrid">
        {Array.from({ length: 9 }, (_, i) => {
          const origin = i === 7,
            goal = i === dest,
            target = goal && step === 1;
          if (!origin && !goal) return <span key={i} />;
          const pawn = step === 2 ? goal : origin;
          return (
            <button
              key={i}
              className={target ? "lit" : ""}
              disabled={goal && !target}
              aria-label={
                origin
                  ? step === 2
                    ? "もう一度"
                    : "歩を選ぶ"
                  : magic
                    ? "斜めの銀を取る"
                    : "一歩前へ"
              }
              onClick={() => set(goal ? 2 : step === 0 ? 1 : 0)}
            >
              {pawn ? (
                <b className={magic ? "token rare" : "token"}>歩</b>
              ) : goal ? (
                magic ? (
                  <b className="token foe">銀</b>
                ) : target ? (
                  <i>●</i>
                ) : null
              ) : (
                <RotateCcw />
              )}
              {target && magic && <i>✦</i>}
              {origin && step === 0 && <Hand className="finger" aria-hidden />}
              {origin && step === 1 && (
                <Arrow className={magic ? "diagonal" : "ahead"} aria-hidden />
              )}
            </button>
          );
        })}
      </div>
      <div className="tryhint" role="status">
        {step === 0
          ? magic
            ? "光る歩をタップ！"
            : "歩をタップ！"
          : step === 1
            ? magic
              ? "✦ の銀をタップ！"
              : "● をタップ！"
            : magic
              ? "成功！ 銀を取ったよ！"
              : "成功！ １歩進んだよ！"}
      </div>
    </>
  );
}
const terms = [
  [
    "勝ち方・王手",
    "交互に１手ずつ指します。次に玉を取られるのが王手。必ず防ごう。防げないと「詰み」で負けです。",
  ],
  [
    "駒を取る・持ち駒",
    "相手の駒のマスに進むと、その駒は自分の持ち駒に。自分の番に空きマスに置けます。",
  ],
  [
    "二歩・打ち歩詰め",
    "同じ縦の列に自分の成っていない歩を２枚置けません。神駒の斜め取りも同じ。歩を打ってすぐ詰ませるのも禁止です。",
  ],
  [
    "成り",
    "敵陣３段に入る、出る、中で動くときに駒を強くできます。歩・香・桂・銀は金の動きに。角と飛は全方向の隣にも進めます。",
  ],
  [
    "引き分け・時間切れ",
    "同じ局面が４回で千日手。連続王手側は負け、それ以外は引き分け。500手以降の王手のない局面は持将棋。持ち時間が切れると負けです。",
  ],
  [
    "入玉宣言",
    "敵陣に玉と他10枚以上、王手なしで、敵陣と持ち駒の合計31点以上で勝ち。24〜30点は引き分け。飛角５点、玉０点、他１点。",
  ],
];
export function Help({
  done,
  practice,
}: {
  done: () => void;
  practice?: () => void;
}) {
  const [part, tab] = useState(0);
  const guide = part % 2 === 0 ? rin : yu;
  return (
    <section className="popguide">
      <Tabs
        value={part}
        set={tab}
        options={["基本", "神駒", "編成", "ルール"]}
      />
      <div className="mentor">
        <img src={portrait(guide.id, part >= 2)} alt={guide.name} />
        <div>
          {
            [
              "歩は前に１マス！",
              "この歩は、ななめに取れる！",
              "神駒は５枚まで！",
              "知りたい言葉を選ぼう！",
            ][part]
          }
        </div>
      </div>
      <div key={part} className="trycard">
        {part < 2 ? (
          <>
            <Demo magic={part === 1} />
            {part === 0 ? (
              <Atlas />
            ) : (
              <>
                <details>
                  <summary>神力のため方</summary>
                  <p>味方の駒を取られると回復！</p>
                  <div className="gains">
                    {["歩", "香・桂", "銀・金", "角", "飛"].map((p, i) => (
                      <span key={p}>
                        {p}
                        <b>＋{i + 1}</b>
                      </span>
                    ))}
                  </div>
                  <p>開始時２、最大10。同じ駒からは１局に１度だけ。</p>
                  <p>
                    能力は各駒１回、１手を使います。成ると使えず、取られると普通の駒に。玉は直接取れません。
                  </p>
                </details>
                {practice && (
                  <button className="practiceLink" onClick={practice}>
                    反逆の歩兵を試す <ChevronRight size={16} />
                  </button>
                )}
              </>
            )}
          </>
        ) : part === 2 ? (
          <>
            <div className="deckpic" aria-label="編成例">
              {["歩", "桂", "金", "角", "飛"].map((p) => (
                <b className="token rare" key={p}>
                  {p}
                </b>
              ))}
            </div>
            <div className="caps">
              <span>
                合計コスト<b>10 以内</b>
              </span>
              <span>
                UR以上<b>１枚まで</b>
              </span>
            </div>
            <details>
              <summary>どの駒を選ぶ？</summary>
              <p>
                迷ったら「初心者型」！
                同じ種類の駒の位置に順番に入ります。歩は中央から。取られてもコレクションには残ります。
              </p>
            </details>
          </>
        ) : (
          terms.map(([term, meaning]) => (
            <details key={term}>
              <summary>{term}</summary>
              <p>{meaning}</p>
            </details>
          ))
        )}
      </div>
      <button
        className="popnext"
        onClick={() => (part < 3 ? tab(part + 1) : done())}
      >
        {part < 3 ? "次へ" : "わかった"}
        <ChevronRight size={21} />
      </button>
    </section>
  );
}
