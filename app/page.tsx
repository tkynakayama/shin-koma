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
  Flame,
  Swords,
  Map,
  Origami,
  Sparkles,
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
import { Help } from "./guide";
import { SpellPick } from "./spells";
import { matchVersion, selectedSpell } from "../lib/orders";
import { Setup } from "./setup";
import { Collection } from "./collection";
import { Battle } from "./battle";
import { Row, Sheet, Toggle, Pick } from "./ui";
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
const shortMenu = ["ホーム", "駒ずかん", "デッキ", "対局記録", "順位", "お題"];
const heading: Record<string, string> = {
  ...Object.fromEntries(menu.map((name, i) => [name, shortMenu[i]])),
  NPC対戦: "対戦相手をえらぼう",
  [titles[1]]: "わくわくストーリー",
  [titles[2]]: "ひらめき！逆転チャレンジ",
};
const homeIcons = [House, LibraryBig, Layers3, ScrollText, Trophy, Origami];

const initialProfile = {
  rev: 0,
  settings: null,
  pieces: starter.map((skill) => ({ skill, id: "" })),
};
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
  const [quick, chooseQuick] = useState(false);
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
    if (r.version !== matchVersion && r.base.magic) {
      watch(true);
      setMatch(r);
      return;
    }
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
              spell: selectedSpell(c.spell, false),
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
            if (review && match.result) route(menu[3]);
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
                <img alt="" src="/paw.svg" />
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
            <section className="hero">
              <div className="copy">
                <p className="kicker">わくわく将棋バトル</p>
                <h1 aria-label="しんこま！">
                  {Array.from("しんこま！").map((letter) => (
                    <span key={letter}>{letter}</span>
                  ))}
                </h1>
                <p>
                  {record
                    ? record.version !== matchVersion && record.base.magic
                      ? "旧ルール・再生のみ"
                      : record.moves.length + "手目から再開"
                    : "Lv.1 ・ ヒントあり ・ 神力＋3"}
                </p>
                <button
                  className="start"
                  disabled={!ready}
                  onClick={() => {
                    if (record) return resumeMatch(record);
                    chooseQuick(true);
                  }}
                >
                  {record
                    ? record.version !== matchVersion && record.base.magic
                      ? "旧局を見る"
                      : "対局再開"
                    : "リンと練習"}
                  <ChevronRight />
                </button>
                <button className="choose" onClick={() => route("NPC対戦")}>
                  <Swords size={18} />
                  <span>相手をえらぶ</span>
                </button>
              </div>
            </section>
            <div className="modes">
              <button
                className="mode learn"
                aria-label="リンとユウの遊び方ガイド"
                onClick={() => help(true)}
              >
                <img src="/cast/yu-wink.webp" alt="" />
                <div>
                  <h2>あそびかた</h2>
                  <span>
                    {first ? "歩を動かしてみよう！" : "図でわかる駒の動き"}
                  </span>
                </div>
                <BookOpen />
              </button>
              <button
                className="mode storyLink"
                onClick={() => route(titles[1])}
              >
                <img src="/cast/hayate.webp" alt="" />
                <div>
                  <h2>ストーリー</h2>
                  <span>６人の棋士に挑もう</span>
                </div>
                <Map />
              </button>
              <button
                className="mode puzzleLink"
                onClick={() => route(titles[2])}
              >
                <img src="/cast/fox.webp" alt="" />
                <div>
                  <h2>逆転チャレンジ</h2>
                  <span>駒の動きで全35問</span>
                </div>
                <Flame />
              </button>
            </div>
            <button className="coming" onClick={() => route(titles[0])}>
              <Sparkles size={15} />
              {titles[0]}
            </button>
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
                    {shortMenu[i]}
                  </button>
                );
              })}
            </nav>
          </footer>
        </div>
      )}
      {quick && (
        <Sheet title="神術を１つえらぼう" close={() => chooseQuick(false)}>
          <SpellPick
            npc={rin.id}
            value={c.spell}
            set={(spell) => adjust({ config: { ...c, spell } })}
          />
          <button
            className="primary"
            onClick={() => {
              chooseQuick(false);
              if (resume) return resumeMatch(resume);
              watch(false);
              change(
                createMatch(
                  {
                    ...config,
                    level: 1,
                    bonus: 3,
                    fx: c.fx,
                    spell: selectedSpell(c.spell, false),
                  },
                  starter,
                ),
              );
              play(prefs.volume);
            }}
          >
            リンとスタート！
          </button>
        </Sheet>
      )}
      {panel && (
        <Sheet
          title={heading[panel] ?? panel}
          close={() => {
            open("");
            online.leave();
          }}
        >
          {panel === "NPC対戦" && (
            <>
              {record && (
                <Row
                  title={
                    record.version !== matchVersion && record.base.magic
                      ? "旧ルールの対局を見る"
                      : "中断した対局を再開"
                  }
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
                <p>好きな章から遊べるよ！</p>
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
                <SpellPick
                  npc={chapter}
                  value={c.spell}
                  set={(spell) => adjust({ config: { ...c, spell } })}
                />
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
                駒の動きの練習　{cleared} / {challenges.length}
              </h3>
              <p>
                普通の将棋の動きで、相手の駒を取ろう。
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
                    (r.base.magic ? "神術" : "通常")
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
              <h3>チャレンジしよう！</h3>
              <p>端末内の練習目標です。アイテムの付与はありません。</p>
              {[
                [
                  "１回遊ぼう",
                  "NPC対戦",
                  +!!records.find((x) => !x.online && x.puzzle === undefined),
                  1,
                ],
                ["逆転の一手", titles[2], cleared, challenges.length],
                [
                  "全６章をクリア",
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
              <small>しんこま！ 神駒大戦　ルール 2.0</small>
            </>
          )}
          {panel === "プロフィール" && (
            <>
              <div className="story">
                <img src="/cast/fox.webp" alt="" />
                <h3>見習い棋士 ・ {user ? "登録済み" : "ゲスト"}</h3>
                <p>
                  対局　{battles.length}局 / {wins}
                  勝（課題を除く）　コレクション {profile.pieces.length}種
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
        <Sheet title="はじめてのしんこま" close={done}>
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
