"use client";
import { useState, useEffect, useRef } from "react";
import {
  Volume2,
  VolumeX,
  Settings,
  BookOpen,
  ChevronRight,
  House,
  Layers3,
  LibraryBig,
  Trophy,
  ScrollText,
  Globe,
  Flame,
  Swords,
  Map,
  Origami,
  Megaphone,
  ChevronLeft,
} from "lucide-react";
import {
  prefs as defaults,
  play,
  read,
  write,
  type Prefs,
} from "../lib/settings";
import {
  createMatch,
  timeout,
  rewards,
  challenges,
  defaults as config,
  type Match,
} from "../lib/play";
import {
  chapters,
  npcs,
  starter,
  decks,
  levels,
  difficulty,
  skills,
  portrait,
  rin,
  yu,
} from "../lib/data";
import { playable } from "../lib/local";
import { Setup } from "./setup";
import { Collection } from "./collection";
import { Battle } from "./battle";
import { Row, Sheet, Tabs, Toggle, Pick } from "./ui";
import { auth, api, type Account } from "../lib/client";
import { useRoom, Ranking, Login } from "./online";
const menu = [
  "ホーム",
  "駒コレクション",
  "デッキ編成",
  "棋譜",
  "ランキング",
  "ミッション",
];
const titles = ["オンライン対戦（工事中）", "ストーリー", "逆転チャレンジ"];
const info = ["現在ご利用いただけません", "神棋皇を目指す旅", "一手で形勢逆転"];
const homeIcons = [House, LibraryBig, Layers3, ScrollText, Trophy, Origami];
const sections = [Globe, Map, Flame];
const initialProfile = {
  rev: 0,
  settings: null,
  pieces: starter.map((skill) => ({ skill, id: "" })),
};
function Help({ done, practice }: { done: () => void; practice?: () => void }) {
  const [step, walk] = useState(0);
  const [part, tab] = useState(0);
  const guide = part % 2 === 0 ? rin : yu;
  const greetings = [
    "まずは私と歩を動かしてみよう！",
    "神力がたまったら、星印を探してみよう。",
    "私のお気に入りは「反逆の歩兵」だよ！",
    "迷ったら、いつでもここに戻ってきてね。",
  ];
  return (
    <>
      <Tabs
        value={part}
        set={tab}
        options={["基本", "神駒", "編成", "用語・ルール"]}
      />
      <div className="mentor">
        <img src={portrait(guide.id, part >= 2)} alt="" />
        <div>
          <strong>{guide.name}</strong>
          <p>{greetings[part]}</p>
        </div>
      </div>
      {part === 0 ? (
        <>
          <h3>一手目を指そう</h3>
          <p>
            自分と相手が交互に1手ずつ指します。次に相手の玉を取れる状態が「王手」。相手に逃げる手も防ぐ手もなくなれば「詰み」で勝ちです。
          </p>
          <div className="mini">
            <button
              aria-label="一歩前へ"
              disabled={step !== 1}
              onClick={() => walk(2)}
            >
              {step === 2 ? "歩" : step === 1 ? "●" : ""}
            </button>
            <button
              aria-label={step === 2 ? "もう一度" : "歩を選ぶ"}
              aria-pressed={step === 1}
              onClick={() => walk(step === 0 ? 1 : 0)}
            >
              {step === 2 ? "↺" : "歩"}
            </button>
          </div>
          <div className="center" role="status">
            {
              ["下の歩をタップ", "上の丸印をタップ", "成功！ ↺ でやり直せます"][
                step
              ]
            }
          </div>
          <p>
            盤の手前があなたの陣地です。歩をタップし、前に出た丸印をタップすると一歩進みます。相手の駒の上に進むと、その駒を取れます。取った駒は「持ち駒」として後で空いたマスに置けます。
          </p>
          <p>
            歩は前へ1マス、香は前へ直進、桂は前に2・横に1マス跳びます。銀は前と斜め、金は斜め後ろ以外の隣、玉は全方向の隣へ。角は斜め、飛は縦横に進みます。
          </p>
        </>
      ) : part === 1 ? (
        <>
          <h3>神力を使って逆転しよう</h3>
          <p>
            たとえば「反逆の歩兵」は神力3で斜め前の敵を取れます。神力2で始めても、味方の歩を1枚取られると3になり、発動のチャンスです。
          </p>
          <p>
            神力は2から始まり、最大10。駒を失うと、歩は1、香・桂は2、銀・金は3、角は4、飛は5回復します。同じ駒からの回復は一局に一度です。
          </p>
          <p>
            光る駒を選び、✦
            のマスで能力を発動。各駒1回、1手を使います。成ると能力は使えず、取られると通常駒になります。特殊能力で直接玉は狙えません。
          </p>
          {practice && (
            <button className="secondary" onClick={practice}>
              反逆の歩兵を試す
            </button>
          )}
        </>
      ) : part === 2 ? (
        <>
          <h3>最大5枚の神駒を選ぼう</h3>
          <p>
            コスト合計10以内、UR以上は1枚まで。選択順に同じ種類の初期位置に入り、歩は中央から配置します。初めてなら「初心者型」がおすすめです。
          </p>
          <p>
            駒コレクションで能力を確認できます。未所持の駒はNPC練習で試せます。対局で失っても所持品は減りません。
          </p>
        </>
      ) : (
        <>
          <h3>対局の決まり</h3>
          <p>
            持ち駒　取った駒です。自分の手番に空いたマスに打てます。同じ筋に自分の成っていない歩が2枚並ぶ二歩や、歩を打ってすぐ詰ませる打ち歩詰めは禁止です。反逆の歩兵の斜め取りでも二歩は禁じ手です。
          </p>
          <p>
            成り　敵陣3段に入る、出る、または中で動くと選べます。歩・香・桂・銀は金の動きに、角・飛は全方向の隣にも進めます。
          </p>
          <p>
            王手　次に玉を取られる状態。必ず解消します。防ぐ手がないと詰みです。
          </p>
          <p>
            千日手は同一局面4回で引き分け。連続王手側は負け。500手以降の王手のない局面は持将棋。入玉宣言は敵陣の玉と他10枚以上、王手なしで、敵陣と持ち駒の合計31点以上で勝ち、24〜30点で引き分け。飛角5点、玉0点、他1点。時間は切れ負け。神駒は独自ルールです。
          </p>
        </>
      )}
      <button
        className="primary"
        onClick={() => (part < 3 ? tab(part + 1) : done())}
      >
        {part < 3 ? "次へ" : "わかった"}
        <ChevronRight />
      </button>
    </>
  );
}
export default function Game() {
  const [prefs, setPrefs] = useState(defaults),
    [ready, init] = useState(false),
    [panel, open] = useState(""),
    [guide, help] = useState(false),
    [match, setMatch] = useState<Match>(),
    [resume, save] = useState<Match>(),
    [records, log] = useState<Match[]>([]),
    [review, watch] = useState(false);
  const [profile, account] = useState<Account>(initialProfile),
    [user, identify] = useState(""),
    [sync, msg] = useState(""),
    [progress, mark] = useState<Record<string, number>>({}),
    [chapter, pick] = useState(-1),
    [level, lv] = useState(1),
    [first, intro] = useState(true);
  const [replacement, replace] = useState<{
    puzzle?: number;
    story?: number;
  }>();
  const [warning, report] = useState("");
  const [recordSaved, recordStatus] = useState(true);
  const [rewardStatus, rewardMessage] = useState("");
  const sessionUser = useRef(""),
    rewardFor = useRef(""),
    dirty = useRef(false),
    revision = useRef(0);
  const previousVolume = useRef(45);
  const c = prefs.config;
  function adjust(v: Partial<Prefs>) {
    dirty.current = true;
    setPrefs((old) => ({ ...old, ...v }));
  }
  function route(name: string) {
    open(name);
    pick(-1);
  }
  function historyOf(m: Match) {
    const next = [m, ...records.filter((x) => x.id !== m.id)].slice(0, 60);
    recordStatus(write("records" + user, next));
    log(next);
  }
  function resumeMatch(r: Match) {
    open("");
    watch(false);
    const expired = timeout(r);
    if (expired) change(expired);
    else setMatch(r);
  }
  function change(m: Match) {
    if (review && match?.id === m.id) return;
    rewardFor.current = m.id;
    rewardMessage("");

    setMatch(m);
    if (!m.online) {
      save(m.result ? undefined : m);
      write("active" + user, m.result ? null : m);
    }
    if (m.result) {
      historyOf(m);
      if (
        m.result.winner === m.player &&
        (m.puzzle !== undefined || m.story !== undefined)
      ) {
        if (
          m.puzzle !== undefined &&
          user &&
          rewards[m.puzzle] !== undefined &&
          !profile.pieces.some((p) => p.skill === rewards[m.puzzle!])
        ) {
          const reward = skills[rewards[m.puzzle]!].name;
          rewardMessage("正解を確認中…");
          api<Account["pieces"]>(
            "solve",
            {
              puzzle: m.puzzle,
              move: m.moves[0],
            },
            user,
          )
            .then((pieces) => {
              if (sessionUser.current !== user) return;
              account((old) => ({
                ...old,
                pieces:
                  pieces.length >= old.pieces.length ? pieces : old.pieces,
              }));
              if (rewardFor.current === m.id)
                rewardMessage(reward + "を獲得！");
            })
            .catch(() => {
              if (rewardFor.current === m.id)
                rewardMessage(
                  "駒を受け取れませんでした。再挑戦で受け取れます。",
                );
            });
        }
        const id = m.puzzle !== undefined ? "q" + m.puzzle : "s" + m.story;
        const p = {
          ...progress,
          [id]: Math.max(progress[id] || 0, m.config.level),
        };
        write("progress" + user, p);
        mark(p);
      }
    }
  }
  const online = useRoom((m) => {
    open("");
    watch(false);
    change(m);
  });
  useEffect(() => {
    function notify(e: Event) {
      report((e as CustomEvent<string>).detail);
    }
    window.addEventListener("sk-storage", notify);
    const guest = read("guest", { ...initialProfile });
    if (!guest.pieces[0].id) {
      guest.pieces = guest.pieces.map((p) => ({
        ...p,
        id: crypto.randomUUID(),
      }));
      write("guest", guest);
    }
    account(guest);
    setPrefs(read("prefs", defaults));
    save(read("active", undefined));
    log(read("records", []));
    mark(read("progress", {}));
    intro(!read("intro", false));
    if (new URLSearchParams(location.search).has("room")) open(titles[0]);
    init(true);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          reg.active?.postMessage(
            performance.getEntriesByType("resource").map((r) => r.name),
          );
        })
        .catch(() => {});
    let live = true;
    const sub = auth?.auth.onAuthStateChange((event, session) => {
      if (!live) return;
      if (
        event === "SIGNED_OUT" ||
        (session &&
          sessionUser.current &&
          sessionUser.current !== session.user.id)
      ) {
        sessionUser.current = "";
        write("room", "");
        location.reload();
        return;
      }
      if (!session || sessionUser.current === session.user.id) return;
      const uid = session.user.id;
      sessionUser.current = uid;
      setTimeout(async () => {
        if (!live || sessionUser.current !== uid) return;
        try {
          const profile = await api<Account>("account", {}, uid);
          if (!live || sessionUser.current !== uid) return;
          // A guest game opened during slow session restoration stays under its guest key.
          setMatch(undefined);
          watch(false);
          replace(undefined);
          revision.current = profile.rev;
          account(profile);
          identify(uid);
          const synced = profile.records || [];
          const merged = [
            ...synced,
            ...read<Match[]>("records" + uid, []).filter(
              (m) => !synced.some((x) => x.id === m.id),
            ),
          ]
            .sort((a, b) => b.stamp - a.stamp)
            .slice(0, 60);
          log(merged);
          write("records" + uid, merged);
          const local = read<Record<string, number>>("progress" + uid, {});
          for (const p of profile.pieces)
            if (p.source === "challenge" && rewards.includes(p.skill))
              local["q" + rewards.indexOf(p.skill)] = 1;
          mark(local);
          save(read("active" + uid, undefined));
          write("room", profile.active || "");
          dirty.current = !profile.settings;
          setPrefs((v) => profile.settings ?? { ...v });
          msg("同期済み");
        } catch {
          if (!live || sessionUser.current !== uid) return;
          sessionUser.current = "";
          msg("同期できません。接続設定を確認してください。");
        }
      }, 0);
    });
    return () => {
      live = false;
      sessionUser.current = "";
      window.removeEventListener("sk-storage", notify);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!ready) return;
    if (!user) {
      write("prefs", prefs);
      return;
    }
    if (!dirty.current) return;
    msg("保存中…");
    const t = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        try {
          const r = await api<{ rev: number }>(
            "save",
            {
              settings: prefs,
              rev: revision.current,
            },
            user,
          );
          if (sessionUser.current !== user) return;
          revision.current = r.rev;
          msg("同期済み");
        } catch {
          if (sessionUser.current !== user) return;
          const notice = "同期失敗。設定は他の端末に反映されていません。";
          msg(notice);
          report(notice);
        }
      });
    }, 500);
    return () => clearTimeout(t);
  }, [ready, prefs, user]);
  const newGame = (puzzle?: number, story?: number) => {
    if (resume && !replacement) {
      replace({ puzzle, story });
      return;
    }
    replace(undefined);
    const options =
      puzzle !== undefined
        ? { ...config, npc: puzzle % 2 === 0 ? rin.id : yu.id, level: 1 }
        : story !== undefined
          ? {
              ...config,
              npc: story,
              level,
              hints: false,
              undo: false,
              deck: c.deck,
            }
          : c;
    const deck =
      options.deck < 3 ? prefs.decks[options.deck] : decks[options.deck - 3];
    watch(false);
    change(createMatch(options, deck, puzzle, story));
    open("");
    help(false);
    play(prefs.volume);
  };
  const done = () => {
    intro(false);
    write("intro", true);
    help(false);
  };
  const record = resume;
  const battles = records.filter((r) => r.puzzle === undefined);
  const wins = battles.filter((r) => r.result?.winner === r.player).length;
  const cleared = Object.keys(progress).filter((x) => x.startsWith("q")).length;
  const active =
    online.room?.match.online && match?.online ? online.room : null;
  return (
    <>
      {match ? (
        <Battle
          key={match.id}
          game={match}
          change={change}
          recordSaved={recordSaved}
          rewardStatus={rewardStatus}
          next={
            match.puzzle !== undefined && match.puzzle < challenges.length - 1
              ? () => newGame(match.puzzle! + 1)
              : match.story !== undefined && match.story < chapters.length - 1
                ? () => {
                    setMatch(undefined);
                    pick(match.story! + 1);
                    lv(difficulty[match.story! + 1]);
                    open(titles[1]);
                  }
                : undefined
          }
          prefs={prefs}
          adjust={adjust}
          exit={() => {
            online.leave();
            setMatch(undefined);
            if (review) route(menu[3]);
            watch(false);
          }}
          rematch={() => {
            if (match.story !== undefined) lv(match.config.level);
            change({
              ...match,
              id: crypto.randomUUID(),
              moves: [],
              clockHistory: match.config.time ? [] : undefined,
              result: undefined,
              clocks: [match.config.time * 60000, match.config.time * 60000],
              stamp: Date.now(),
            });
          }}
          review={review}
          send={online.send}
          safety={online.safety}
          network={online.error}
          offset={active ? online.offset : 0}
          guide={() => help(true)}
        />
      ) : (
        <div className="home">
          <header className="mast">
            <div className="wrap">
              <button className="brand" onClick={() => open("")}>
                <img alt="" src="/crest.svg" />
                <div>
                  神駒大戦<small>SHIN-KOMA</small>
                </div>
              </button>
              <div className="tools">
                <button onClick={() => help(true)} aria-label="遊び方">
                  <BookOpen />
                  <span>遊び方</span>
                </button>
                <button
                  aria-label="効果音"
                  onClick={() => {
                    if (prefs.volume) previousVolume.current = prefs.volume;
                    const v = prefs.volume ? 0 : previousVolume.current;
                    adjust({ volume: v });
                    play(v);
                  }}
                >
                  {prefs.volume ? <Volume2 /> : <VolumeX />}
                </button>
                <button aria-label="設定" onClick={() => open("設定")}>
                  <Settings />
                </button>
                <button
                  className="profile"
                  aria-label="プロフィール"
                  onClick={() => open("プロフィール")}
                >
                  <img src="/cast/fox.webp" alt="" />
                  <div>
                    <small>見習い棋士</small>
                    {user ? "棋士 " + user.slice(0, 4) : "ゲスト"}
                  </div>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </header>
          <main className="wrap lobby">
            <section className="hero frame">
              <div className="copy">
                <div className="kicker">
                  <Swords />
                  ひとりで遊ぶ
                </div>
                <h1>NPC対戦</h1>
                <p>リンとユウや、六人の棋士に挑もう。</p>
                <button className="start" onClick={() => route("NPC対戦")}>
                  <span>対戦を始める</span>
                  <ChevronRight />
                </button>
              </div>
              <button
                className="character"
                aria-label="リンとユウの遊び方ガイド"
                onClick={() => help(true)}
              >
                <small>案内役</small>リンとユウ
              </button>
            </section>
            <div className="modes">
              {titles.map((title, i) => {
                const Icon = sections[i];
                return (
                  <button
                    className={"mode frame mode" + i}
                    key={i}
                    onClick={() => route(title)}
                  >
                    <Icon />
                    <h2>{title}</h2>
                    <span>{info[i]}</span>
                    <ChevronRight className="arrow" />
                  </button>
                );
              })}
            </div>
            {record ? (
              <button
                className="news"
                onClick={() => {
                  watch(false);
                  resumeMatch(record);
                }}
              >
                <Swords />
                <b>対局再開</b>
                <span>{record.moves.length}手目　保存した対局に戻る</span>
                <ChevronRight />
              </button>
            ) : (
              <button className="news" onClick={() => help(true)}>
                <Megaphone />
                <b>{first ? "遊び方" : "お知らせ"}</b>
                <span>
                  {first
                    ? "まずは駒をタップ。動けるマスに丸印がつきます。"
                    : "神駒の力を試そう！ 逆転チャレンジ全35問を収録"}
                </span>
                <ChevronRight />
              </button>
            )}
          </main>
          <footer>
            <nav className="wrap">
              {menu.map((name, i) => {
                const Icon = homeIcons[i];
                return (
                  <button
                    className={i === 0 ? "current" : ""}
                    key={name}
                    onClick={() => route(i === 0 ? "" : name)}
                  >
                    <Icon />
                    {name}
                  </button>
                );
              })}
            </nav>
          </footer>
        </div>
      )}
      {panel && (
        <Sheet
          title={panel}
          close={() => {
            open("");
            online.leave();
          }}
        >
          {panel === "NPC対戦" && (
            <>
              {record && (
                <Row
                  title="中断した対局を再開"
                  sub={
                    record.moves.length +
                    "手目 ・ " +
                    (record.config.time ? "持ち時間は進行中" : "時間制限なし")
                  }
                  action={() => {
                    resumeMatch(record);
                    open("");
                  }}
                />
              )}
              <Setup
                c={c}
                set={(config) => adjust({ config })}
                start={() => newGame()}
              />
            </>
          )}
          {panel === titles[0] && (
            <p>
              オンライン対戦は工事中のため、現在ご利用いただけません。NPC対戦は引き続き遊べます。
            </p>
          )}
          {panel === titles[1] &&
            (chapter === -1 ? (
              <>
                <div className="land" />
                <p>
                  神の力を宿す駒を追い、六つの地を巡る旅へ。練習版では全章に挑戦できます。
                </p>
                {chapters.map((x, i) => (
                  <Row
                    key={i}
                    title={"第" + (i + 1) + "章　" + x[4]}
                    sub={x[0] + "　推奨 Lv." + difficulty[i]}
                    pic={portrait(i)}
                    side={progress["s" + i] ? "★ Lv." + progress["s" + i] : ""}
                    action={() => {
                      pick(i);
                      lv(difficulty[i]);
                    }}
                  />
                ))}
              </>
            ) : (
              <>
                <button className="textlink" onClick={() => pick(-1)}>
                  <ChevronLeft />
                  章一覧
                </button>
                <div className="story">
                  <img src={portrait(chapter)} alt="" />
                  <h2>{chapters[chapter][4]}</h2>
                  <p>{chapters[chapter][5]}</p>
                  <em>
                    {chapters[chapter][0]}「{chapters[chapter][2]}」
                  </em>
                  <p>攻略の鍵　{chapters[chapter][3]}</p>
                </div>
                <Pick
                  title="難易度"
                  options={levels.map((x, i) => "Lv." + (i + 1) + " " + x)}
                  value={level - 1}
                  set={lv}
                />
                <button
                  className="primary"
                  onClick={() => newGame(undefined, chapter)}
                >
                  挑戦する
                </button>
                <small>練習版 ・ ヒントと待ったなし ・ 報酬なし</small>
              </>
            ))}
          {panel === titles[2] && (
            <>
              <h3>
                特殊能力の練習場　{cleared} / {challenges.length}
              </h3>
              <p>
                神力を使い、1手で課題を達成しよう。
                {user
                  ? "報酬のある問題では初回正解で右の駒を獲得。"
                  : "ゲスト練習は報酬なし。"}
              </p>
              {challenges.map((q, i) => (
                <Row
                  key={i}
                  title={String(i + 1).padStart(2, "0") + "　" + q.title}
                  sub={
                    skills[q.a].name +
                    " ・ " +
                    ["初級", "中級", "上級"][Math.min(2, Math.floor(i / 4))]
                  }
                  side={
                    user && rewards[i] !== undefined
                      ? profile.pieces.some((p) => p.skill === rewards[i])
                        ? "獲得済み"
                        : skills[rewards[i]!].name
                      : progress["q" + i]
                        ? "達成"
                        : user
                          ? "練習"
                          : ""
                  }
                  action={() => newGame(i)}
                />
              ))}
            </>
          )}
          {(panel === menu[1] || panel === menu[2]) && (
            <Collection
              edit={panel === menu[2]}
              prefs={prefs}
              update={adjust}
              trySkill={(i) => newGame(i)}
              owned={profile.pieces}
            />
          )}
          {panel === menu[3] && (
            <>
              <p>
                {user
                  ? "端末の棋譜とサーバーの直近の対人戦を合わせて最大60局表示します。"
                  : "この端末に終局した直近60局を保存します。"}
              </p>
              {!records.length && (
                <Row
                  title="まだ棋譜がありません"
                  sub="NPCと対局する"
                  action={() => route("NPC対戦")}
                />
              )}
              {records.map((r) => (
                <Row
                  key={r.id}
                  title={
                    (r.online
                      ? "対人戦"
                      : r.puzzle !== undefined
                        ? "課題 " + (r.puzzle + 1)
                        : npcs[r.config.npc].name + " Lv." + r.config.level) +
                    "　" +
                    (r.base.magic ? "神駒" : "通常")
                  }
                  side={
                    r.result?.winner === null
                      ? "引分"
                      : r.result?.winner === r.player
                        ? "勝利"
                        : "敗北"
                  }
                  sub={
                    new Date(r.stamp).toLocaleDateString("ja-JP") +
                    "　" +
                    r.moves.length +
                    "手　" +
                    r.result?.reason
                  }
                  action={() => {
                    open("");
                    if (!playable(r)) {
                      report("棋譜の手順が壊れているため再生できません。");
                      return;
                    }
                    setMatch(r);
                    watch(true);
                  }}
                />
              ))}
            </>
          )}
          {panel === menu[4] && <Ranking />}
          {panel === menu[5] && (
            <>
              <h3>修行の道</h3>
              <p>端末内の練習目標です。アイテムの付与はありません。</p>
              {[
                [
                  "棋士と一局",
                  "NPC対戦",
                  +!!records.find((x) => !x.online && x.puzzle === undefined),
                  1,
                ],
                ["逆転の一手", titles[2], cleared, challenges.length],
                [
                  "六つの地を制覇",
                  titles[1],
                  Object.keys(progress).length - cleared,
                  6,
                ],
              ].map(([goal, name, total, num]) => (
                <Row
                  key={goal}
                  title={String(goal)}
                  side={total + " / " + num}
                  sub={String(name)}
                  action={() => route(String(name))}
                />
              ))}
            </>
          )}
          {panel === "設定" && (
            <>
              <label>
                効果音 {prefs.volume}%
                <input
                  type="range"
                  value={prefs.volume}
                  onChange={(e) => adjust({ volume: +e.target.value })}
                  onPointerUp={() => play(prefs.volume)}
                />
              </label>
              <Toggle
                name="軽量モード（演出なし）"
                value={prefs.light}
                set={(light) => adjust({ light })}
              />
              <Toggle
                name="通常着手を確認"
                value={prefs.confirm}
                set={(confirm) => adjust({ confirm })}
              />
              <Row title="遊び方・用語辞典" action={() => help(true)} />
              <Row
                title="アカウントと保存"
                sub={sync || "端末に保存"}
                action={() => open("プロフィール")}
              />
              <p>ショップ ・ 準備中</p>
              <small>神駒大戦　Ver. 0.4.0</small>
            </>
          )}
          {panel === "プロフィール" && (
            <>
              <div className="story">
                <img src="/cast/fox.webp" alt="" />
                <h3>見習い棋士 ・ {user ? "登録済み" : "ゲスト"}</h3>
                <p>
                  対局　{battles.length}局 / {wins}勝（課題を除く）　神駒{" "}
                  {profile.pieces.length}種
                </p>
              </div>
              <Login user={user} sync={sync} />
            </>
          )}
        </Sheet>
      )}
      {warning && (
        <div className="warningBar" role="alert">
          {warning}
          <button onClick={() => report("")}>閉じる</button>
        </div>
      )}
      {replacement && (
        <Sheet
          title="中断局を置き換えますか？"
          close={() => replace(undefined)}
        >
          <p>
            {resume?.moves.length}
            手目の中断局があります。新しく始めると、この局は再開できなくなります。
          </p>
          <button
            className="primary"
            onClick={() => {
              replace(undefined);
              if (resume) resumeMatch(resume);
            }}
          >
            中断局を再開
          </button>
          <button
            className="secondary"
            onClick={() => newGame(replacement.puzzle, replacement.story)}
          >
            中断局を置き換えて開始
          </button>
        </Sheet>
      )}
      {guide && (
        <Sheet title="はじめての神駒大戦" close={done}>
          <Help
            done={done}
            practice={
              match
                ? undefined
                : () => {
                    done();
                    newGame(0);
                  }
            }
          />
        </Sheet>
      )}
    </>
  );
}
