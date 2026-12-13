import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
p.setDefaultTimeout(4000);
const go = async () => {
  await p.goto(process.env.BASE_URL || "http://localhost:3000/");
  await p.waitForFunction(() => !!localStorage.getItem("sk1:guest"));
  await p.waitForTimeout(150);
};
const click = async (text) =>
  p.getByText(text, { exact: true }).first().click();
const start = async () => {
  await click("対戦を始める");
  await click("対局開始");
  await p.locator(".board").waitFor();
};
const getKey = async (name) =>
  p.evaluate((name) => JSON.parse(localStorage.getItem("sk1:" + name)), name);
try {
  await go();
  await start();
  await p.locator('[data-i="58"]').tap();
  console.log("初手の神駒案内", await p.locator(".guide").innerText());
  await click("投了");
  await click("投了する");
  await click("再戦");
  const id = (await getKey("active")).id;
  await go();
  await p.locator("nav button").nth(3).tap();
  await p.locator(".row").first().tap();
  await p.getByLabel("対局設定").tap();
  const select = p.locator("dialog select");
  console.log("再生中の難易度変更が可能", !!(await select.count()));
  if (await select.count()) await select.first().selectOption("6");
  await p.waitForTimeout(150);
  console.log(
    "棋譜のLv",
    (await getKey("records"))[0].config.level,
    "中断局を維持",
    (await getKey("active"))?.id === id,
  );
  await go();
  await click("逆転チャレンジ");
  await p.getByText(/歩で飛車を奪え/).tap();
  await p.waitForTimeout(200);
  console.log(
    "別のモードの開始時に確認あり",
    (await p.locator("dialog").count()) > 0,
    "元の局が残っている",
    (await getKey("active"))?.id === id,
  );
  await p.setViewportSize({ width: 844, height: 390 });
  await go();
  await click("対局再開");
  const box = await p.locator(".board button").first().boundingBox();
  console.log("スマホ横向きの1マス幅", box.width);
} finally {
  await browser.close();
}
