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
    const result = await p.evaluate(async () => {
      const out = {};
      const load = (n) =>
        import(
          performance
            .getEntriesByType("resource")
            .find((e) => e.name.includes(n + ".ts")).name
        );
      const damage = await load("/vehicle/damage");
      const st = g.state;
      const tick = (t) => {
        ph.drive(1 / 60, new Set(), st.tiers, 0, true);
        g.updateGame(1 / 60, t);
      };
      const at = (x, z) => {
        ph.reset(r.P(x, z));
        tick(5);
      };
      g.skip();
      g.skip();
      tick(5);
      out.skip = g.request;
      at(-4, 103);
      at(-4, 72);
      out.returned = g.request;
      out.stops = [];
      for (const a of g.people) {
        at(a.p.x, a.p.z);
        g.recover();
        for (let i = 0; i < 100; i++) tick(6 + i / 60);
        out.stops.push([
          a.name,
          +ph.body.position.y.toFixed(3),
          st.health,
          +g.pos.distanceTo(a.p).toFixed(2),
          g.notice,
        ]);
      }
      at(-4, 72);
      st.health = 0;
      st.fuel = 0;
      g.recover();
      for (let i = 0; i < 100; i++) tick(8 + i / 60);
      g.recover();
      for (let i = 0; i < 100; i++) tick(10 + i / 60);
      out.emergency = [st.cash, st.health, st.fuel, ph.body.position.y];
      st.health = 100;
      st.fuel = 6;
      at(-215, 76);
      ph.body.velocity.z = -9;
      tick(15);
      g.refuel();
      out.moving = [g.notice, st.cash, st.fuel];
      at(-215, 76);
      g.refuel();
      out.parked = [g.notice, st.cash, st.fuel];
      const hit = { side: false, x: 0.1, y: 0.1, z: -1.3, loss: 42 };
      damage.rebuild([hit, { ...hit, loss: 15 }], 43);
      out.lights = damage.wear.lights;
      damage.rebuild([], 100);
      out.phases = [0, 10, 11, 21, 22].map((t) => [
        r.greenFor(t, true),
        r.greenFor(t, false),
      ]);
      out.routes = 0;
      for (const a of g.people)
        for (const b of g.people)
          if (a !== b && Number.isFinite(r.length(r.route(a.p, b.p))))
            out.routes++;
      st.cash = 20000;
      at(-4, 72);
      tick(25);
      return out;
    });
    log(JSON.stringify(result));
    assert.equal(result.skip, -1);
    assert.equal(result.returned, 0);
    assert.equal(result.routes, 110);
    assert.equal(result.lights, 0.18);
    assert.equal(result.emergency[0], 1150);
    assert.equal(result.emergency[1], 15);
    assert.equal(result.moving[1], 1150);
    assert.equal(result.parked[1], 1020);
    for (const [name, y, health, d] of result.stops)
      assert.ok(y > 0.32 && y < 0.82 && health === 100 && d < 21, name);
    await key("g");
    await p.click('[data-tier="5"]');
    await key("Escape");
    await delay(450);
    assert.match(await p.locator("#offer .price").innerText(), /69/);
    await key("m");
    await p.locator("#full").evaluate((c) => {
      const b = c.getBoundingClientRect();
      c.dispatchEvent(
        new MouseEvent("click", {
          clientX: b.right - 2,
          clientY: b.top + 2,
          bubbles: true,
        }),
      );
    });
    await delay(300);
    assert.deepEqual(
      await p.evaluate(() => g.target.toArray()),
      [440, 0, -440],
    );
    await key("g");
    await p.click("#vehicle");
    await p.click("#vehicle");
    assert.equal(await p.locator("#switch").count(), 0);
    await p.click("#vehicle");
    await shot("fixed-garage");
    await key("Escape");
    await key("e");
    await p.waitForFunction(() => g.active === 0 && !g.transfer, null, {
      timeout: 60000,
    });
    await key("g");
    assert.equal(await p.isDisabled("#vehicle"), true);
    const before = await p.evaluate(() => g.fare);
    await p.click('[data-tier="5"]');
    await key("Escape");
    await delay(350);
    assert.equal(await p.evaluate(() => g.fare), before);
    for (let j = 0; j < 3; j++) {
      await key("v");
      await delay(650);
    }
    await check("3 recoveries");
    await shot("fixed-recovery");
    assert.ok(
      await p.evaluate(
        () =>
          ph.body.position.y > 0.35 && g.active === 0 && g.state.health === 100,
      ),
    );
    await key("m");
    await shot("fixed-map");
    await key("Escape");
    log("gameplay checks passed");
  } finally {
    await b.close();
  }
})();
