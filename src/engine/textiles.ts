import * as T from "three";
// Seamless micro-relief. Keep material colour separate so maps can be shared.
function surface(kind: "skin" | "cotton" | "denim") {
  const size = 256,
    n = size * size;
  const color = new Uint8Array(n * 4),
    normal = color.slice(),
    rough = color.slice(),
    height = new Float32Array(n);
  let seed = 93;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const skin = kind === "skin",
    denim = kind === "denim";
  for (let i = 0; i < n; i++) {
    const x = i % size,
      y = i >> 8,
      u = (x * Math.PI) / 128,
      v = (y * Math.PI) / 128;
    const grain = noise() - 0.5;
    const fleck = noise() < 0.064 ? 1 : 0;
    const mottling =
      Math.sin(4 * u + Math.cos(v * 6)) * Math.sin(v * 7) +
      0.47 * Math.cos(11 * v + 13 * u);
    const weave = denim
      ? Math.sin((u + v) * 48)
      : Math.cos(64 * u) * Math.cos(32 * v) +
        Math.sin(64 * v) * Math.cos(32 * u);
    const pattern =
      !denim && !skin
        ? x % 32 < 2 || y % 32 < 2
          ? 0.73
          : x % 32 === 4 || y % 32 === 4
            ? 1.17
            : 1
        : 1;
    const value = skin
      ? 236 + grain * 15 + 6 * mottling - 19 * fleck
      : (213 + grain * 26 + weave * 17) * pattern;
    const k = i * 4;
    color[k] = Math.min(255, value);
    color[k + 1] = Math.min(255, value - (skin ? 4 - 3 * mottling : 0));
    color[k + 2] = Math.min(255, value - (skin ? 6 - 3 * mottling : 0));
    height[i] = skin
      ? 0.16 * grain - 0.16 * fleck + 0.06 * mottling
      : 0.29 * weave + 0.14 * grain;
    rough[k + 1] = (skin ? 147 : 221) + grain * 30 + fleck * 12;
    color[k + 3] = normal[k + 3] = rough[k + 3] = 255;
  }
  for (let i = 0; i < n; i++) {
    const x = i % size,
      j = i - x,
      k = i * 4;
    normal[k] =
      128 + 100 * (height[j + ((x + 255) % 256)] - height[j + ((x + 1) % 256)]);
    normal[k + 1] =
      128 + 100 * (height[(i + n - size) % n] - height[(i + size) % n]);
    normal[k + 2] = 255;
  }
  function map(data: Uint8Array) {
    const tex = new T.DataTexture(data, size, size);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(skin ? 3 : 2, 1);
    tex.generateMipmaps = true;
    tex.minFilter = T.LinearMipMapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }
  const albedo = map(color);
  albedo.colorSpace = T.SRGBColorSpace;
  return {
    map: albedo,
    normalMap: map(normal),
    roughnessMap: map(rough),
    roughness: 1,
  };
}
export const pores = surface("skin"),
  cotton = surface("cotton"),
  denim = surface("denim");
