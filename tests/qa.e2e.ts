import { test, expect, type Page } from "@playwright/test";
const open = async (p: Page) => {
  await p.goto("/");
  await p.waitForFunction(() => !!localStorage.getItem("sk1:guest"));
};
const key = (p: Page, k: string) =>
  p.evaluate(
    (name) => JSON.parse(localStorage.getItem("sk1:" + name) || "null"),
    k,
  );
const play = async (p: Page) => {
  await p.getByText("対戦を始める").tap();
  await p.getByText("対局開始").tap();
  await expect(p.locator(".board")).toBeVisible();
};
test("旧棋譜が読み取り専用で、中断局の意図しない上書きを防ぐ", async ({
  page: p,
}) => {
  await open(p);
  await play(p);
  await p.locator('[data-i="58"]').tap();
  await expect(p.locator(".guide")).toContainText("神力があと1必要");
  await p.getByText("投了", { exact: true }).tap();
  await p.getByText("投了する").tap();
  await p.getByText("再戦").tap();
  const active = await key(p, "active");
  await open(p);
  await p.locator("nav button").nth(3).tap();
  await p.locator(".row").first().tap();
  await p.getByLabel("対局設定", { exact: true }).tap();
  await expect(p.locator("dialog select")).toHaveCount(0);
  expect((await key(p, "records"))[0].config.level).toBe(2);
  expect((await key(p, "active")).id).toBe(active.id);
  await open(p);
  await p.getByText("逆転チャレンジ", { exact: true }).tap();
  await p.getByText(/歩で飛車を奪え/).tap();
  await expect(p.getByText("中断局を置き換えますか？")).toBeVisible();
  await p.getByText("中断局を再開", { exact: true }).tap();
  await expect(p.locator(".board .piece")).toHaveCount(40);
  expect((await key(p, "active")).id).toBe(active.id);
});
test("破損設定を退避して起動、保存不可時にも練習できる", async ({
  page: p,
}) => {
  await p.addInitScript(() => localStorage.setItem("sk1:prefs", "{bad"));
  await open(p);
  await expect(p.locator(".warningBar")).toContainText("退避");
  expect(
    await p.evaluate(() => localStorage.getItem("sk1:recovery:prefs")),
  ).toBe("{bad");
  await p.locator(".warningBar button").tap();
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
  });
  await play(p);
  await expect(p.locator(".warningBar")).toContainText("保存に失敗");
  await p.locator(".warningBar button").tap();
  await p.getByText("投了", { exact: true }).tap();
  await p.getByText("投了する").tap();
  await expect(p.locator(".summary")).toContainText("端末への保存失敗");
});
test("第18問を図鑑から開始し、正解、再生、終局の手数表示まで", async ({
  page: p,
}) => {
  await open(p);
  await p.locator("nav button").nth(1).tap();
  const search = p.getByLabel("神駒を検索");
  await search.fill("不存在");
  await p.getByText("検索条件をクリア").tap();
  await search.fill(" 転移 ");
  await p.locator(".cards button").tap();
  await p.getByText("この能力を試す").tap();
  await expect(p.locator(".matchhead")).toContainText("星を渡る飛車");
  await p.getByText("ヒント", { exact: true }).tap();
  await p.locator(".hint").tap();
  await p.getByText(/神力 −5/).tap();
  await expect(p.locator(".summary")).toContainText("課題達成");
  await p.getByText("ホームへ").tap();
  await p.locator("nav button").nth(3).tap();
  await p.locator(".row").first().tap();
  await p.getByLabel("一手進む").tap();
  await expect(p.getByLabel("再生手数")).toHaveValue("1");
  await expect(p.locator(".replayline")).toContainText("課題達成");
});
test("愛称検索・自動編成の取り消し・お試し編成の対人利用を止める", async ({
  page: p,
}) => {
  await open(p);
  await p.locator("nav button").nth(1).tap();
  await p.locator(".cards button").first().tap();
  await p.getByLabel("愛称", { exact: true }).fill("My Pawn");
  await p.keyboard.press("Escape");
  await p.getByLabel("神駒を検索").fill(" ｍｙ pawn ");
  await expect(p.locator(".cards button")).toHaveCount(1);
  await p.keyboard.press("Escape");
  await p.locator("nav button").nth(2).tap();
  await p.locator(".slots button").first().tap();
  await p.getByLabel("おすすめ自動編成").selectOption("1");
  await p.getByText("編成を元に戻す").tap();
  await expect(p.locator(".sheet")).toContainText("編成 4 / 5");
  await p.getByLabel("おすすめ自動編成").selectOption("1");
  await p.keyboard.press("Escape");
  await p.getByText("オンライン対戦", { exact: true }).tap();
  await p
    .getByRole("combobox", { name: "デッキ", exact: true })
    .selectOption("1");
  await expect(p.getByText("ルームを作成")).toBeDisabled();
  await expect(p.getByRole("dialog").getByRole("alert")).toContainText(
    "お試し",
  );
});
test("時間切れで投了確認を閉じ、再開時にも残時間を復元", async ({
  page: p,
}) => {
  await open(p);
  await play(p);
  await p.evaluate(() => {
    const k = "sk1:active",
      m = JSON.parse(localStorage.getItem(k)!);
    m.config.time = 3;
    m.clocks = [180000, 180000];
    m.stamp = Date.now();
    localStorage.setItem(k, JSON.stringify(m));
  });
  await open(p);
  await p.getByText("対局再開").tap();
  await p.getByText("投了", { exact: true }).tap();
  await expect(p.getByText("投了する")).toBeVisible();
  await p.evaluate(() => {
    const t = Date.now();
    Date.now = () => t + 190000;
  });
  await expect(p.locator(".summary")).toContainText("時間切れ");
  await expect(p.locator("dialog")).toHaveCount(0);
  expect(await key(p, "active")).toBeNull();
  expect((await key(p, "records"))[0].result.winner).toBe(1);
});
test("横持ちで駒と操作欄が重ならず、練習用の歩をタップ可能", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 844, height: 390 });
  await open(p);
  await p.getByRole("button", { name: "リンとユウの遊び方ガイド" }).tap();
  await p.getByLabel("歩を選ぶ").tap();
  await p.getByLabel("一歩前へ").tap();
  await expect(p.getByRole("status")).toContainText("成功");
  await p.keyboard.press("Escape");
  await play(p);
  const cell = await p.locator(".board button").first().boundingBox();
  expect(cell!.width).toBeGreaterThanOrEqual(35);
  const board = await p.locator(".wood").boundingBox(),
    actions = await p.locator(".actions").boundingBox();
  expect(board!.x + board!.width).toBeLessThan(actions!.x);
  expect(actions!.x + actions!.width).toBeLessThanOrEqual(844);
  await p.screenshot({ path: "/tmp/sk-wide.png", fullPage: true });
});
