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
const password = "test-only-password-32-characters-long";
for (const configured of [false, true, null]) {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: "game",
          modules: true,
          script: result.outputFiles[0].text,
          compatibilityDate: "2026-05-01",
          compatibilityFlags: ["nodejs_compat"],
          bindings: configured
            ? {
                NEXT_PUBLIC_SUPABASE_URL: url,
                NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
                SUPABASE_SERVICE_ROLE_KEY: "mock-secret",
                SHIN_KOMA_PREVIEW_PASSWORD: password,
              }
            : configured === null
              ? {}
              : { SHIN_KOMA_PREVIEW_PASSWORD: password },
          outboundService(request) {
            assert.equal(new URL(request.url).pathname, "/rest/v1/sk_rooms");
            assert.equal(request.headers.get("apikey"), "mock-secret");
            hits++;
            return Response.json([]);
          },
        },
      ],
    }),
  );
  try {
    const base = "https://localhost";
    const root = await mf.dispatchFetch(base);
    assert.equal(root.status, configured === null ? 503 : 200);
    assert.equal(
      (await mf.dispatchFetch(base + "/_next/static/test.js")).status,
      configured === null ? 503 : 401,
    );
    assert.equal(
      (await mf.dispatchFetch(base + "/api/game", { method: "POST" })).status,
      configured === null ? 503 : 401,
    );
    if (configured === null) continue;
    async function login(value) {
      const body = new URLSearchParams({ password: value }).toString();
      return mf.dispatchFetch(base + "/_preview/login", {
        method: "POST",
        redirect: "manual",
        body,
        headers: {
          origin: base,
          "content-type": "application/x-www-form-urlencoded",
          "content-length": String(body.length),
        },
      });
    }
    assert.equal((await login("wrong")).status, 401);
    const loggedIn = await login(password);
    assert.equal(loggedIn.status, 303);
    const cookie = loggedIn.headers.get("Set-Cookie").split(";")[0];
    const response = await mf.dispatchFetch(base + "/api/game", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ action: "status" }),
    });
    const data = await response.json();
    assert.equal(response.status, configured ? 200 : 503, JSON.stringify(data));
    if (configured) assert.equal(data.ready, true);
    assert.equal(hits, Number(configured));
  } finally {
    await mf.dispose();
  }
}
console.log("Worker status and mocked Supabase REST passed");
