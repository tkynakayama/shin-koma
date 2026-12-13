import {
  catalog,
  impact,
  matchVersion,
  locked,
  unavailable,
} from "../lib/orders";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Hand,
  ChevronLeft,
  ChevronRight,
  Flag,
  Lightbulb,
  Settings,
  SkipBack,
  SkipForward,
  Undo2,
  ScrollText,
  Sparkles,
  Shield,
  Timer,
  Pause,
  Play,
} from "lucide-react";
import { skills, npcs, levels, chapters, portrait, rin, yu } from "../lib/data";
import {
  check,
  coord,
  declare,
  legal,
  label,
  notation,
  other,
  same,
  type Piece,
  type Side,
  type Move,
} from "../lib/rules";
import {
  challenges,
  legacyChallenges,
  replay,
  advance,
  finishLocal,
  timeout,
  rewind,
  remaining,
  type Match,
} from "../lib/play";
import { type Prefs, play } from "../lib/settings";
import { Sheet, Toggle, Pick } from "./ui";
export function Battle({
  game: m,
  prefs,
  change,
  exit,
  rematch,
  adjust,
  review = false,
  send,
  safety,
  offset = 0,
  recordSaved,
  rewardStatus,
  next,
  network,
  guide,
}: {
  game: Match;
  prefs: Prefs;
  change: (m: Match) => void;
  exit: () => void;
  rematch: () => void;
  adjust: (v: Partial<Prefs>) => void;
  review?: boolean;
  send?: (move: Move | string) => void;
  safety: (reason: string) => Promise<void>;
  offset?: number;
  recordSaved: boolean;
  rewardStatus: string;
  next?: () => void;
  network?: string;
  guide: () => void;
}) {
  const [safetyMsg, feedback] = useState("");
  const [index, seek] = useState(0),
    [selected, select] = useState<number>(),
    [modal, show] = useState(""),
    [pause, stop] = useState(false),
    [hint, advise] = useState<Move>(),
    [asking, ask] = useState(false),
    [pending, prompt] = useState<Move[]>([]),
    [now, tick] = useState(Date.now()),
    [message, say] = useState(""),
    [fx, animate] = useState("");
  const { config: c, player: me, result } = m,
    opp = other(me),
    puzzle =
      m.puzzle !== undefined
        ? (m.version === matchVersion ? challenges : legacyChallenges)[m.puzzle]
        : null;
  const { states, history } = useMemo(() => replay(m), [m]);
  const n = review ? index : m.moves.length,
    g = states[n],
    last = m.moves[n - 1],
    mine = me === g.turn,
    cpu = !mine && !m.online && !result && !review,
    playing = !result && !review;
  const orders = catalog(g);
  const spellEffect =
    g.spells && last?.order !== undefined
      ? impact(states[n - 1], last.order, mine)
      : undefined;
  const activated = last?.ability !== undefined || last?.order !== undefined;
  const moves = useMemo(() => legal(g), [g]),
    q =
      selected === undefined
        ? undefined
        : selected < 0
          ? g.h[me].find((p) => p.id === -selected - 1)
          : g.b[selected];
  const active = moves.filter((x) => x.id === q?.id && mine && playing);
  const teach =
    mine &&
    playing &&
    !m.online &&
    !puzzle &&
    m.story === undefined &&
    n === 0 &&
    c.level === 1 &&
    c.hints &&
    !hint;
  const suggested = teach
    ? moves.find((x) => x.from === 56 && x.to === 47 && x.ability === undefined)
    : undefined;
  const pointer =
    selected === undefined
      ? suggested?.from
      : selected === suggested?.from
        ? suggested?.to
        : undefined;
  const skill = q?.a !== undefined ? skills[q.a] : null,
    clocks =
      review && c.time && n < m.moves.length
        ? n
          ? m.clockHistory?.[n - 1]
          : [c.time * 60000, c.time * 60000]
        : remaining(m, now + offset);
  const readySkills = new Set(
    mine && playing
      ? moves.filter((x) => x.ability !== undefined).map((x) => x.id)
      : [],
  );
  const canUse = active.some((x) => x.ability !== undefined);
  const blockedSkill =
    !q || !skill
      ? ""
      : q.id === g.shield
        ? "捕獲不可（相手の手番中）"
        : q.spent
          ? "発動済み"
          : q.p
            ? "成駒は発動不可"
            : g.energy[q.s] < skill.power
              ? "神力があと" + (skill.power - g.energy[q.s]) + "必要"
              : q.s === me && mine && !canUse
                ? "今は発動先なし"
                : "";

  const latest = useRef({ change, m, send });
  latest.current = { change, m, send };
  const npc = npcs[c.npc],
    excited = !review && !!(result || (activated && mine)),
    face = portrait(c.npc, excited),
    warn = check(g);
  const actor = mine ? npc : npc === rin ? yu : rin;
  const special =
    last?.ability === undefined ? undefined : skills[last.ability];
  const effects = c.fx && !prefs.light && !review;
  async function protect(reason: string) {
    try {
      await safety(reason);
      feedback(
        reason === "block"
          ? "次回以降、この相手とはマッチしません。"
          : "通報を記録しました。",
      );
    } catch {
      feedback("保存できません。接続を確認してください。");
    }
  }
  const reset = () => {
    select(undefined);
    advise(undefined);
    ask(false);
    prompt([]);
    say("");
  };
  function commit(v: Move) {
    if (
      latest.current.m !== m ||
      !playing ||
      !mine ||
      !moves.some((x) => same(x, v))
    )
      return;
    reset();
    if (m.online) send?.(v);
    else change(advance(m, v));
  }
  useEffect(() => {
    if (!playing || !c.time) return;
    const timer = setInterval(() => {
      const t = Date.now();
      tick(t);
      const current = latest.current.m;
      if (current.online || current.result) return;
      const expired = timeout(current, t);
      if (expired) latest.current.change(expired);
    }, 200);
    return () => clearInterval(timer);
  }, [playing, g.turn, c.time]);
  useEffect(() => {
    reset();
    stop(false);
    tick(Date.now());
    if (!last || review) return;
    const a = last.ability;
    play(prefs.volume, a !== undefined || last.order !== undefined);
    if ((a !== undefined || last.order !== undefined) && effects) {
      animate(
        last.order !== undefined ? orders[last.order].name : skills[a!].name,
      );
      const id = setTimeout(() => animate(""), c.time ? 1750 : 2200);
      return () => {
        clearTimeout(id);
        animate("");
      };
    }
  }, [n, m.id]);
  useEffect(() => {
    if (!playing || (!cpu && !asking) || pause || m.online || puzzle) return;
    const expired = timeout(m);
    if (expired) {
      change(expired);
      return;
    }
    const declaration = cpu ? declare(g) : undefined;
    if (declaration) {
      change(finishLocal(m, declaration));
      return;
    }
    let worker: Worker | undefined,
      timer: ReturnType<typeof setTimeout>,
      active = true;
    const started = Date.now();
    const fail = () => {
      if (!active || m !== latest.current.m) return;
      active = false;
      worker?.terminate();
      if (asking) {
        ask(false);
        say("ヒントを取得できませんでした。もう一度お試しください。");
      } else {
        stop(true);
        say("思考を中断しました。再開してください。");
      }
    };
    const watchdog = setTimeout(fail, 7500);
    try {
      worker = new Worker(new URL("../lib/cpu.worker.ts", import.meta.url));
      worker.onmessage = ({ data }) => {
        if (!active) return;
        clearTimeout(watchdog);
        const move = data?.move && moves.find((x) => same(x, data.move));
        if (!move) {
          fail();
          return;
        }
        const delay = asking
          ? 0
          : c.time
            ? Math.min(
                effects && last?.order !== undefined ? 1750 : 550,
                remaining(m)[g.turn] / 4,
              )
            : effects && (special || last?.order !== undefined)
              ? 2200
              : 550;
        timer = setTimeout(
          () => {
            if (!active || m !== latest.current.m) return;
            if (asking) {
              advise(move);
              select(
                move.order !== undefined
                  ? undefined
                  : move.from < 0
                    ? -move.id - 1
                    : move.from,
              );
              ask(false);
            } else latest.current.change(advance(m, move));
          },
          Math.max(0, delay - (Date.now() - started)),
        );
      };
      worker.onerror = fail;
      worker.onmessageerror = fail;
      worker.postMessage({
        g,
        level: asking ? 5 : c.level,
        style: asking ? 5 : c.style < 0 ? npc.style : c.style,
        history,
        ms: c.time ? Math.max(1, remaining(m)[g.turn] * 0.45) : undefined,
      });
    } catch {
      fail();
    }
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(watchdog);
      worker?.terminate();
    };
  }, [m, cpu, pause, asking, playing]);
  function choose(i: number) {
    if (!playing) return;
    const options = active.filter((x) => x.to === i);
    if (options.length) {
      if (
        options.length > 1 ||
        prefs.confirm ||
        options[0].ability !== undefined
      )
        prompt(options);
      else commit(options[0]);
      return;
    }
    reset();
    if (g.b[i] && selected !== i) select(i);
  }
  useEffect(() => {
    if (result && !review) {
      prompt([]);
      show("");
      ask(false);
    }
  }, [result, review]);
  function finish(declaration = false) {
    show("");
    if (!playing || latest.current.m !== m) return;
    if (m.online) send?.(declaration ? "declare" : "resign");
    else {
      const outcome = declaration
        ? declare(g)
        : { winner: opp, reason: "投了" };
      if (outcome) change(finishLocal(m, outcome));
    }
  }
  function undo() {
    if (!playing || m.online) return;
    reset();
    change(rewind(m));
  }
  const format = (ms: number) =>
    !c.time
      ? "∞"
      : Math.floor(Math.ceil(ms / 1000) / 60) +
        ":" +
        String(Math.ceil(ms / 1000) % 60).padStart(2, "0");
  function seat(s: Side) {
    const mineSeat = s === me;
    return (
      <section className={"seat " + (s === g.turn ? "turn" : "")}>
        <img
          src={
            mineSeat
              ? "/cast/fox.webp"
              : m.online
                ? "/cast/fox-blue.webp"
                : face
          }
          alt=""
        />
        <div>
          <b>
            {s ? "△" : "▲"}{" "}
            {mineSeat ? "あなた" : m.online ? "対戦相手" : npc.name}
          </b>
          {!mineSeat && (
            <small>{m.online ? "対人戦" : "NPC Lv." + c.level}</small>
          )}
          {g.spells && (
            <small className="spellTag">
              {orders[g.spells[s]].name}{" "}
              {g.used?.[s] ? "済" : "✦" + orders[g.spells[s]].cost}
            </small>
          )}
        </div>
        <div className="hand">
          {g.h[s].length ? (
            g.h[s].map((p, i, h) =>
              h.findIndex((x) => x.k === p.k) !== i ? null : (
                <button
                  key={p.id}
                  className={selected === -p.id - 1 ? "on" : ""}
                  aria-label={
                    label(p) +
                    "の持ち駒 " +
                    h.filter((x) => x.k === p.k).length +
                    "枚"
                  }
                  aria-pressed={selected === -p.id - 1}
                  disabled={
                    !mineSeat || !mine || !playing || locked(g.seal, p.k)
                  }
                  onClick={() => {
                    reset();
                    select(-p.id - 1);
                  }}
                >
                  {label(p)}
                  <sub>{h.filter((x) => x.k === p.k).length}</sub>
                </button>
              ),
            )
          ) : (
            <small>持ち駒なし</small>
          )}
        </div>
        <div className="time">
          <span>
            <Timer size={14} /> {clocks ? format(clocks[s]) : "―"}
          </span>
          {g.magic && (
            <div>
              <b>✦ 神力 {g.energy[s]}</b>
              <progress aria-label="神力" value={g.energy[s]} max={10} />
            </div>
          )}
        </div>
      </section>
    );
  }
  const captures = m.moves.filter(
    (x, i) => i % 2 === me && x.ability !== 10 && states[i].b[x.to],
  ).length;
  const list = (
    <div className="history">
      {!n && <p>開始局面</p>}
      {m.moves
        .slice(0, n)
        .map((move, i) => (
          <div key={i}>
            {i + 1}　{notation(states[i], move)}
          </div>
        ))
        .reverse()}
    </div>
  );
  const status = review
    ? "棋譜再生"
    : result
      ? result.reason
      : pause
        ? "思考中断中"
        : cpu
          ? "思考中…"
          : mine
            ? "あなたの手番"
            : "相手の手番";
  return (
    <main className="battle">
      <div className="matchhead">
        <button onClick={() => (playing ? show("exit") : exit())}>
          <ArrowLeft size={20} />
          {review ? "戻る" : "ホーム"}
        </button>
        <h2>
          {puzzle
            ? puzzle.title
            : m.story !== undefined
              ? chapters[m.story][4]
              : g.magic
                ? "神術バトル"
                : "通常将棋"}
        </h2>
        <div>
          <button aria-label="棋譜" onClick={() => show("log")}>
            <ScrollText />
          </button>
          <button aria-label="対局設定" onClick={() => show("options")}>
            <Settings />
          </button>
        </div>
      </div>
      <div className="arena">
        <aside className="fighter">
          {!m.online && <img alt="" src={face} />}
          <em>{m.online ? "対人戦" : npc.title}</em>
          <h2>{m.online ? "対戦相手" : npc.name}</h2>
          {!m.online && (
            <p>
              {puzzle
                ? puzzle.goal
                : result
                  ? result.winner === me
                    ? "見事な一手でした。"
                    : "また手合わせしよう。"
                  : activated && !mine
                    ? "その神力、見せてもらった！"
                    : mine && activated
                      ? "ここで神力を解き放つ！"
                      : npc.greeting}
            </p>
          )}
          <button className="secondary" onClick={guide}>
            遊び方
          </button>
        </aside>
        <section className="playtable">
          {seat(opp)}
          <div className="wood">
            <div className="files">
              {(me ? "123456789" : "987654321").split("").map((x) => (
                <small key={x}>{x}</small>
              ))}
            </div>
            <div className="ranks">
              {(me ? "九八七六五四三二一" : "一二三四五六七八九")
                .split("")
                .map((x) => (
                  <small key={x}>{x}</small>
                ))}
            </div>
            <div className="board">
              {g.b.map((_, j) => {
                const i = me ? 80 - j : j,
                  p = g.b[i],
                  opts = active.filter((x) => x.to === i),
                  special = opts.some((x) => x.ability !== undefined),
                  normal = opts.some((x) => x.ability === undefined);
                const color =
                  p?.a !== undefined && !p.spent && !p.p
                    ? skills[p.a].color
                    : null;
                return (
                  <button
                    key={i}
                    aria-label={
                      coord(i) +
                      (p
                        ? (p.s === me ? "自分の" : "相手の") +
                          label(p) +
                          (p.a !== undefined ? " " + skills[p.a].name : "") +
                          (p.id === g.shield ? " 防御中" : "") +
                          (readySkills.has(p.id) ? " 発動可能" : "")
                        : "空き") +
                      (special ? " 特殊" : "") +
                      (normal ? " 移動" : "")
                    }
                    aria-pressed={i === selected}
                    data-i={i}
                    onClick={() => choose(i)}
                    className={[
                      i === pointer ? "firstTap" : "",
                      i === selected ? "picked" : "",
                      last?.to === i || last?.from === i ? "last" : "",
                      special ? "special" : "",
                      normal ? "normal" : "",
                      hint?.to === i ? "hint" : "",
                      warn && p?.s === g.turn && p.k === 7 ? "check" : "",
                    ].join(" ")}
                  >
                    {p && (
                      <span
                        className={
                          "piece " +
                          (p.s === me ? "" : "reverse") +
                          (p.p ? " red" : "") +
                          (color ? " magic" : "")
                        }
                        style={color ? { color } : undefined}
                      >
                        <b>{label(p)}</b>
                        {p.skin !== undefined && (
                          <span
                            className="ribbon"
                            style={{ background: skills[p.skin].color }}
                          />
                        )}
                        {color && <i>✦</i>}
                        {p.id === g.shield && <Shield size={14} />}
                      </span>
                    )}
                    {p && readySkills.has(p.id) && (
                      <i className="readyMark" aria-hidden>
                        ✦
                      </i>
                    )}
                    {normal && <i className="dot" />}
                    {i === pointer && <Hand className="tapHand" aria-hidden />}
                    {special && <i className="star">✦</i>}
                  </button>
                );
              })}
            </div>
            {fx && effects && (
              <button
                key={n}
                className={
                  g.spells && last?.order !== undefined
                    ? "cutin spellBurst"
                    : "cutin"
                }
                aria-label={fx + "の演出を閉じる"}
                onClick={() => animate("")}
                style={{ borderColor: special?.color ?? "#f7d28d" }}
              >
                <img src={portrait(actor.id, true)} alt={actor.name} />
                <span>
                  <small>
                    {mine ? npc.name : "あなた"}の{special ? "神駒" : "神術"}
                    発動
                  </small>
                  <strong style={{ color: special?.color ?? "#f7d28d" }}>
                    {fx}
                  </strong>
                  {g.spells && last?.order !== undefined ? (
                    <>
                      <b className="impact">{spellEffect}</b>
                      {last.order >= 7 && (
                        <small>
                          {mine ? "あなたの次の１手だけ" : "相手の次の１手だけ"}
                        </small>
                      )}
                    </>
                  ) : (
                    <small>
                      {actor.name}「
                      {mine
                        ? "ここで決める！"
                        : actor === rin
                          ? "いっけー！"
                          : "今がチャンスだよ！"}
                      」
                    </small>
                  )}
                </span>
              </button>
            )}
          </div>
          {seat(me)}
          <div className="turnbar" role="status">
            <span>{n} 手</span>
            <strong>
              {warn && "王手！ "}
              {network || status}
            </strong>
            {cpu ? (
              <button
                onClick={() => {
                  say("");
                  stop(!pause);
                }}
              >
                {pause ? <Play size={14} /> : <Pause size={14} />}
                {pause ? "再開" : "中断"}
              </button>
            ) : (
              <button onClick={guide}>遊び方</button>
            )}
          </div>
          {playing && last?.order !== undefined && (
            <div className="replayline spellResult">
              {mine ? "相手" : "自分"}の神術・{orders[last.order].name}　
              {g.spells ? spellEffect : orders[last.order].desc}
            </div>
          )}
          {playing && (
            <div className="guide" aria-live="polite">
              {message ||
                (hint ? (
                  hint.order !== undefined ? (
                    "おすすめ　神術から「" +
                    orders[hint.order].name +
                    "」を選ぼう。"
                  ) : (
                    "おすすめ　" +
                    notation(g, hint) +
                    (g.b[hint.to]?.s === opp
                      ? "　相手の" + label(g.b[hint.to]!) + "を取れます。"
                      : hint.from < 0
                        ? "　持ち駒を打ちます。"
                        : hint.up
                          ? "　移動後に「成る」を選ぼう。"
                          : "　光るマスをタップ。")
                  )
                ) : pointer !== undefined ? (
                  selected === undefined ? (
                    "まずは光る「歩」をタップ！"
                  ) : (
                    "前の ● をタップして進もう！"
                  )
                ) : skill ? (
                  <>
                    <em>
                      {skill.name} ✦{skill.power}　
                    </em>
                    {blockedSkill
                      ? skill.desc + "（" + blockedSkill + "）"
                      : skill.desc}
                  </>
                ) : puzzle ? (
                  puzzle.goal
                ) : selected !== undefined ? (
                  q?.s !== me ? (
                    "相手の駒です。自分の駒を選びましょう。"
                  ) : !mine ? (
                    "相手の手番です。"
                  ) : !active.length ? (
                    "ここから指せる手はありません。"
                  ) : (
                    "丸印のマスへ移動します。"
                  )
                ) : mine && warn ? (
                  "玉を逃がす、攻めてきた駒を取る、間に駒を置く。王手を防ごう。"
                ) : mine && c.level <= 2 && n < 2 ? (
                  "まずは手前の「歩」をタップ。前の丸印に進もう。"
                ) : mine ? (
                  "駒を選んで、移動先をタップ。" +
                  (g.spells && !g.used?.[me] ? " 神術も１回使えます。" : "")
                ) : (
                  "相手の着手を待っています。"
                ))}
            </div>
          )}
          {review ? (
            <>
              <div className="replayline" aria-live="polite">
                {n ? notation(states[n - 1], last) : "開始局面"}
                {n === m.moves.length ? " ・ " + result?.reason : ""}
              </div>
              <input
                className="scrub"
                type="range"
                min={0}
                max={m.moves.length}
                value={n}
                aria-label="再生手数"
                onChange={(e) => seek(+e.target.value)}
              />
              <div className="actions">
                <button
                  aria-label="初手に戻る"
                  disabled={!n}
                  onClick={() => seek(0)}
                >
                  <SkipBack />
                </button>
                <button
                  aria-label="一手戻る"
                  disabled={!n}
                  onClick={() => seek(n - 1)}
                >
                  <ChevronLeft />
                </button>
                {n}/{m.moves.length}
                <button
                  aria-label="一手進む"
                  disabled={n === m.moves.length}
                  onClick={() => seek(n + 1)}
                >
                  <ChevronRight />
                </button>
                <button
                  aria-label="終局まで進む"
                  disabled={n === m.moves.length}
                  onClick={() => seek(m.moves.length)}
                >
                  <SkipForward />
                </button>
              </div>
            </>
          ) : result ? (
            <div className="summary" role="status">
              {!m.online && (npc === rin || npc === yu) && (
                <div className="encourage">
                  <img src={face} alt={npc.name} />
                  {npc === rin
                    ? result.winner === me
                      ? "すごい！ その一手、覚えておこう！"
                      : "もう一回、一緒に指そう！"
                    : result.winner === me
                      ? "いい手だったね。僕も勉強になったよ。"
                      : "焦らなくて大丈夫。次も一緒に考えよう。"}
                </div>
              )}
              <h2>
                {result.winner === null
                  ? "引き分け"
                  : result.winner === me
                    ? "勝利"
                    : "敗北"}
                　{result.reason}
              </h2>
              <p>
                {n}手 ・{" "}
                {g.magic && (
                  <>
                    神術発動{" "}
                    {
                      m.moves.filter(
                        (x) => x.order !== undefined || x.ability !== undefined,
                      ).length
                    }{" "}
                    回　
                  </>
                )}
                {puzzle
                  ? puzzle.hint
                  : "獲得 " +
                    captures +
                    (recordSaved
                      ? "枚 ・ 棋譜保存済み"
                      : "枚 ・ 端末への保存失敗")}
                {rewardStatus && (
                  <>
                    <br />
                    {rewardStatus}
                  </>
                )}
                {m.story !== undefined && (
                  <>
                    <br />
                    {result.winner === me
                      ? [
                          "村を出た先、風が君を待っている。",
                          "炎獄の城へ吹く風に乗って。",
                          "月の巫女が、お前を呼んでいる。",
                          "空へ至る道を開きましょう。",
                          "よくぞここまで。あとは神棋皇だ。",
                          "見事だ。次の時代を汝に託そう。",
                        ][m.story]
                      : npc.hint}
                  </>
                )}
              </p>
              {next && result.winner === me && (
                <button className="primary" onClick={next}>
                  {puzzle ? "次の問題へ" : "次の章へ"}
                </button>
              )}
              <div className="flex gap-2">
                <button className="secondary" onClick={exit}>
                  ホームへ
                </button>
                {!m.online && (
                  <button className="primary" onClick={rematch}>
                    再戦
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="actions">
              {!m.online && (
                <button
                  disabled={!mine || asking || !c.hints}
                  onClick={() => {
                    reset();
                    if (puzzle) {
                      select(puzzle.from);
                      advise(
                        moves.find(
                          (x) =>
                            x.from === puzzle.from &&
                            x.to === puzzle.to &&
                            x.ability ===
                              (m.version === matchVersion
                                ? undefined
                                : puzzle.a),
                        ),
                      );
                      say(puzzle.hint);
                    } else ask(true);
                  }}
                >
                  <Lightbulb />
                  {asking ? "探索中" : "ヒント"}
                </button>
              )}
              {!m.online && !puzzle && (
                <button onClick={undo} disabled={!c.undo || n <= (me ? 1 : 0)}>
                  <Undo2 />
                  待った
                </button>
              )}
              {g.magic && !g.spells && (
                <button
                  className={readySkills.size ? "charged" : ""}
                  onClick={() => {
                    if (skill && canUse) say("✦ のマスをタップして発動");
                    else show("skills");
                  }}
                >
                  <Sparkles />
                  特殊能力{readySkills.size > 0 ? " " + readySkills.size : ""}
                </button>
              )}
              {g.used && (
                <button
                  className={
                    mine && moves.some((x) => x.order !== undefined)
                      ? "charged"
                      : ""
                  }
                  onClick={() => show("orders")}
                >
                  神術{g.used[me] ? "済" : ""}
                </button>
              )}
              {mine && declare(g) && (
                <button onClick={() => show("declare")}>入玉宣言</button>
              )}
              <button onClick={() => show("resign")}>
                <Flag />
                投了
              </button>
            </div>
          )}
        </section>
        <aside className="log">
          <h3>対局棋譜</h3>
          {list}
        </aside>
      </div>
      {playing && !!pending.length && (
        <Sheet
          title={pending.length > 1 ? "手を選択" : "着手の確認"}
          close={() => prompt([])}
        >
          {pending.map((v, i) => (
            <button className="secondary" key={i} onClick={() => commit(v)}>
              {notation(g, v)}{" "}
              {v.order !== undefined
                ? orders[v.order].desc +
                  "（神力 −" +
                  orders[v.order].cost +
                  "）"
                : v.ability !== undefined
                  ? "神力 −" +
                    skills[v.ability].power +
                    "（残り" +
                    (g.energy[me] - skills[v.ability].power) +
                    "）"
                  : pending.length > 1 && !v.up
                    ? pending.some((m) => m.up)
                      ? "不成"
                      : "通常移動"
                    : "で指す"}
            </button>
          ))}
        </Sheet>
      )}
      {modal && (
        <Sheet
          title={
            {
              declare: "入玉を宣言しますか？",
              resign: "投了しますか？",
              exit: "対局を離れますか？",
              options: "対局設定",
              log: "棋譜",
              skills: "特殊能力",
              orders: "神術",
            }[modal]!
          }
          close={() => show("")}
        >
          {modal === "orders" && (
            <>
              <p>
                1局に1回、駒を動かさず1手を使います。王手中は使用できません。
              </p>
              <div className="between">
                <em>神力 {g.energy[me]} / 10</em>
                <small>
                  自分 {g.used?.[me] ? "使用済" : "未使用"} ・ 相手{" "}
                  {g.used?.[opp] ? "使用済" : "未使用"}
                </small>
              </div>
              {g.spells && (
                <p>
                  相手の神術「{orders[g.spells[opp]].name}」<br />
                  {orders[g.spells[opp]].desc}
                </p>
              )}
              {orders.map((o, id) => {
                if (g.spells && id !== g.spells[me]) return null;
                const option = moves.find((x) => x.order === id);
                const reason = !mine
                  ? "相手の手番"
                  : warn
                    ? "王手中"
                    : unavailable(g, id);
                return (
                  <button
                    key={id}
                    className="row ritual"
                    disabled={!mine || !option}
                    onClick={() => {
                      if (option) {
                        reset();
                        show("");
                        prompt([option]);
                      }
                    }}
                  >
                    <div>
                      <strong>
                        {o.rank}　{o.name}
                      </strong>
                      <small>{o.desc}</small>
                    </div>
                    <em>
                      ✦ {o.cost}
                      <small>{reason || "選択"}</small>
                    </em>
                  </button>
                );
              })}
            </>
          )}
          {modal === "log" && list}
          {modal === "options" && (
            <>
              {playing && !puzzle && !m.online && m.story === undefined && (
                <Pick
                  title="難易度"
                  options={levels.map((x, i) => "Lv." + (i + 1) + " " + x)}
                  value={c.level - 1}
                  set={(i) => change({ ...m, config: { ...c, level: i + 1 } })}
                />
              )}
              <Toggle
                name="通常着手を確認"
                value={prefs.confirm}
                set={(v) => adjust({ confirm: v })}
              />
              <Toggle
                name="軽量モード"
                value={prefs.light}
                set={(v) => adjust({ light: v })}
              />
              <label>
                音量
                <input
                  type="range"
                  value={prefs.volume}
                  onChange={(e) => adjust({ volume: +e.target.value })}
                />
              </label>
              {m.online && !review && (
                <>
                  <h3>対戦相手への対応</h3>
                  <button
                    className="secondary"
                    onClick={() => protect("block")}
                  >
                    今後の対戦をブロック
                  </button>
                  <label>
                    通報を記録
                    <select value="" onChange={(e) => protect(e.target.value)}>
                      <option value="" disabled>
                        理由を選ぶ
                      </option>
                      <option value="stall">放置・遅延</option>
                      <option value="abuse">不正の疑い</option>
                      <option value="other">その他</option>
                    </select>
                  </label>
                  <p>{safetyMsg}</p>
                </>
              )}
            </>
          )}
          {modal === "skills" && (
            <>
              <p>
                自分の駒を取られると神力が増えます。✦
                のマスをタップすると発動を確認できます。
              </p>
              {[me, opp].map((s) => (
                <div key={s}>
                  <h3>
                    {s === me ? "あなた" : "相手"} ・ 神力 {g.energy[s]}
                  </h3>
                  {!g.b.some((p) => p?.s === s && p.a !== undefined) && (
                    <p>盤上に神駒はありません。</p>
                  )}
                  {g.b.map((p, i) =>
                    p?.s === s && p.a !== undefined ? (
                      <button
                        className="row"
                        key={i}
                        onClick={() => {
                          reset();
                          select(i);
                          show("");
                        }}
                      >
                        <div>
                          {coord(i)}　{skills[p.a].name}
                          <small>
                            {skills[p.a].desc} ・ 消費 {skills[p.a].power}
                          </small>
                        </div>
                        <em>
                          {p.id === g.shield
                            ? "防御中"
                            : p.p || p.spent
                              ? "終了"
                              : readySkills.has(p.id)
                                ? "発動可"
                                : g.energy[s] < skills[p.a].power
                                  ? "あと" + (skills[p.a].power - g.energy[s])
                                  : s === me && mine
                                    ? "対象なし"
                                    : "未使用"}
                        </em>
                      </button>
                    ) : null,
                  )}
                </div>
              ))}
            </>
          )}
          {playing && modal === "declare" && declare(g) && (
            <button className="primary" onClick={() => finish(true)}>
              {declare(g)?.winner === null ? "引き分け" : "勝利"}を宣言
            </button>
          )}
          {playing && modal === "resign" && (
            <button className="primary" onClick={() => finish()}>
              投了する
            </button>
          )}
          {modal === "exit" && (
            <>
              <p>
                {m.online
                  ? "対局室から再接続できます。時間は進みます。"
                  : "この端末で再開できます。持ち時間は進みます。"}
              </p>
              <button className="secondary" onClick={exit}>
                ホームに戻る
              </button>
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
