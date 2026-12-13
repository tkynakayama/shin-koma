# 本人用の検証手順

Node.js 24 と npm 11 を使用。GitHub、Cloudflare、Supabase は別々に接続します。元の SQLite とブラウザ内の棋譜は自動移行しません。

## GitHub

ZIP の場合は展開した shin-koma ディレクトリ内で次を実行します。既に Git 管理中の場合は最初の3行を省きます。GitHub CLI でログインした本人のアカウントに作成する例です。

```sh
git init -b main
git add .
git commit -m "神駒大戦の初期登録"
gh auth login
gh repo create shin-koma --private --source=. --remote=origin --push
```

既に空の非公開リポジトリを作った場合は末尾のコマンドを `git remote add origin https://github.com/所有者名/shin-koma.git`、`git push -u origin main` に変更します。既存履歴への強制送信はしません。秘密鍵や実データは Git に追加しません。

## Supabase

1. 専用の空の検証プロジェクトで README の3本の SQL を順に実行します。初回限定で添付の shin-koma-setup.sql でも一括適用できます。両方を実行しないでください。既に導入済みのプロジェクトにはバックアップ後、未適用分だけを使います。
2. SQL Editor で `select category, count(*) from public.sk_catalog group by category;` の結果が piece 35件、order 10件になることを確認します。対局中の判定はコードに固定され、カタログ編集だけでは変わりません。
3. メール確認を有効にし Auth の許可 URL に検証先を設定します。検証中は第三者の新規登録を制限してください。本人のテスト用アカウントを作成し、初回ログイン後に sk_profiles と sk_pieces の5駒、再ログイン後にデッキ・お気に入りの復元を確認します。

## Workers

`npm ci` を実行します。プロジェクト直下の .env.local に NEXT_PUBLIC_SUPABASE_URL と NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY（sb_publishable_ で始まるキー）を設定します。ビルド時にゲームに埋め込むため、特権キーは絶対にこの2項目に使わないでください。ローカルの .dev.vars には同じ2項目と SUPABASE_SERVICE_ROLE_KEY を設定します。実際の秘密値をチャットやログに残さないでください。

```sh
npm run cf:build
npm run cf:check
npm run cf:test
npm run cf:dev
```

http://localhost:8787/ で確認します。cf:test は外部通信を模擬します。接続設定なしでも NPC は動きます。対局 API は設定不足時に 503 で停止します。Worker は静的なトップページと /api/game 専用です。ページや API の追加時は prepare.mjs と worker.ts を更新してください。

## 本人限定でのクラウド反映

対象アカウントと同名 Worker の有無を先に確認します。既存サービスを上書きしないでください。新規 Worker の既定設定は workers.dev とプレビュー URL が無効でルートもありません。初回は外部経路なしで登録します。

```sh
npx wrangler login
npx wrangler whoami
npx wrangler deployments list
npm run cf:deploy
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

各値は対話入力します。公開設定2項目の変更時は再ビルドが必要です。本人用 URL を付ける際は専用ホスト名の全パスを Cloudflare Access で本人のメールだけ許可し、その後に Worker のカスタムドメインを設定します。ログアウト状態で静的ファイルも API も読めないことを確認します。独自ドメインや Access を用意できない間はローカルで検証してください。一般公開や課金契約はこの手順の対象外です。

実 DB の復元試験、メール認証、Realtime の購読権限、別端末再接続を確認するまでは検証版として扱います。Worker 内のリクエスト制限はインスタンス間で共有されないため、一般公開前にエッジ側の制限も設定します。
