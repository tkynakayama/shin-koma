import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
if (Boolean(url) !== Boolean(key))
  throw Error("SupabaseのURLと公開キーを両方設定してください");
if (url && (!url.startsWith("https://") || !key.startsWith("sb_publishable_")))
  throw Error("Supabaseの公開設定を確認してください");
const assets = ".cf-build/assets";
rmSync(assets, { force: true, recursive: true });
mkdirSync(assets, { recursive: true });
cpSync("public", assets, { recursive: true });
cpSync(".next/static", assets + "/_next/static", { recursive: true });
cpSync(".next/server/app/index.html", assets + "/index.html");
writeFileSync(".cf-build/client.json", JSON.stringify({ url, key }));
