require("node:fs").mkdirSync("test-results", { recursive: true });
const { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--use-angle=d3d11",
      "--force_high_performance_gpu",
      "--disable-background-timer-throttling",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1056, height: 660 } });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 1300));
    });
    p.on("pageerror", (e) => console.log(e.stack));
    await p.addInitScript(() => {
      const old = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (target, ...args) {
        if (this instanceof AudioWorkletNode) {
          const a = this.context.createAnalyser();
          a.fftSize = 4096;
          old.call(this, a);
          window.scope = a;
        }
        return old.call(this, target, ...args);
      };
    });
    await p.goto(process.argv[2] || "http://127.0.0.1:5173");
    await p.waitForSelector("body>canvas", { timeout: 60000 });
    async function shot(name) {
      await p.screenshot({
        path: "test-results/" + name + ".jpg",
        timeout: 90000,
      });
    }

    const key = (k) => p.keyboard.press(k),
      delay = (t) => p.waitForTimeout(t),
      log = console.log;
    p.on("response", (r) => {
      if (r.status() >= 400) log(r.url(), r.status());
    });
    await delay(900);
    await p.evaluate(async () => {
      const load = (n) =>
        import(
          performance
            .getEntriesByType("resource")
            .find((e) => e.name.includes(n + ".ts")).name
        );
      window.g = await load("/gameplay/game");
      window.ph = await load("/vehicle/physics");
      window.r = await load("/world/roads");
    });
    async function check(msg) {
      log(
        msg,
        await p.evaluate(() => [
          g.pos.toArray().map((n) => n.toFixed(1)),
          ph.body.position.y.toFixed(2),
          g.state.health,
          g.state.cash,
          g.request,
          g.target?.toArray(),
          g.notice,
          document.querySelector("#offer .price")?.innerText,
          document.querySelector("h2")?.innerText,
        ]),
      );
    }
    const assert = require("node:assert/strict");
    await p.setViewportSize({ width: 640, height: 360 });
    await delay(600);
    await shot("fixed-small");
    log(
      "small gap",
      await p.evaluate(
        () =>
          document.querySelector("#mini").getBoundingClientRect().top -
          document.querySelector("#offer").getBoundingClientRect().bottom,
      ),
    );
    await p.setViewportSize({ width: 1280, height: 800 });
    await delay(500);
    await key("g");
    await p.click("#vehicle");
    assert.match(
      await p.locator("#garageStatus").innerText(),
      /Insufficient balance/,
    );
    await shot("fixed-funds");
    await key("Escape");
    await p.evaluate(() => ph.reset(r.P(-4, 249)));
    await delay(1400);
    await shot("fixed-signals");
    await key("n");
    await delay(1900);
    await shot("fixed-mini");
    await key("b");
    await delay(800);
    await check("waterfront");
    await key("v");
    await delay(1200);
    await check("waterfront recovery");
  } finally {
    await b.close();
  }
})();
