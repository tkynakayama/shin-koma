import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", console.log);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 300));
});
await p.goto("http://localhost:3000/", { timeout: 90000 });
p.setDefaultTimeout(5000);
async function shot(name) {
  await p.waitForTimeout(450);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "/tmp/" + name + ".png", fullPage: true });
}
await shot("pc");
await p.setViewportSize({ width: 390, height: 844 });
await shot("phone");
if (process.argv[2]) {
  await p.getByText("対戦を始める").click();
  await shot("setup");
  await p.getByText("対局開始").click();
  await shot("board");
  await p.locator('[data-i="56"]').click();
  await p.locator('[data-i="47"]').click();
  await p.waitForTimeout(1200);
  await p.setViewportSize({ width: 1280, height: 800 });
  await shot("game");
}
await browser.close();
