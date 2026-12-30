// Periodic value noise keeps all channels continuous across tile seams.
export function field(n: number, grain: Float32Array) {
  const height = new Float32Array(n * n);
  for (let cells = 4; cells <= 128; cells *= 2) {
    const step = n / cells,
      weight = 0.34 * Math.pow(4 / cells, 0.42);
    function at(x: number, y: number) {
      return grain[(y % cells) * n + (x % cells)];
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = Math.floor(x / step),
          j = Math.floor(y / step);
        let u = x / step - i,
          v = y / step - j;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        height[y * n + x] +=
          weight *
          ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
            (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v);
      }
  }
  return height;
}

// Wrapped Voronoi cells model exposed aggregate without runtime shader loops.
function aggregate(x: number, y: number, n: number, grain: Float32Array) {
  const cells = 48,
    u = (x * cells) / n,
    v = (y * cells) / n;
  let first = 10,
    second = 10,
    tint = 0;
  for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++)
    for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
      const index = 3 * (((j + cells) % cells) * cells + ((i + cells) % cells));
      const dx = i + 0.1 + 0.8 * grain[index] - u,
        dy = j + 0.1 + 0.8 * grain[index + 1] - v;
      const distance = dx * dx + dy * dy;
      if (distance < first) {
        second = first;
        first = distance;
        tint = grain[index + 2];
      } else if (distance < second) second = distance;
    }
  const edge = Math.min(1, (Math.sqrt(second) - Math.sqrt(first)) * 6);
  return edge * (0.5 + 0.5 * tint);
}

export function materialMaps(n: number, grain: Float32Array, kind: string) {
  const h = field(n, grain),
    stone = kind === "stone",
    road = kind === "road";
  const base = h.slice();
  const wrap = (x: number, y: number) =>
    base[((y + n) % n) * n + ((x + n) % n)];
  for (let i = 0; i < h.length; i++) {
    const x = i % n,
      y = Math.floor(i / n);
    const warp = wrap(x + 73, y + 31) - 0.5;
    const strata = wrap(
      x + Math.round(18 * warp),
      y + Math.round(15 * (base[i] - 0.5)),
    );
    let value = 0.6 * base[i] + 0.23 * grain[i];
    if (road)
      value =
        0.56 * strata + 0.32 * grain[i] + 0.25 * aggregate(x, y, n, grain);
    if (stone) {
      const sediment = Math.cos(((y + warp * 11) * Math.PI) / 8);
      const pores = grain[i] < 0.051 ? 0.18 : 0;
      value += 0.42 * (strata - 0.4) + 0.065 * sediment - pores;
    }
    if (kind === "cloth") {
      const rib =
        Math.cos(((x + warp * 2) * Math.PI) / 2) *
        Math.cos(((y + base[i]) * Math.PI) / 2);
      value += 0.2 + 0.15 * rib + 0.09 * (wrap(x, 0) - 0.5);
    }
    h[i] = Math.max(0, Math.min(1, value));
  }
  const maps = Array.from({ length: 5 }, () => new Uint8Array(n * n * 4));
  const sample = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let i = 0; i < h.length; i++) {
    const x = i % n,
      y = Math.floor(i / n),
      a = h[i],
      strength = kind === "metal" ? 0.09 : road ? 1.3 : 0.9;
    const dx = (sample(x - 1, y) - sample(x + 1, y)) * strength,
      dy = (sample(x, y - 1) - sample(x, y + 1)) * strength;
    const inv = 127 / Math.hypot(dx, dy, 1);
    let occlusion = 0;
    for (const r of [1, 3, 8, 16]) {
      const mean =
        (sample(x - r, y) +
          sample(x + r, y) +
          sample(x, y - r) +
          sample(x, y + r)) *
        0.25;
      occlusion += Math.max(0, mean - a) * 0.42;
    }
    const values = [
      255 - (1 - a) * (road ? 113 : stone ? 88 : 60),
      0,
      255 * (1 - Math.min(0.56, occlusion)),
      Math.min(255, 157 + 94 * a + 45 * occlusion),
      255,
    ];
    for (let k = 0; k < 5; k++) {
      const b = maps[k];
      b[4 * i] = b[4 * i + 1] = b[4 * i + 2] = values[k];
      b[4 * i + 3] = 255;
    }
    const normal = maps[1];
    normal[4 * i] = 128 + dx * inv;
    normal[4 * i + 1] = 128 + dy * inv;
    normal[4 * i + 2] = 128 + inv;
  }
  return maps;
}
