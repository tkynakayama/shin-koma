import { POST } from "../app/api/game/route";
import { previewAccess } from "./access";
import client from "../.cf-build/client.json";

type Bindings = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SHIN_KOMA_PREVIEW_PASSWORD?: string;
};

export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    const path = new URL(request.url).pathname;
    const denied = await previewAccess(request, env.SHIN_KOMA_PREVIEW_PASSWORD);
    if (denied) return denied;
    if (path === "/sw.js") return new Response(null, { status: 404 });
    if (!path.startsWith("/api/")) {
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set("Cache-Control", "private, no-store");
      return new Response(asset.body, { status: asset.status, headers });
    }
    if (path !== "/api/game") return new Response(null, { status: 404 });
    if (request.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (
      !client.url ||
      !client.key ||
      !env.SUPABASE_SERVICE_ROLE_KEY ||
      env.NEXT_PUBLIC_SUPABASE_URL !== client.url ||
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY !== client.key
    ) {
      return Response.json(
        { error: "対局サーバーのSupabase接続設定が必要です。" },
        { status: 503 },
      );
    }
    return POST(request);
  },
};
