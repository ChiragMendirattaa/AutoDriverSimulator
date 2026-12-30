import { audio, startAudio } from "./input";
import { prepareLine, recordingClock, closeMouth } from "../gameplay/visemes";
type Role = "driver" | "female" | "rider";
type Bank = { samples: AudioBuffer; clips: [number, number][] };
const banks = new Map<Role, Promise<Bank>>();
function load(role: Role) {
  const file = import.meta.env.BASE_URL + "speech/" + role;
  const old = banks.get(role);
  if (old) return old;
  const promise = Promise.all([
    fetch(file + ".mp3")
      .then((r) => r.arrayBuffer())
      .then((data) => audio.decodeAudioData(data)),
    fetch(file + ".json").then((r) => r.json() as Promise<Bank["clips"]>),
  ]).then(([samples, clips]) => ({ samples, clips }));
  banks.set(role, promise);
  return promise;
}
let live: AudioBufferSourceNode | undefined,
  serial = 0;
export function stopClip() {
  serial++;
  if (live) {
    live.onended = null;
    live.stop();
    live.disconnect();
    live = undefined;
  }
  closeMouth();
}
export async function playClip(
  role: Role,
  index: number,
  text: string,
  done: () => void,
  failed: () => void,
) {
  const ticket = ++serial;
  try {
    startAudio();
    const { samples, clips } = await load(role);
    if (ticket !== serial) return;
    const [at, duration] = clips[index];
    const source = audio.createBufferSource(),
      gain = audio.createGain();
    source.buffer = samples;
    const now = audio.currentTime + 0.025;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.97, now + 0.016);
    gain.gain.setValueAtTime(0.97, now + duration - 0.03);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.connect(gain).connect(audio.destination);
    live = source;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (ticket === serial) {
        live = undefined;
        closeMouth();
        done();
      }
    };
    prepareLine(text, duration, false);
    recordingClock(audio, now, samples, at, duration);
    source.start(now, at, duration);
  } catch {
    if (ticket === serial) failed();
  }
}
