// A line of Hindi is converted to overlapping lip poses. Audio boundaries
// re-anchor the clock at each spoken word so pauses don't accumulate drift.
type Pose = { at: number; open: number; round: number; wide: number };
const cues: Pose[] = [],
  words: number[] = [];
let duration = 0,
  start = 0,
  scale = 1,
  active = false;
export function prepareLine(
  text: string,
  seconds: number,
  waitForVoice: boolean,
) {
  cues.length = words.length = duration = 0;
  function cue(open: number, round: number, wide: number, len: number) {
    cues.push({ at: duration, open, round, wide });
    duration += len;
  }
  for (const word of text.split(/\s+/)) {
    words.push(duration);
    for (const ch of word) {
      if (/[पफबभम]/.test(ch)) cue(0, 0, 0, 0.095);
      else if (/[उऊुओौूोऐऔ]/.test(ch)) cue(0.45, 0.92, 0, 0.16);
      else if (/[इईएीिेै]/.test(ch)) cue(0.39, 0, 0.87, 0.135);
      else if (/[अआा]/.test(ch)) cue(0.94, 0, 0.22, 0.155);
      else if (/[वू]/.test(ch)) cue(0.22, 0.6, 0, 0.09);
      else if (/[सशज़]/.test(ch)) cue(0.16, 0, 0.68, 0.09);
      else if (/[?।!,]/.test(ch)) cue(0.04, 0, 0, 0.16);
      else if (!/[्ंँ]/.test(ch)) cue(0.45, 0, 0.19, 0.085);
    }
    cue(0.09, 0, 0, 0.055);
  }
  cue(0, 0, 0, 0.05);
  scale = duration / Math.max(0.5, seconds);
  start = performance.now() / 1000;
  active = !waitForVoice;
}
export function boundary(index: number) {
  if (index >= words.length) return;
  start = performance.now() / 1000 - words[index] / scale;
  active = true;
}
let clock: AudioContext | undefined;
let envelope: Float32Array, progress: Float32Array;
export function recordingClock(
  context: AudioContext,
  when: number,
  buffer: AudioBuffer,
  at: number,
  length: number,
) {
  clock = context;
  start = when;
  const pcm = buffer.getChannelData(0),
    step = Math.round(buffer.sampleRate * 0.01);
  const frames = Math.ceil(length * 100);
  envelope = new Float32Array(frames);
  progress = new Float32Array(frames);
  // Integrate audible time rather than distributing vowels over silent gaps.
  let spoken = 0;
  for (let i = 0; i < frames; i++) {
    let sum = 0,
      n = 0;
    const offset = Math.round(at * buffer.sampleRate) + i * step;
    for (
      let j = Math.max(0, offset - step);
      j < Math.min(pcm.length, offset + step * 3);
      j += 4
    ) {
      sum += pcm[j] ** 2;
      n++;
    }
    const rms = Math.sqrt(sum / Math.max(1, n));
    envelope[i] = Math.min(1, rms * 16);
    spoken += Math.min(1, rms * 55);
    progress[i] = spoken;
  }
  scale = duration / Math.max(1, spoken);
}
export function closeMouth() {
  active = false;
  clock = undefined;
}
export function mouth() {
  if (!active) return;
  const frame = clock ? Math.floor((clock.currentTime - start) * 100) : 0;
  if (clock && (frame < 0 || frame >= progress.length)) return;
  const gain = clock ? envelope[frame] : 1;
  const u = clock
    ? progress[frame] * scale
    : (performance.now() / 1000 - start) * scale;
  if (u >= duration) return;
  const i = cues.findIndex((c) => c.at > u);
  if (i <= 0) return;
  const a = cues[i - 1],
    b = cues[i];
  const x = Math.min(1, Math.max(0, (u - a.at) / (b.at - a.at)));
  const f = x * x * (3 - 2 * x);
  return {
    open: gain * (a.open + (b.open - a.open) * f),
    round: gain * (a.round + (b.round - a.round) * f),
    wide: gain * (a.wide + (b.wide - a.wide) * f),
  };
}
