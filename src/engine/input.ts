export const keys = new Set<string>();
import motorURL from "./motor.js?url&no-inline";
export let audio: AudioContext, motor: AudioWorkletNode | undefined;
let fallback: OscillatorNode | undefined;
export function startAudio() {
  if (audio) {
    if (audio.state === "suspended") void audio.resume();
    return;
  }
  audio = new AudioContext();
  const highpass = audio.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 29;
  highpass.connect(audio.destination);
  const basic = () => {
    fallback = audio.createOscillator();
    const g = audio.createGain();
    g.gain.value = 0.045;
    fallback.type = "triangle";
    fallback.connect(g).connect(highpass);
    fallback.start();
  };
  if (!audio.audioWorklet) return basic();
  void audio.audioWorklet
    .addModule(motorURL)
    .then(() => {
      motor = new AudioWorkletNode(audio, "rickshaw-engine", {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
      motor.connect(highpass);
    })
    .catch(basic);
}
export function hum(
  speed: number,
  model: number,
  rain: number,
  paused: boolean,
) {
  if (!audio) return;
  speed = Math.abs(speed);
  const throttle =
    !paused && ["KeyW", "KeyS", "ArrowUp", "ArrowDown"].some((k) => keys.has(k))
      ? 1
      : 0;
  motor?.port.postMessage({ speed: paused ? 0 : speed, model, rain, throttle });
  fallback?.frequency.setTargetAtTime(
    43 + speed * 5 + throttle * 20,
    audio.currentTime,
    0.08,
  );
}
export function thunder() {
  if (!audio || audio.state !== "running") return;
  const buffer = audio.createBuffer(
    1,
    Math.floor(audio.sampleRate * 3.8),
    audio.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    level = audio.createGain();
  source.buffer = buffer;
  filter.type = "lowpass";
  const start = audio.currentTime + 1.65;
  filter.frequency.setValueAtTime(225, start);
  filter.frequency.exponentialRampToValueAtTime(64, start + 2.9);
  level.gain.setValueAtTime(0, start);
  level.gain.linearRampToValueAtTime(0.69, start + 0.11);
  level.gain.exponentialRampToValueAtTime(0.28, start + 0.7);
  level.gain.linearRampToValueAtTime(0.48, start + 1);
  level.gain.exponentialRampToValueAtTime(0.001, start + 3.72);
  source.connect(filter).connect(level).connect(audio.destination);
  source.start(start);
}
export function horn(tone: number) {
  startAudio();
  for (const f of [1, 1.248]) {
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = "square";
    o.frequency.value = [361, 480, 294][tone] * f;
    o.connect(g).connect(audio.destination);
    g.gain.value = 0.053;
    g.gain.setTargetAtTime(0.0001, audio.currentTime + 0.28, 0.025);
    o.start();
    o.stop(audio.currentTime + 0.5);
  }
}
window.addEventListener("keydown", (e) => {
  keys.add(e.code);
  startAudio();
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
});
window.addEventListener("pointerdown", startAudio);
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.onblur = () => keys.clear();
