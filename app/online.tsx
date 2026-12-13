import { useState, useEffect, useRef } from "react";
import { auth, api, ApiError, type RoomView } from "../lib/client";
import type { Match } from "../lib/play";
import { read, write, type Prefs } from "../lib/settings";
import type { Move } from "../lib/rules";
import { Pick, Tabs, Row } from "./ui";
import {matchVersion as version} from "../lib/orders";
import { starter, deckError } from "../lib/data";
export function useRoom(onMatch: (m: Match) => void) {
  const [room, set] = useState<RoomView>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [offset, diff] = useState(0);
  const ref = useRef<RoomView | undefined>(undefined),
    pending = useRef(false),
    generation = useRef(0),
    callback = useRef(onMatch);
  callback.current = onMatch;
  function accept(v: RoomView) {
    fail("");
    diff(v.now - Date.now());
    if (ref.current && v.rev <= ref.current.rev && v.code === ref.current.code)
      return;
    ref.current = v;
    set(v);
    write("room", v.match.result ? "" : v.code);
    if (!v.waiting) callback.current(v.match);
  }
  function cancelWaiting(code: string) {
    void api("cancel", { code })
      .then(() => {
        if (read<string>("room", "") === code) write("room", "");
      })
      .catch(() => {
        /* A join may have won the race. Keep the recovery code. */
      });
  }
  function expired(e: unknown, code?: string) {
    if (!(e instanceof ApiError) || ![404, 401].includes(e.status))
      return false;
    if (code && read<string>("room", "") === code && e.status === 404)
      write("room", "");
    return true;
  }
  async function request(
    action: string,
    data: { code?: string; [key: string]: unknown },
  ) {
    if (pending.current) return;
    pending.current = true;
    const gen = generation.current;
    lock(true);
    try {
      const v = await api<RoomView>(action, data).catch((e) => {
        // Retry only an idempotent submission. Never create a second room.
        if (
          gen === generation.current &&
          action === "play" &&
          e instanceof ApiError &&
          !e.status &&
          navigator.onLine
        )
          return api<RoomView>(action, data);
        throw e;
      });
      if (gen === generation.current) accept(v);
      else if (v.waiting) cancelWaiting(v.code);
      else if (!v.match.result && !ref.current) write("room", v.code);
    } catch (e) {
      if (gen === generation.current) {
        if (action === "read") expired(e, data.code);
        fail((e as Error).message);
      }
    } finally {
      if (gen === generation.current) {
        lock(false);
        pending.current = false;
      }
    }
  }
  function leave() {
    if (ref.current?.waiting) cancelWaiting(ref.current.code);
    generation.current++;
    pending.current = false;
    lock(false);
    ref.current = undefined;
    set(undefined);
    fail("");
  }
  const code = room?.code,
    waiting = room?.waiting,
    finished = !!room?.match.result;
  useEffect(() => {
    if (!code || finished) return;
    let live = true,
      fetching = false,
      failures = 0,
      terminal = false,
      scheduled = false;
    const gen = generation.current;
    let timer: ReturnType<typeof setTimeout>;
    const valid = () => live && !terminal && generation.current === gen;
    const refresh = async () => {
      if (!valid() || document.hidden) return;
      if (fetching) {
        scheduled = true;
        return;
      }
      fetching = true;
      try {
        const v = await api<RoomView>("read", { code, rev: ref.current?.rev });
        if (!valid()) return;
        failures = 0;
        if (v.match) accept(v);
        else {
          fail("");
          diff(v.now - Date.now());
        }
      } catch (e) {
        if (!valid()) return;
        if (expired(e, code)) {
          terminal = true;
          if (waiting) {
            ref.current = undefined;
            set(undefined);
          }
          fail((e as Error).message);
        } else {
          failures++;
          fail("再接続中…");
        }
      } finally {
        fetching = false;
        clearTimeout(timer);
        if (valid())
          timer = setTimeout(
            refresh,
            scheduled
              ? 100
              : failures
                ? Math.min(30000, 1500 * 2 ** failures)
                : auth
                  ? 12000
                  : waiting
                    ? 2400
                    : 1600,
          );
        scheduled = false;
      }
    };
    const channel = auth
      ?.channel("sk-" + code)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "sk_rooms",
          filter: "code=eq." + code,
        },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });
    timer = setTimeout(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      if (channel) void auth?.removeChannel(channel);
    };
  }, [code, waiting, finished]);
  const send = (move: Move | string) => {
    if (room && !busy)
      void request("play", {
        code: room.code,
        rev: room.rev,
        nonce: crypto.randomUUID(),
        move,
      });
  };
  const safety = async (reason: string) => {
    if (room) await api("safety", { code: room.code, reason });
  };
  return { room, request, send, leave, error, offset, busy, safety };
}
function ServerStatus() {
  const [attempt, retry] = useState(0);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let live = true;
    setMessage("");
    api<{ready:boolean;version:string}>("status")
      .then(data => {
        if (live) setMessage(data.ready && data.version === version
          ? "対局サーバーに接続済み"
          : "ページを再読み込みしてください");
      })
      .catch(error => { if (live) setMessage(error.message); });
    return () => { live = false; };
  }, [attempt]);
  return <div className="between">
    <small role="status">{message || "対局サーバーを確認中…"}</small>
    <button className="textlink" disabled={!message} onClick={() => retry(n=>n+1)}>再確認</button>
  </div>;
}
export function Online({
  net,
  prefs,
  npc,
  account,
  owned,
}: {
  net: ReturnType<typeof useRoom>;
  prefs: Prefs;
  npc: () => void;
  account: boolean;
  owned: number[];
}) {
  const [mode, tab] = useState(0),
    [rule, select] = useState(
      new URLSearchParams(location.search).get("magic") === "0" ? 1 : 0,
    ),
    [time, set] = useState(5),
    [deck, choose] = useState(0),
    [code, type] = useState(
      (new URLSearchParams(location.search).get("room") || "")
        .trim()
        .toUpperCase(),
    ),
    [copied, copy] = useState(false);
  const saved = read("room", ""),
    { room, request, busy, leave } = net;
  const ids = deck ? prefs.decks[deck - 1] : starter;
  const options = { magic: !rule, time, deck: rule ? [] : ids, mode };
  const rented = options.deck.some((i) => !owned.includes(i));
  const invalid = !mode && !!code && !/^[0-9A-F]{12}$/.test(code);
  const link =
    location.origin +
    "/?room=" +
    room?.code +
    "&magic=" +
    Number(room?.match.base.magic);
  return (
    <>
      {!room && <ServerStatus />}
      {room ? (
        <div className="center">
          <h3>対戦相手を待っています…</h3>
          <p>
            {room.match.base.magic ? "神術バトル" : "通常将棋"} ・{" "}
            {room.match.config.time}分 ・ 待機期限{" "}
            {new Date(room.expires).toLocaleTimeString("ja-JP")}
          </p>
          {!room.mode && (
            <>
              <small>ルーム番号</small>
              <h2>{room.code}</h2>
              <input
                aria-label="招待URL"
                value={link}
                readOnly
                onFocus={(e) => e.target.select()}
              />
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    copy(true);
                  } catch {
                    copy(false);
                  }
                }}
              >
                {copied ? "コピーしました" : "招待URLをコピー"}
              </button>
            </>
          )}
          <button className="secondary" onClick={leave}>
            待機を終了
          </button>
        </div>
      ) : (
        <>
          <Tabs
            value={mode}
            set={tab}
            options={["フレンド", "カジュアル", "ランク"]}
          />
          {saved && (
            <Row
              title="対局室に戻る"
              sub={saved}
              action={() => request("read", { code: saved })}
            />
          )}
          {auth && !account ? (
            <p>オンライン対戦にはプロフィールからログインしてください。</p>
          ) : (
            <>
              {!mode && (
                <label>
                  ルーム番号
                  <input
                    maxLength={128}
                    autoCapitalize="characters"
                    placeholder="番号を入力"
                    value={code}
                    onChange={(e) => type(e.target.value.trim().toUpperCase())}
                  />
                </label>
              )}
              <Pick
                title="ルール"
                value={rule}
                set={select}
                options={["神術バトル", "通常将棋"]}
              />
              {!rule && (
                <Pick
                  title="デッキ"
                  value={deck}
                  set={choose}
                  options={["初期配布", "デッキ 1", "デッキ 2", "デッキ 3"]}
                />
              )}
              {rented && (
                <p role="alert">
                  お試しの駒は対人戦で使えません。初期配布か所持駒のデッキを選んでください。
                </p>
              )}
              {invalid && (
                <p role="alert">
                  ルーム番号は半角の英数字12文字（0〜9・A〜F）です。
                </p>
              )}
              {mode === 0 && !code && (
                <Pick
                  title="持ち時間"
                  options={["3分", "5分", "10分", "15分", "30分"]}
                  value={[3, 5, 10, 15, 30].indexOf(time)}
                  set={(i) => set([3, 5, 10, 15, 30][i])}
                />
              )}
              {mode !== 0 && <p>持ち時間5分 ・ 同じルールの相手を探します。</p>}
              {mode === 2 && !account ? (
                <p>ランク戦は Supabase のアカウント連携後に利用できます。</p>
              ) : (
                <button
                  disabled={
                    busy || rented || invalid || !!deckError(options.deck)
                  }
                  className="primary"
                  onClick={() =>
                    request(!mode && code ? "join" : "create", {
                      ...options,
                      time: mode ? 5 : time,
                      code: !mode ? code : "",
                    })
                  }
                >
                  {mode
                    ? "対戦相手を探す"
                    : code
                      ? "ルームに参加"
                      : "ルームを作成"}
                </button>
              )}
              <p>
                神駒は所持駒のみ。招待対局のルールは作成者が決めます。再接続には同じ
                {account ? "アカウント" : "ブラウザ"}が必要です。
              </p>
            </>
          )}
        </>
      )}
      {net.error && <div role="alert">{net.error}</div>}
      <Row title="NPC対戦に切り替える" sub="相手を待たずに練習" action={npc} />
    </>
  );
}
export function Ranking() {
  const [mode, set] = useState(0),
    [rows, list] = useState<{ alias: string; rating: number }[]>([]),
    [err, fail] = useState("");
  useEffect(() => {
    if (!auth) return;
    let live = true;
    list([]);
    fail("読み込み中…");
    api<typeof rows>("rank", { magic: mode === 0 })
      .then((data) => {
        if (live) {
          list(data);
          fail("");
        }
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [mode]);
  if (!auth)
    return (
      <p>対人ランキングは準備中です。ゲスト対局の勝敗は登録されません。</p>
    );
  return (
    <>
      <Tabs value={mode} set={set} options={["神術バトル", "通常将棋"]} />
      <p>対人ランク戦 ・ 上位20名</p>
      {!rows.length && <p>{err || "まだランキングの記録がありません。"}</p>}
      {rows.map(({ alias, rating }, i) => (
        <div className="row" key={i}>
          {i + 1}　棋士 {alias}
          <em>{rating}</em>
        </div>
      ))}
    </>
  );
}
export function Login({ user, sync }: { user: string; sync: string }) {
  const [email, address] = useState(""),
    [password, pw] = useState(""),
    [busy, lock] = useState(false),
    [status, say] = useState("");
  if (!auth)
    return (
      <p>
        ゲスト練習中です。駒・デッキ・棋譜はこのブラウザに保存されます。アカウント同期は準備中です。
      </p>
    );
  const login = async (signup = false) => {
    if (busy) return;
    lock(true);
    say("認証中…");
    try {
      const { error, data } = signup
        ? await auth!.auth.signUp({ email, password })
        : await auth!.auth.signInWithPassword({ email, password });
      say(
        error
          ? "認証できませんでした。入力と確認メールをご確認ください。"
          : data.session
            ? "ログインしました"
            : "確認メールをご確認ください。",
      );
    } catch {
      say("接続できません。通信状態をご確認ください。");
    } finally {
      lock(false);
    }
  };
  return user ? (
    <>
      <p>所持駒・設定・デッキ　{sync}</p>
      <button
        className="secondary"
        onClick={async () => {
          await auth!.auth.signOut();
        }}
      >
        ログアウト
      </button>
    </>
  ) : (
    <>
      <p>登録すると所持駒・設定・デッキを同期します。</p>
      <input
        type="email"
        aria-label="メールアドレス"
        autoComplete="email"
        placeholder="メールアドレス"
        onChange={(e) => address(e.target.value)}
      />
      <input
        type="password"
        aria-label="パスワード"
        autoComplete="current-password"
        placeholder="パスワード"
        onChange={(e) => pw(e.target.value)}
      />
      <button
        className="primary"
        disabled={busy || !email.trim() || !password}
        onClick={() => login()}
      >
        ログイン
      </button>
      <button
        className="secondary"
        disabled={busy || !email.trim() || !password}
        onClick={() => login(true)}
      >
        新規登録
      </button>
      <p>{status || sync}</p>
    </>
  );
}
