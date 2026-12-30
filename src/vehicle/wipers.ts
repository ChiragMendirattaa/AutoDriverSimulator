import * as T from "three";
const modes = ["Auto", "Intermittent", "Fast", "Off"];
let mode = 0,
  phase = 0,
  pause = 0;
export let bladeAngle = -1.31;
export function cycleWipers() {
  mode = (mode + 1) % modes.length;
  pause = 0;
  return modes[mode];
}
// Store the last blade crossing time for each radial sector of the glass.
const sectors = new Float32Array(256).fill(-20);
export const wipeHistory = new T.DataTexture(
  sectors,
  256,
  1,
  T.RedFormat,
  T.FloatType,
);
wipeHistory.needsUpdate = true;
export function sweep(t: number, dt: number, rain: boolean) {
  pause = Math.max(0, pause - dt);
  if (!phase && (pause > 0 || mode === 3 || (!mode && !rain))) return;
  phase += dt * (mode === 2 ? 6.5 : 4.1);
  if (phase >= 2 * Math.PI) {
    phase = 0;
    pause = mode === 1 ? 2.3 : 0;
  }
  const next = -1.31 * Math.cos(phase);
  const index = (a: number) => Math.round(255 * (a / 2.62 + 0.5));
  sectors.fill(
    t,
    Math.max(0, index(Math.min(next, bladeAngle)) - 2),
    index(Math.max(next, bladeAngle)) + 3,
  );
  wipeHistory.needsUpdate = true;
  bladeAngle = next;
}
