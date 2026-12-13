import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
async function home(p: Page) {
  await p.goto("/");
  await p.waitForFunction(() => !!localStorage.getItem("sk1:guest"));
}
test("通常対局、Lv10、待った、ヒント、投了、再戦、棋譜", async ({
  page: p,
}) => {
  await home(p);
  await p.getByText("相手をえらぶ").tap();
  await p.getByText("通常将棋", { exact: true }).click();
  await p.getByTitle("神級").click();
  await p.getByText("対局開始").tap();
  await expect(p.locator(".seat").first()).toContainText("NPC Lv.10");
  await p.locator('[data-i="56"]').tap();
  await p.locator('[data-i="47"]').tap();
  await p.getByText("中断", { exact: true }).click();
  await expect(p.getByText("思考中断中")).toBeVisible();
  await p.getByText("再開", { exact: true }).click();
  await expect(p.locator(".turnbar")).toContainText("2 手", { timeout: 12000 });
  await p.getByText("待った").click();
  await expect(p.locator(".turnbar")).toContainText("0 手");
  await p.getByText("ヒント").click();
  await expect(p.locator(".guide")).toContainText("おすすめ");
  await p.locator(".hint").click();
  await expect(p.locator(".turnbar")).toContainText("1 手");
  await p.getByText("投了", { exact: true }).click();
  await p.getByText("投了する").click();
  await expect(p.locator(".summary")).toContainText("敗北");
  await p.getByText("再戦").click();
  await expect(p.locator(".turnbar")).toContainText("0 手");
  await p.reload();
  await p.locator("nav button").nth(3).click();
  await p.locator(".row").first().click();
  await p.locator(".actions button").last().click();
  await expect(p.locator(".turnbar")).toContainText("1 手");
});
test("チャレンジ、通常移動、駒図鑑とデッキ復元", async ({ page: p }) => {
  await home(p);
  await p.getByText("逆転チャレンジ").tap();
  await p.getByText(/歩で飛車を取ろう/).tap();
  await p.locator('[data-i="40"]').tap();
  await p.locator('[data-i="31"]').tap();

  await expect(p.locator(".summary")).toContainText("課題達成");

  await p.getByText("ホームへ").click();
  await p.locator("nav button").nth(1).click();
  await p.locator(".cards button").first().click();
  await p.getByText("お気に入り登録").click();
  await p.keyboard.press("Escape");
  await p.keyboard.press("Escape");
  await p.locator("nav button").nth(2).click();
  await p.locator(".slots button").nth(4).click();
  await p.reload();
  await p.locator("nav button").nth(2).click();
  await expect(p.locator(".sheet")).toContainText("編成 4 / 5");
});
test("フレンド対局・再接続・投了", async ({ page: p, browser }) => {
  const q = await browser.newPage();
  await home(p);
  await home(q);
  for (const page of [p, q]) await page.getByText("オンライン対戦").click();
  await expect(p.getByText("対局サーバーに接続済み")).toBeVisible();
  await p.getByText("ルームを作成").click();
  await expect(p.locator("dialog .center h2")).toBeVisible({ timeout: 12000 });
  const code = await p.locator("dialog .center h2").innerText();
  await q.locator("dialog input").fill(code);
  await q.getByText("ルームに参加").click();
  await expect(p.locator(".board")).toBeVisible();
  await p.locator('[data-i="56"]').click();
  await p.locator('[data-i="47"]').click();
  await expect(q.locator(".turnbar")).toContainText("1 手");
  await q.reload();
  await q.getByText("オンライン対戦").click();
  await q.getByText("対局室に戻る").click();
  await expect(q.locator(".turnbar")).toContainText("1 手");
  await q.locator('[data-i="24"]').click();
  await q.locator('[data-i="33"]').click();
  await expect(p.locator(".turnbar")).toContainText("2 手");
  await p.getByText("投了", { exact: true }).click();
  await p.getByText("投了する").click();
  await expect(q.locator(".summary")).toContainText("勝利");
  await q.close();
});
test("対局APIの権限・冪等性・同時着手", async ({ playwright }) => {
  const clients = await Promise.all(
    [0, 1, 2].map(() =>
      playwright.request.newContext({
        baseURL: process.env.BASE_URL || "http://localhost:3000",
      }),
    ),
  );
  const post = (i: number, data: object) =>
    clients[i].post("/api/game", { data });
  const settings = {
    action: "create",
    mode: 0,
    code: "",
    magic: true,
    deck: [0, 16],
    time: 5,
  };
  expect((await post(0, { ...settings, deck: [15] })).status()).toBe(403);
  const { code } = await (await post(0, settings)).json();
  expect((await post(1, { ...settings, code, action: "join" })).ok()).toBe(
    true,
  );
  expect((await post(2, { code, action: "read" })).status()).toBe(404);
  const move = { from: 54, to: 45, id: 54 };
  const req = { code, rev: 1, move, action: "play", nonce: randomUUID() };
  expect((await post(1, req)).status()).toBe(403);
  expect((await post(0, { ...req, move: { ...move, to: 0 } })).status()).toBe(
    400,
  );
  expect(
    (await post(0, { ...req, move: { ...move, ability: 1 } })).status(),
  ).toBe(400);
  const res = await Promise.all([
    post(0, req),
    post(0, { ...req, nonce: randomUUID() }),
  ]);
  expect(res.map((r) => r.status()).sort()).toEqual([200, 409]);
  if (res[0].ok()) expect((await (await post(0, req)).json()).rev).toBe(2);
  const v = await (await post(1, { code, action: "read" })).json();
  expect(v.match.moves).toHaveLength(1);
  expect(v.match.base.energy).toEqual([2, 2]);
  await Promise.all(clients.map((c) => c.dispose()));
});
for (const [width, height] of [
  [320, 640],
  [390, 844],
  [768, 1024],
  [1280, 800],
  [1440, 900],
]) {
  test("盤面とメニューの収まり " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height });
    await home(p);
    expect(
      await p.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await p.getByText("相手をえらぶ").tap();
    await p.getByText("対局開始").tap();
    const ok = await p.locator(".piece").evaluateAll(
      (els) =>
        els.length === 40 &&
        els.every((el) => {
          const r = el.getBoundingClientRect(),
            b = el.parentElement!.getBoundingClientRect();
          return (
            r.width <= b.width &&
            r.height <= b.height + 0.5 &&
            r.left >= 0 &&
            r.right <= innerWidth
          );
        }),
    );
    expect(ok).toBe(true);
  });
}
test("カジュアル対戦と通報・ブロック", async ({ playwright }) => {
  const clients = await Promise.all(
    [0, 1, 2].map(() =>
      playwright.request.newContext({
        baseURL: process.env.BASE_URL || "http://localhost:3000",
      }),
    ),
  );
  const post = (i: number, data: object) =>
    clients[i].post("/api/game", { data });
  const opts = {
    action: "create",
    mode: 1,
    code: "",
    magic: false,
    deck: [],
    time: 5,
  };
  const { code } = await (await post(0, opts)).json();
  const r = await (await post(1, opts)).json();
  expect(r.code).toBe(code);
  expect(r.waiting).toBe(false);
  const data = { action: "safety", code, reason: "block" };
  expect((await post(2, data)).status()).toBe(404);
  expect((await post(1, { ...data, reason: "stall" })).ok()).toBe(true);
  expect((await post(1, data)).ok()).toBe(true);
  const room = await (await post(0, { ...opts, mode: 0 })).json();
  expect(
    (
      await post(1, { ...opts, action: "join", mode: 0, code: room.code })
    ).status(),
  ).toBe(404);
  await Promise.all(clients.map((c) => c.dispose()));
});
test("一度遊んだ端末でオフラインNPC対局", async ({ page: p, context }) => {
  await home(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 10000,
  });
  await p.getByText("相手をえらぶ").click();
  await p.getByText("対局開始").click();
  await p.locator('[data-i="56"]').click();
  await p.locator('[data-i="47"]').click();
  await expect(p.locator(".turnbar")).toContainText("2 手");
  await context.setOffline(true);
  await p.reload();
  await p.getByText("対局再開").click();
  await p.locator('[data-i="58"]').click();
  await p.locator('[data-i="49"]').click();
  await expect(p.locator(".turnbar")).toContainText("4 手");
});
test("リンとユウの案内・8人の選択とユウの応手・6章の維持", async ({
  page: p,
}) => {
  await home(p);
  await p.getByRole("button", { name: "リンとユウの遊び方ガイド" }).tap();
  for (const image of ["rin", "yu", "rin-smile", "yu-wink"]) {
    await expect(p.locator(".mentor img")).toHaveAttribute(
      "src",
      "/cast/" + image + ".webp",
    );
    await p
      .getByRole("button", {
        name: image === "yu-wink" ? "わかった" : "次へ",
        exact: true,
      })
      .tap();
  }
  await p.getByText("ストーリー", { exact: true }).tap();
  await expect(p.locator("dialog .row")).toHaveCount(6);
  await p.getByText("第1章", { exact: false }).tap();
  await expect(p.locator(".story img")).toHaveAttribute(
    "src",
    "/cast/hayate.webp",
  );
  await p.keyboard.press("Escape");
  await p.getByText("相手をえらぶ").tap();
  const choices = p.locator(".faces button");
  await expect(choices).toHaveCount(8);
  await expect(p.locator(".faces .on")).toHaveText("リン");
  for (const name of [
    "ハヤテ",
    "フウカ",
    "ホムラ",
    "ツクヨ",
    "ガンテツ",
    "オウガ",
    "リン",
    "ユウ",
  ]) {
    await p.locator(".faces").getByRole("button", { name }).tap();
    await expect(p.locator(".speech em")).toHaveText(name);
  }
  expect(
    await p
      .locator(".faces img")
      .evaluateAll((images) =>
        images.every((img) => (img as HTMLImageElement).naturalWidth > 0),
      ),
  ).toBe(true);
  await p.getByText("対局開始").tap();
  await expect(p.locator(".seat").first()).toContainText("ユウ");
  await expect(p.locator(".seat img").first()).toHaveAttribute(
    "src",
    "/cast/yu.webp",
  );
  await p.locator('[data-i="56"]').tap();
  await p.locator('[data-i="47"]').tap();
  await expect(p.locator(".turnbar")).toContainText("2 手");
  await p.getByText("投了", { exact: true }).tap();
  await p.getByText("投了する").tap();
  await expect(p.locator(".encourage img")).toHaveAttribute(
    "src",
    "/cast/yu-wink.webp",
  );
  await p.reload();
  await p.getByText("相手をえらぶ").tap();
  await expect(p.locator(".faces .on")).toHaveText("ユウ");
});
test("神術を選んで確認し、1手消費後も棋譜と使用済みを復元", async ({
  page: p,
}) => {
  await home(p);
  await p.getByText("相手をえらぶ").tap();
  await p.getByText("対局開始").tap();
  await p.getByText("神術", { exact: true }).tap();
  await expect(p.locator(".ritual")).toHaveCount(1);
  await p.locator(".ritual").filter({ hasText: "月蝕" }).tap();
  await p.getByText(/神術・月蝕/).tap();
  await expect(p.locator(".cutin img")).toHaveAttribute("src", "/cast/yu-wink.webp");
  await expect(p.locator(".cutin")).toContainText("月蝕");
  await expect(p.locator(".cutin small").first()).toHaveCSS("color", "rgb(255, 248, 218)");
  await expect(p.locator(".impact")).toContainText("相手の神力 −2");
  await p.locator(".cutin").tap();
  await expect(p.locator(".cutin")).toHaveCount(0);
  await expect(p.locator(".seat").last()).toContainText("神力 0");
  await expect(p.locator(".turnbar")).toContainText("2 手");
  await p.reload();
  await p.getByText("対局再開").tap();
  await expect(p.getByText("神術済")).toBeVisible();
});
test("対人の時の砂をサーバーで確定し、再送で二重加算しない", async ({
  playwright,
}) => {
  const a = await playwright.request.newContext({
      baseURL: process.env.BASE_URL || "http://localhost:3000",
    }),
    b = await playwright.request.newContext({
      baseURL: process.env.BASE_URL || "http://localhost:3000",
    });
  try {
    const opts = { magic: true, time: 3, deck: [], mode: 0 };
    const { code } = await (
      await a.post("/api/game", {
        data: { ...opts, action: "create", code: "" },
      })
    ).json();
    await b.post("/api/game", { data: { ...opts, action: "join", code } });
    const data = {
      action: "play",
      rev: 1,
      code,
      nonce: randomUUID(),
      move: { from: -2, to: -2, id: -2, order: 0 },
    };
    const result = await (await a.post("/api/game", { data })).json();
    expect(result.match.clocks[0]).toBeGreaterThan(220000);
    expect(result.match.clocks[0]).toBeLessThanOrEqual(240000);
    const retry = await (await a.post("/api/game", { data })).json();
    expect(retry.match.clocks).toEqual(result.match.clocks);
    await b.post("/api/game", {
      data: { ...data, rev: 2, nonce: randomUUID(), move: "resign" },
    });
  } finally {
    await a.dispose();
    await b.dispose();
  }
});

test("入門設定を棋士変更後も保持し、歩を案内する", async ({page:p}) => {
  await home(p);
  await p.getByText("相手をえらぶ").tap();
  await p.getByText("はじめての練習").tap();
  await p.locator(".faces").getByText("ハヤテ").tap();
  await p.locator(".faces").getByText("オウガ").tap();
  await expect(p.locator(".lvl .on")).toHaveText("1");
  await p.getByText("対局開始").tap();
  await expect(p.locator(".seat").first()).toContainText("NPC Lv.1");
  await expect(p.locator(".seat").last()).toContainText("神力 5");
  await expect(p.locator(".guide")).toContainText("歩");
});

test("小さなスマホで駒の図解と神力消費を試せる", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 640 });
  await home(p);
  await p.getByLabel("リンとユウの遊び方ガイド").tap();
  await p.getByText("ほかの駒はどう動く？").tap();
  await p.locator(".kinds").getByText("桂").tap();
  await expect(p.locator(".trygrid")).toBeHidden();
  await expect(p.locator(".atlas span").filter({ hasText: "●" })).toHaveCount(2);
  await p.locator(".popnext").tap();
  await p.getByText(/月蝕を発動/).tap();
  await expect(p.locator(".power")).toContainText("✦ 0");
  await expect(p.getByRole("status")).toContainText("相手の神力 −4");
  await p.getByRole("button",{name:"もう一度"}).tap();
  await expect(p.locator(".power")).toContainText("✦ 4");
  await p.getByText("神力のため方").tap();
  expect(await p.locator("dialog").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("表紙からリンと練習し、初手を指して再開", async ({ page: p }) => {
  await home(p);
  await p.getByText("リンと練習").tap();
  await p.getByText("リンとスタート！").tap();
  await expect(p.locator(".seat").first()).toContainText("リン");
  await expect(p.locator(".seat").first()).toContainText("NPC Lv.1");
  await expect(p.locator(".seat").last()).toContainText("神力 5");
  await p.locator(".firstTap[data-i='56']").tap();
  await p.locator(".firstTap[data-i='47']").tap();
  await expect(p.locator(".firstTap")).toHaveCount(0);
  await p.reload();
  await p.getByText("対局再開").tap();
  await expect(p.locator('[data-i="47"]')).toContainText("歩");
});
test("ツクヨが固有の神術を使い、選んだ神術は変わらない",async({page:p})=>{
 await home(p);
 await p.getByText("相手をえらぶ").tap();
 await p.locator(".faces button").filter({hasText:"ツクヨ"}).tap();
 await p.locator(".spellPick select").selectOption("2");
 await p.getByText("対局開始").tap();
 await p.locator('[data-i="56"]').tap();
 await p.locator('[data-i="47"]').tap();
 await expect(p.locator(".impact")).toContainText("あなたの神力 −2");
 await expect(p.locator(".seat").first()).toContainText("月蝕 済");
 await expect(p.locator(".seat").last()).toContainText("歩のおかえり");
});
