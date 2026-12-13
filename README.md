# 神駒大戦 SHIN-KOMA
スマホ・PC向け日本語将棋RPG。正式公開版ではNPC対戦、ストーリー、逆転チャレンジを遊べます。オンライン対戦は工事中です。[ゲームを開く](https://shin-koma.tkynakayama0915.workers.dev/)。[全45能力の早見表](docs/abilities.md)、[旧版の品質レビューと117件の課題](docs/qa/AUDIT.md)、[編集用課題表](docs/qa/issues.xlsx) を用意しました。旧版の評価と運用手順は [開発報告](docs/REPORT.md)、各段階の完了条件は [工程表](docs/PLAN.md) にあります。

[Cloudflare Workersへの移植、GitHub非公開登録、Supabaseの初期設定](docs/cloudflare.md)

## すぐに試す
Node.js 24.22.3、npm 11 で確認。プロジェクト直下で実行します。ゲスト起動には環境変数不要です。

```sh
npm ci
npm run build
npm start
```

http://localhost:3000/ を開きます。開発時は `npm run dev` でも起動できます。PWA は配信用ビルドと HTTPS または localhost が必要です。

- 「対戦を始める」から対戦相手、ルール、強さを選択。初回はリン Lv.2 が選ばれ、次からは前回の選択を引き継ぎます。ユウは Lv.4 が推奨です。練習で早く能力を試すには「練習・ハンディキャップ設定」の初期神力を「自分 +8」に変更します。
- まず能力を体験するなら「逆転チャレンジ」→「歩で飛車を奪え」。5五の歩を選び、6四の飛車をタップして発動を確定します。
- 駒の移動は丸印、特殊能力は星印です。相手の神駒をタップすると能力を読めます。デッキは選択順に自動配置されます。貸し駒はNPC練習専用です。
- 対人戦は同じサーバーに接続した別ブラウザか別プロフィールで試せます。フレンド対戦でルームを作成し、2人目はURLか番号で参加します。ブラウザ更新後は「オンライン対戦」→「対局室に戻る」。同じブラウザ内の複数タブは同じ棋士です。本人専用CloudプレビューのURLだけでは第三者にアクセス権が付与されません。
- ゲスト対局室は単一のNodeサーバー内の専用SQLiteに保存されます。参加資格はHttpOnly Cookieで確認します。水平分散や公開運営には不向きです。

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
- lib/data.ts が神駒マスター、NPC、デッキ、lib/play.ts が対局・課題の定義です。
- app/ はNext.js App Routerの画面、app/api/game/route.ts がサーバーAPI、lib/store.ts が保存処理です。
- tests/ にVitest、PGlite、Playwright、NPC自動対局を置いています。docs/ の結果は2026年12月12日のこの環境での観測です。
