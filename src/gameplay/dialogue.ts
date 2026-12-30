import { playClip, stopClip } from "../engine/speech";
import { prepareLine, boundary, closeMouth } from "./visemes";
import * as g from "./game";

import { jam } from "../world/traffic";

type Line = [string, string];
type Exchange = [Line, Line];
const places = [
  "इंडिया गेट",
  "कनॉट प्लेस",
  "चाँदनी चौक",
  "लाल किला",
  "करोल बाग",
  "राजीव चौक मेट्रो",
  "रिंग रोड",
  "खान मार्केट",
  "पहाड़गंज",
  "मंडी हाउस",
  "मरीन ड्राइव",
];
const weather: Exchange = [
  [
    "इतनी बारिश में रास्ता दिख रहा है?",
    "Itnee baarish mein raastaa dikh rahaa hai?",
  ],
  ["हाँ जी, धीरे चल रहे हैं।", "Haan jee, dheeray chal rahay hain."],
];
const traffic: Exchange = [
  ["ये जाम कब खुलेगा, भैया?", "Yeh jaam kub khulaygaa, bhaiya?"],
  ["आगे वाली बत्ती हरी होने दीजिए।", "Aagay waali battee haree honay deejiye."],
];
const caution: Exchange = [
  ["अरे भैया, ज़रा संभाल के!", "Array bhaiya, zaraa sambhaal kay!"],
  ["माफ़ कीजिए, अब आराम से चलाऊँगा।", "Maaf keejiye, ab aaraam say chalaaunga."],
];
const arrival: Exchange = [
  ["बस, यहीं रोक दीजिए। शुक्रिया!", "Bus, yaheen rok deejiye. Shukriyaa!"],
  ["जी, अपना सामान देख लीजिए।", "Jee, apnaa saamaan dekh leejiye."],
];
const chat: Exchange[] = [
  [
    [
      "दिल्ली की सुबह कितनी अच्छी लगती है।",
      "Dilli kee subah kitnee achhee lagtee hai.",
    ],
    [
      "हाँ जी, अभी तो सड़कें भी खाली हैं।",
      "Haan jee, abhee toh sadkein bhee khaalee hain.",
    ],
  ],
  [
    [
      "रात में तो पूरा बाज़ार जगमगाता है!",
      "Raat mein toh pooraa bazaar jagmagaataa hai!",
    ],
    [
      "हाँ, यहाँ की चाट भी बहुत मशहूर है।",
      "Haan, yahaan kee chaat bhee bahut mashhoor hai.",
    ],
  ],
  [
    ["आगे कहीं चाय मिलेगी?", "Aagay kaheen chaai milegee?"],
    [
      "हाँ जी, मोड़ पर एक बढ़िया दुकान है।",
      "Haan jee, more par ek badhiyaa dukaan hai.",
    ],
  ],
  [
    ["आप रोज़ इसी रास्ते से जाते हैं?", "Aap roz isee raastay say jaatay hain?"],
    [
      "जी, सुबह से शाम तक यहीं चक्कर लगते हैं।",
      "Jee, subah say shaam tak yaheen chakkar lagtay hain.",
    ],
  ],
];
const synth = window.speechSynthesis;
synth?.getVoices();
let enabled = true;
try {
  enabled = localStorage.getItem("delhi-speech") !== "off";
} catch {}
const caption = document.createElement("aside");
caption.id = "caption";
caption.lang = "hi";
caption.className = "panel";
caption.hidden = true;
let pending: Line[] = [],
  until = 0,
  next = 0,
  trip = -1,
  exit = false,
  damage = 0,
  heardRain = false,
  heardJam = false,
  topic = 0;
export let speaker = -1;
let speaking = false,
  token = 0;
function silence() {
  stopClip();
  token++;
  if (speaking) synth?.cancel();
  speaking = false;
}
export function toggleVoice() {
  enabled = !enabled;
  silence();
  try {
    localStorage.setItem("delhi-speech", enabled ? "on" : "off");
  } catch {}
  g.tell(enabled ? "Hindi voice on" : "Voice off • Hindi subtitles on", 2);
}
function play([text, roman]: Line, driver: boolean, t: number) {
  speaker = driver ? -2 : trip;
  if (!caption.isConnected) document.querySelector("main")!.append(caption);
  caption.hidden = false;
  const name = document.createElement("b");
  name.textContent = driver ? "चालक" : "सवारी";
  caption.replaceChildren(name, document.createTextNode(text));
  until = t + Math.max(2.7, roman.length * 0.067);
  prepareLine(text, Math.max(1.35, roman.length * 0.064), !!(enabled && synth));
  if (!enabled) return;
  const shared = [weather, traffic, caution, arrival, ...chat];
  const k = shared.findIndex((pair) => pair[Number(driver)][0] === text);
  const index = driver ? k + 1 : k >= 0 ? places.length + k : g.dest(trip);
  const role = driver ? "driver" : trip % 2 === 0 ? "female" : "rider";
  speaking = true;
  void playClip(
    role,
    index,
    text,
    () => {
      speaking = false;
    },
    () => fallback(text, roman, driver),
  );
}
function fallback(text: string, roman: string, driver: boolean) {
  if (!synth) {
    speaking = false;
    return;
  }
  const voices = synth.getVoices(),
    hi = voices
      .filter((v) => /^hi\b/i.test(v.lang))
      .sort((a, b) => score(b) - score(a));
  function score(v: SpeechSynthesisVoice) {
    return (
      (/natural|neural/i.test(v.name) ? 8 : 0) +
      (/google/i.test(v.name) ? 3 : 0) +
      (/hi-IN/i.test(v.lang) ? 1 : 0)
    );
  }
  const pool = hi.length ? hi : voices.filter((v) => /^en-IN/i.test(v.lang));
  const voice =
    pool.find((v) => v.name.includes(driver ? "Ravi" : "Heera")) ??
    pool[
      (driver ? 0 : 1 + (trip % Math.max(1, pool.length - 1))) %
        Math.max(1, pool.length)
    ];
  const msg = new SpeechSynthesisUtterance(hi.length || !voice ? text : roman);
  msg.lang = voice?.lang ?? "hi-IN";
  if (voice) msg.voice = voice;
  msg.rate = driver ? 0.97 : 1 + ((trip % 3) - 1) * 0.035;
  msg.pitch = driver ? 0.92 : 1.06;
  msg.volume = 0.94;
  const id = ++token;
  speaking = true;
  msg.onstart = () => {
    if (id === token) boundary(0);
  };
  msg.onboundary = (e) => {
    if (id === token && e.name === "word")
      boundary(msg.text.slice(0, e.charIndex).match(/\s+/g)?.length ?? 0);
  };
  msg.onend = msg.onerror = () => {
    if (id === token) {
      speaking = false;
      closeMouth();
    }
  };
  synth.speak(msg);
}
function exchange(lines: Exchange) {
  silence();
  pending = [...lines];
  until = 0;
}
export function dialogue(t: number, raining: boolean, night: boolean) {
  if (g.active >= 0 && g.active !== trip) {
    trip = g.active;
    exit = heardRain = heardJam = false;
    damage = 0;
    next = t + 11;
    topic = 0;
    const to = g.dest(trip);
    exchange([
      [
        "भैया, " + places[to] + " चलेंगे?",
        "Bhaiya, " + g.people[to].name + " chalengay?",
      ],
      ["हाँ जी, बैठिए। मीटर से चलेंगे।", "Haan jee, baithiye. Meter say chalengay."],
    ]);
  }
  if (g.transfer === "exiting" && !exit) {
    exit = true;
    exchange(arrival);
  }
  if (g.active < 0) trip = -1;
  if (speaker !== -1) {
    if (t < until || (speaking && t < until + 3)) return;
    silence();
    speaker = -1;
    caption.hidden = true;
    until = t + 0.28;
    return;
  }
  if (t < until) return;
  if (!pending.length && trip >= 0 && !g.transfer) {
    if (g.damage > damage) {
      damage = g.damage;
      exchange(caution);
    } else if (t >= next) {
      if (jam && !heardJam) {
        heardJam = true;
        exchange(traffic);
      } else if (raining && !heardRain) {
        heardRain = true;
        exchange(weather);
      } else if (topic < 3) {
        exchange(
          chat[
            topic++ === 0 ? (night ? 1 : 2) : topic === 2 ? 3 : night ? 2 : 0
          ],
        );
      }
      next = t + 21;
    }
  }
  if (pending.length) play(pending.shift()!, !pending.length, t);
}
