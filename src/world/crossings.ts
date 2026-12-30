import * as T from "three";
import { box, lit } from "../engine/assets";
export const crossings = [
  { x: 220, z: -350, width: 7 },
  { x: 440, z: -350, width: 7 },
  { x: -440, z: -130, width: 11 },
];
const signals = crossings.map(() => lit("#ff4522", 2.6));
export function zebra(town: T.Group) {
  crossings.forEach(({ x, z, width }, i) => {
    for (let k = -width + 1; k < width; k += 1.5)
      box(town, "#cfcbc0", x + k, 0.018, z, 0.79, 0.016, 3.6);
    for (const s of [-1, 1]) {
      box(town, "#363435", x + s * (width + 0.21), 1.83, z, 0.106, 3.66, 0.106);
      box(town, "#1c2429", x + s * (width + 0.21), 3.57, z, 0.52, 0.77, 0.34);
      box(town, signals[i], x + s * (width + 0.21), 3.57, z, 0.37, 0.38, 0.36);
    }
  });
}
export function crossingCycle(t: number, hour: number, rain: number) {
  const peak = (hour >= 7 && hour < 10) || (hour >= 17 && hour < 21);
  crossings.forEach((_, i) => {
    const phase = (t + i * 13) % 54;
    const stop = peak ? 22 : 16;
    const active = phase < stop + rain * 3;
    const color = active ? 0xff311a : phase > 50 ? 0xff9d12 : 0x13e367;
    signals[i].color.set(color);
    signals[i].emissive.set(color);
    states[i] = active;
  });
}
export const states = [false, false, false];
