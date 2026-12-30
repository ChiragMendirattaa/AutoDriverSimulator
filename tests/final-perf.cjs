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
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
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
    log(
      "renderer",
      await p.evaluate(() => {
        const gl = document.querySelector("body>canvas").getContext("webgl2");
        return gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
      }),
    );
    async function measure(label, ms) {
      const result = await p.evaluate(async (ms) => {
        const times = [],
          dims = new Set(),
          canvas = document.querySelector("body>canvas");
        let last = performance.now(),
          start = last,
          peak = 0;
        while (last - start < ms) {
          await new Promise(requestAnimationFrame);
          const now = performance.now();
          times.push(now - last);
          last = now;
          if (times.length % 20 === 0) {
            dims.add(canvas.width + "x" + canvas.height);
            peak = Math.max(
              peak,
              Number(document.querySelector("#speed").textContent),
            );
          }
        }
        times.sort((a, b) => a - b);
        return {
          fps: +((times.length * 1000) / (last - start)).toFixed(1),
          p95: +times[Math.floor(times.length * 0.95)].toFixed(2),
          longFrames: times.filter((n) => n > 33.33).length,
          frames: times.length,
          resolutions: [...dims],
          peak,
        };
      }, ms);
      log(label, JSON.stringify(result));
    }
    await key("q");
    await p.click('[data-quality="2"]');
    await key("Escape");
    await delay(3500);
    await measure("day", 6000);
    await key("n");
    await key("r");
    await key("c");
    await delay(5000);
    await measure("rain", 12000);
    await shot("fixed-ultra");
    await p.keyboard.down("w");
    await measure("drive", 5500);
    await p.keyboard.up("w");
    await p.setViewportSize({ width: 1920, height: 1080 });
    await delay(5000);
    await measure("1080p", 10000);
  } finally {
    await b.close();
  }
})();
