import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const cookieName = "__Host-sk_preview";
const lifetime = 86400;
const headers = { "Cache-Control": "private, no-store" };

function equals(left: string, right: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

function sign(password: string, expiration: number) {
  return createHmac("sha256", password)
    .update(`shin-koma-preview:${expiration}`)
    .digest("hex");
}

function loginPage(failed = false) {
  return new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>神駒大戦 テストログイン</title>
<body style="max-width:28rem;margin:4rem auto;padding:0 1rem;background:#171d23;color:#fff;font:1rem system-ui">
<h1>神駒大戦</h1><form action="/_preview/login" method="post">
<label>テスト用パスワード<br><input type="password" name="password" autocomplete="current-password" maxlength="128" required style="font-size:1rem;padding:.5rem;width:90%"></label>
<p><button style="font-size:1rem;padding:.5rem 1rem">ゲームを開く</button></p>
${failed ? '<p role="alert">パスワードを確認してください。</p>' : ""}</form></body></html>`,
    {
      status: failed ? 401 : 200,
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    },
  );
}

export async function previewAccess(request: Request, password?: string) {
  if (!password || !/^[!-~]{32,128}$/.test(password)) {
    return new Response("テスト用パスワードの設定が必要です。", {
      status: 503,
      headers,
    });
  }
  const url = new URL(request.url);
  const now = Math.floor(Date.now() / 1000);
  if (url.pathname === "/_preview/login" && request.method === "POST") {
    const size = Number(request.headers.get("content-length"));
    if (request.headers.get("origin") !== url.origin) {
      return new Response(null, { status: 403, headers });
    }
    if (
      !(size > 0 && size <= 1024) ||
      !request.headers
        .get("content-type")
        ?.startsWith("application/x-www-form-urlencoded")
    ) {
      return new Response(null, { status: 400, headers });
    }
    const supplied =
      new URLSearchParams(await request.text()).get("password") ?? "";
    if (!equals(password, supplied)) return loginPage(true);
    const expiration = now + lifetime;
    return new Response(null, {
      status: 303,
      headers: {
        ...headers,
        Location: "/",
        "Set-Cookie": `${cookieName}=${expiration}.${sign(password, expiration)}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${lifetime}`,
      },
    });
  }
  const session = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-sk_preview=(\d{10})\.([a-f0-9]{64})(?:;|$)/);
  if (session) {
    const expiration = Number(session[1]);
    if (
      expiration > now &&
      expiration <= now + lifetime &&
      equals(session[2], sign(password, expiration))
    ) {
      return;
    }
  }
  if (
    request.method === "GET" &&
    (url.pathname === "/" || url.pathname === "/_preview/login")
  )
    return loginPage();
  return new Response(null, { status: 401, headers });
}
