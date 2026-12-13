# 神駒大戦 SHIN-KOMA
スマホ・PC向け日本語将棋RPG。正式公開版ではNPC対戦、ストーリー、逆転チャレンジを遊べます。オンライン対戦は工事中です。[ゲームを開く](https://shin-koma.tkynakayama0915.workers.dev/)。[全10神術の早見表](docs/abilities.md)、[旧版の品質レビューと117件の課題](docs/qa/AUDIT.md)、[編集用課題表](docs/qa/issues.xlsx) を用意しました。旧版の評価と運用手順は [開発報告](docs/REPORT.md)、各段階の完了条件は [工程表](docs/PLAN.md) にあります。

[Cloudflare Workersへの移植、GitHub非公開登録、Supabaseの初期設定](docs/cloudflare.md)

## すぐに試す
Node.js 24.22.3、npm 11 で確認。プロジェクト直下で実行します。ゲスト起動には環境変数不要です。

```sh
npm ci
npm run build
npm start
```

http://localhost:3000/ を開きます。開発時は `npm run dev` でも起動できます。PWA は配信用ビルドと HTTPS または localhost が必要です。

- 「相手をえらぶ」で棋士・難易度・ルールを選びます。通常将棋では神術なし。どちらのルールでも駒の動きは普通の将棋と同じで、デッキで見た目を変えられます。
- 「神術バトル」では対局前に神術を１つ選択。NPC８人にもそれぞれ固有の神術があります。１人１局１回、１手を消費。王手中は使えません。時間延長は時間制のみ。神力は通常２で開始し、駒を初めて取られたときに増えます。
- すぐに試すには「リンと練習」で「月蝕」を選び、初手に「神術」から発動します。「逆転チャレンジ」では通常の動きで相手の駒を取る練習ができます。
- 現行ルールは2.0です。旧神駒対局は再生専用で、過去の記録用に旧能力の定義を保持しています。オンライン対戦は工事中です。
## Supabase の接続
稼働中の他ゲームから切り離された検証用プロジェクトを用意してください。マイグレーションはプロジェクト作成・契約・外部DB変更を自動実行しません。

1. 同名オブジェクトが存在しないことを確認し、SQLエディタで `supabase/migrations/202612120001_shinkoma.sql`、`supabase/migrations/202612120002_sk_skills.sql`、`supabase/migrations/202612120003_sk_catalog.sql` を順に一度ずつ実行します。トランザクション内で専用の sk_ テーブル、RLS、初回付与関数、レート確定トリガーを作成します。標準の supabase_realtime publication がある場合に sk_rooms を追加します。
2. Auth のメール・パスワード認証とメール確認、Site URL、リダイレクト先を検証用オリジンに限定します。Realtime の対象が sk_rooms に限られることを確認してください。
3. `.env.example` を `.env.local` にコピーし、NEXT_PUBLIC_SUPABASE_URL、NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY、SUPABASE_SERVICE_ROLE_KEY を設定して再ビルドします。最後の値はサーバー専用です。3項目の一部だけの設定ではAPIは処理を拒否します。
4. プロフィールから新規登録、メール確認後にログインします。初回5種はサーバー側で冪等に配布します。ゲスト設定は初回だけ引き継ぎます。ゲストの棋譜、勝敗、所持情報、達成結果をサーバー報酬に変換する経路はありません。
5. 別アカウント2名で同時対局、他端末からの同一IDでの復元、第三者での購読拒否、Refresh Token更新、ブロック済み相手の拒否、同一課題再送、レート確定、バックアップ復旧を確認してください。実サービスでは未検証です。Storageは未使用で、素材は静的WebPです。

## 検証コマンド
```sh
npm run check
npm test
# npm start を別端末で起動後に実行
npm run e2e
node --import tsx tests/levels.ts
npm run sim -- 1000 160 run.ndjson 1234 500
node tests/stats.mjs run.ndjson
npm run sim -- 36 320 extra.ndjson 888 600
```

PlaywrightはLinuxの /usr/bin/chromium を使用します。他の環境では CHROMIUM_PATH と必要に応じ BASE_URL を設定します。ゲスト用E2Eは隔離したローカルサーバーで実行し、本番に向けないでください。シミュレーション引数は局数、最大ノード数の目安、出力ファイル、乱数の種、最終判定手数です。合法手の数までノード上限を引き上げます。既存ファイルには追記しません。

## 構成
- lib/rules.ts は通常・特殊共通の合法手生成、局面遷移、終局判定です。lib/ai.ts と lib/cpu.worker.ts が端末内探索を担います。
- lib/orders.ts が神術、lib/data.ts が神駒マスター、NPC、デッキ、lib/play.ts が対局・課題の定義です。
- app/ はNext.js App Routerの画面、app/api/game/route.ts がサーバーAPI、lib/store.ts が保存処理です。
- tests/ にVitest、PGlite、Playwright、NPC自動対局を置いています。docs/ の結果は2026年12月12日のこの環境での観測です。
