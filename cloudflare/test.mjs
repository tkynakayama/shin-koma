import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import assert from "node:assert/strict";
const url = "https://test.supabase.co",
  key = "sb_publishable_test";
const result = await build({
  entryPoints: ["cloudflare/worker.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "es2022",
  plugins: [
    {
      name: "config",
      setup(b) {
        b.onLoad({ filter: /client\.json$/ }, () => ({
          contents: JSON.stringify({ url, key }),
          loader: "json",
        }));
      },
    },
  ],
  write: false,
});
let hits = 0;
for (const configured of [false, true]) {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: "game",
          modules: true,
          script: result.outputFiles[0].text,
          compatibilityDate: "2026-05-01",
          compatibilityFlags: ["nodejs_compat"],
          serviceBindings: { ASSETS: () => new Response("神駒大戦") },
          bindings: configured
            ? {
                NEXT_PUBLIC_SUPABASE_URL: url,
                NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
                SUPABASE_SERVICE_ROLE_KEY: "mock-secret",
              }
            : {},
          outboundService(request) {
            assert.equal(new URL(request.url).pathname, "/rest/v1/sk_rooms");
            assert.equal(request.headers.get("apikey"), "mock-secret");
            return Response.json([]);
          },
        },
      ],
    }),
  );
  try {
    const base = "https://localhost";
    const root = await mf.dispatchFetch(base);
    assert.equal(root.status, 200);
    assert.equal(await root.text(), "神駒大戦");
    function post(body) {
      return mf.dispatchFetch(base + "/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }
    const response = await post({ action: "status" });
    assert.equal(response.status, configured ? 200 : 503);
    if (configured) {
      assert.equal((await response.json()).ready, true);
      assert.equal((await post({ action: "account" })).status, 401);
      const online = await post({ action: "read", code: "ABCDEF123456" });
      assert.equal(online.status, 503);
      assert.match((await online.json()).error, /工事中/);
    }
  } finally {
    await mf.dispose();
  }
}
console.log(
  "Public Worker, authenticated accounts, maintenance and mocked Supabase REST passed",
);
