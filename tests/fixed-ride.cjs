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

    await (async () => {
      await p.waitForTimeout(1200);
      await p.keyboard.press("e");
      await p.waitForTimeout(970);
      await shot("fixed-boarding");
      await p.waitForFunction(
        () =>
          document.body.innerText.toUpperCase().includes("TRIP IN PROGRESS"),
        null,
        { timeout: 60000 },
      );
      console.log(
        await p.evaluate(async () => {
          const load = (n) =>
            import(
              performance
                .getEntriesByType("resource")
                .find((e) => e.name.includes(n + ".ts")).name
            );
          const g = await load("/gameplay/game"),
            ph = await load("/vehicle/physics"),
            r = await load("/world/roads"),
            tr = await load("/world/traffic");
          const all = r.nodes
            .map((v, i) => [i, r.edges[i].length])
            .filter((x) => x[1] < 2);
          const q = g.path.slice(2);
          let i = 0,
            history = [];
          for (; i < 7000 && g.active >= 0; i++) {
            const dest = q[0],
              diff = dest.clone().sub(g.pos);
            if (diff.length() < 6 && q.length > 1) q.shift();
            const error = Math.atan2(
              ph.forward.clone().cross(diff).y,
              ph.forward.dot(diff),
            );
            const keys = new Set();
            if (Math.abs(error) > 0.06) keys.add(error > 0 ? "KeyA" : "KeyD");
            if (g.pos.distanceTo(g.target) < 11) keys.add("Space");
            else if (ph.speed < (Math.abs(error) > 0.3 ? 4 : 8))
              keys.add("KeyW");
            else if (ph.speed > 8.4) keys.add("Space");
            tr.move(1 / 45, i / 45, g.pos, i % 60 == 0);
            ph.drive(1 / 45, keys, [0, 0, 0, 0, 0, 0], 0, true, !!g.transfer);
            g.updateGame(1 / 45, i / 45);
            if (i % 450 === 0)
              history.push([
                i,
                Math.round(g.pos.x),
                Math.round(g.pos.z),
                ph.speed.toFixed(1),
              ]);
          }
          return {
            i,
            history,
            all,
            cash: g.state.cash,
            notice: g.notice,
            rides: g.state.rides,
            health: g.state.health,
          };
        }),
      );
      await p.screenshot({ path: "test-results/fixed-arrival.jpg" });
    })();
  } finally {
    await b.close();
  }
})();
