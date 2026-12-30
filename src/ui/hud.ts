import "./style.css";
import { jam } from "../world/traffic";
import * as g from "../gameplay/game";
import { state as s } from "../gameplay/game";
import { speed } from "../vehicle/physics";
import { customize } from "../vehicle/model";
import { colorGrades } from "../shaders/colorGrade";
import {
  resize,
  setOcclusion,
  setMotionBlur,
  setColorGrade,
} from "../engine/render";
import { drawMap, waypoint } from "./map";
import { length } from "../world/roads";
export function chooseGrade(index: number) {
  s.colorGrade = index;
  setColorGrade(index);
  g.save();
}
const el = (id: string) => document.getElementById(id)!;
const icon = (path: string) =>
  '<svg viewBox="0 0 24 24"><path d="' + path + '"/></svg>';
const sun = icon(
  "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
);
const control = (k: string, name: string, style = "") =>
  `<button class="${style}" data-code="Key${k}"><kbd>${k}</kbd>${name}</button>`;
document.querySelector("main")!.innerHTML = `
<header><div class="brand panel"><svg viewBox="0 0 54 44" fill="#ffcd39"><path d="M7 6Q8 3 14 3h24q5 0 7 5l6 15H5zm4 3-1 11h15V9zm18 0v11h16L40 9z" fill-rule="evenodd"/><path fill="#48deb0" d="M5 25h46v10h-4a7 7 0 0 0-14 0H20a7 7 0 0 0-14 0H3z"/><circle cx="13" cy="36" r="5"/><circle cx="40" cy="36" r="5"/></svg><div><b>DELHI <em>AUTO</em></b><small>Driver Simulator</small></div></div>
<div class="actions panel"><button data-code="KeyT" title="Advance time (T)"><em id="sky"></em><span id="time"></span></button><i class="sep"></i><span class="money">${icon("M3 7v-1l14-3v4M3 7h18v13H3zM21 11h-6v5h6")}<span id="cash"></span></span><i class="sep"></i><span><em>★</em> <span id="rating"></span></span><i class="sep"></i><button data-code="KeyQ" title="Settings and controls (Q)">${icon("M3 6h4m5 0h9M3 18h9m5 0h4M3 12h11m5 0h2M12 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M19 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0")}</button></div></header>
<section class="panel" id="offer" hidden></section>
<button class="panel" id="mini" data-code="KeyM"><canvas width="460" height="292" id="radar"></canvas><span class="north">N</span><span id="trafficStatus" hidden>Slow traffic</span><div class="row"><span id="zone"></span><kbd>M</kbd></div></button>
<section class="panel" id="dash"><div class="dial"><svg viewBox="0 0 200 125" fill="none" stroke-linecap="round"><path d="M15 106 A86 86 0 1 1 185 106" stroke="#384955" stroke-width="10"/><path d="M15 106 A86 86 0 1 1 185 106" stroke="#ffcb39" stroke-width="10" pathLength="100" id="arc"/><path d="M27 104 A74 74 0 1 1 173 104" stroke="#9daab4" stroke-dasharray="1 10" stroke-width="3"/></svg><div><b id="speed"></b><small>km/h</small></div></div>
<div class="stats"><small>Fare meter</small><strong id="fare"></strong></div><div class="row fuel"><span id="fuelType">CNG</span><div class="bar"><i id="gas"></i></div><span id="percent"></span></div></section>
<footer class="panel">${'<button data-code="KeyQ"><kbd>WASD</kbd>Drive</button>' + control("C", "Camera") + control("H", "Horn") + control("G", "Garage") + control("R", "Rain") + control("M", "Map")}</footer><div id="toast" class="panel" hidden></div><div id="overlay" hidden></div>`;
export let modal = "";
const tierNames = [
  "Engine & top speed",
  "Pickup torque",
  "Brakes",
  "Suspension",
  "Tank capacity",
  "VIP meter",
];
const styles = [
  ["Body paint", "Delhi green", "Matte black", "Metallic blue"],
  ["Canopy", "Yellow", "Maroon", "Navy"],
  ["Underglow", "Off", "Aqua LED"],
  ["Fog lamps", "Off", "On"],
  ["Horn", "Classic", "High", "Deep"],
  ["Rear decal", "दिल्ली दिलवालों की", "Horn OK Please", "फिर मिलेंगे"],
];
const names = ["Classic 2-Stroke", "Modern CNG", "High-Torque Electric"];
const money = () => "₹" + s.cash.toLocaleString("en-IN");
function garage() {
  return `<h3>${names[s.model]} · ${s.health}% condition</h3>
 <div class="row"><button id="repair">Repair · ₹${(100 - s.health) * 3}</button><button id="vehicle" ${g.active >= 0 ? "disabled" : ""}>${s.owned < 2 ? "Unlock " + names[s.owned + 1] + " · ₹" + (s.owned + 1) * 1500 : "Switch vehicle"}</button>${s.owned === 1 && g.active < 0 ? '<button id="switch">Cycle owned</button>' : ""}</div>
  <div class="muted" role="status" id="garageStatus">${g.active >= 0 ? "Vehicle changes unlock after drop-off. Meter upgrades apply to the next ride." : ""}</div>
 <h3>Performance</h3>${tierNames.map((name, i) => `<div class="item">${name}<i>${"▰".repeat(s.tiers[i]) + "▱".repeat(5 - s.tiers[i])}</i><button data-tier="${i}">${s.tiers[i] === 5 ? "MAX" : "+ ₹" + (s.tiers[i] + 1) * 120}</button></div>`).join("")}
 <h3>Customization · ₹50 per change</h3><div class="grid">${styles.map(([title, ...opts], i) => `<button data-style="${i}"><small>${title}</small>${opts[s.style[i]]} ›</button>`).join("")}</div>`;
}
let lastHour = 8,
  isWet = false;
export function dialog(name: string) {
  modal = name;
  document.body.classList.toggle("dialog-open", !!name);
  const o = el("overlay");
  o.hidden = !name;
  if (!name) {
    o.innerHTML = "";
    return;
  }
  o.innerHTML = `<article class="panel"><div class="row"><h2>${name === "map" ? "Delhi map" : name === "garage" ? "Garage" : "Drive settings"}</h2><span class="money">${money()}</span><button class="close" data-code="Escape">✕</button></div>${
    name === "garage"
      ? garage()
      : name === "map"
        ? `<button data-code="KeyB" style="margin-top:10px;width:100%" class="gold">B　Marine Drive · Sunset visit</button><button data-code="KeyN" style="margin-top:6px;width:100%">N　Chandni Chowk · Night market</button><canvas id="full" width="850" height="850"></canvas><div class="muted"><em>● Passengers</em>　 G · IGL station　 ${g.active >= 0 ? "Active fare • route locked" : "Click to set a waypoint"}</div>`
        : `<h3>Graphics quality</h3><div class="row">${["Low", "Medium", "Ultra"].map((v, i) => `<button class="${s.quality === i ? "gold" : ""}" data-quality="${i}">${v}</button>`).join("")}</div>
 <div class="row" style="margin-top:10px">Ambient occlusion<button id="occlusion" aria-pressed="${s.occlusion && s.quality > 0}" ${s.quality === 0 ? "disabled" : ""}>${s.quality === 0 ? "Off on Low" : s.occlusion ? "On" : "Off"}</button></div>
 <div class="row" style="margin-top:10px">Motion blur<button id="motionBlur" ${s.quality === 0 ? "disabled" : ""}>${s.quality === 0 ? "Off on Low" : ["Off", "Normal", "Strong"][s.motionBlur]}</button></div>
 <h3>Color grade · K</h3><div class="row">${colorGrades.map((title, i) => `<button data-grade="${i}" aria-pressed="${s.colorGrade === i}" class="${s.colorGrade === i ? "gold" : ""}">${title}</button>`).join("")}</div>
 <h3>Passenger conversation</h3><div class="row">${control("L", "Toggle Hindi voice")}<span class="muted">Subtitles stay on</span></div><h3>Environment</h3><div class="row">${control("J", "Wipers") + control("R", "Toggle rain") + control("T", "Advance 4 hours")}</div>
 <h3>Controls</h3><div class="muted">P · Parked street views of vendors and traffic police</div><div class="muted">WASD or arrows · Drive and reverse　 Space · Handbrake<br>E · Accept　 X · Decline　 F · Fill at IGL　 V · Recover vehicle<br>C · Change view　 Drag / scroll · Orbit and zoom<br>G · Garage when parked　 M · Map　 H · Horn　 Q · Settings<br>B · Visit Marine Drive at sunset while parked between fares</div>`
  }</article>`;
  if (name === "map") {
    const c = el("full") as HTMLCanvasElement;
    drawMap(c, true);
    c.onclick = (e) => {
      waypoint(e, c);
      dialog("");
    };
  }
  o.onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (!b || b.dataset.code) return;
    const { quality, tier, style } = b.dataset;
    if (b.dataset.grade !== undefined) chooseGrade(Number(b.dataset.grade));
    if (b.id === "motionBlur") {
      s.motionBlur = (s.motionBlur + 1) % 3;
      setMotionBlur(s.motionBlur);
      g.save();
    }
    if (b.id === "occlusion") {
      s.occlusion = !s.occlusion;
      setOcclusion(s.occlusion);
      g.save();
    }
    if (quality) {
      s.quality = +quality;
      resize(s.quality);
      g.save();
    }
    if (g.active >= 0 && (b.id === "vehicle" || b.id === "switch")) return;
    const cost =
      tier !== undefined
        ? s.tiers[+tier] < 5
          ? 120 * (1 + s.tiers[+tier])
          : 0
        : style !== undefined
          ? 50
          : b.id === "repair"
            ? 3 * (100 - s.health)
            : b.id === "vehicle" && s.owned < 2
              ? 1500 * (s.owned + 1)
              : 0;
    if (cost > s.cash) {
      set(
        "garageStatus",
        "Insufficient balance • You need ₹" + (cost - s.cash) + " more",
      );
      el("garageStatus").scrollIntoView({ block: "nearest" });
      return;
    }
    if (tier && s.tiers[+tier] < 5)
      g.spend(120 * (1 + s.tiers[+tier]), () => {
        s.tiers[+tier]++;
        g.refreshQuote();
      });
    if (style)
      g.spend(50, () => {
        s.style[+style] = (s.style[+style] + 1) % (styles[+style].length - 1);
        customize(s.style);
      });
    if (b.id === "repair") g.repair();
    if (b.id === "switch" || (b.id === "vehicle" && s.owned === 2)) {
      s.model = (s.model + 1) % (s.owned + 1);
      g.save();
    } else if (b.id === "vehicle")
      g.spend((s.owned + 1) * 1500, () => (s.model = ++s.owned));
    dialog(name);
  };
}
let lastOffer = "";
function set(id: string, value: string) {
  if (el(id).textContent !== value) el(id).textContent = value;
}
let lastRadar = -100;
export function hud(hour: number, storm: boolean, cam: number) {
  const number = Math.round(Math.abs(speed) * 3.6),
    fuel = Math.round((100 * s.fuel) / g.capacity());
  set("cash", money());
  set("rating", s.rating.toFixed(1));
  set("speed", (speed < -0.3 ? "−" : "") + number);
  set("fare", "₹" + g.fare.toFixed(2));
  set("percent", fuel + "%");
  set("fuelType", s.model === 2 ? "EV" : "CNG");
  el("arc").setAttribute(
    "stroke-dasharray",
    Math.min(100, number / 1.05) + " 100",
  );
  el("gas").style.width = fuel + "%";
  set(
    "time",
    [Math.floor(hour), Math.floor((hour % 1) * 60)]
      .map((v) => String(v).padStart(2, "0"))
      .join(":"),
  );
  if (
    !el("sky").innerHTML ||
    storm !== isWet ||
    Math.floor(hour) !== Math.floor(lastHour)
  )
    el("sky").innerHTML = storm ? "☂" : hour < 6 || hour >= 18 ? "☾" : sun;
  lastHour = hour;
  isWet = storm;
  if (performance.now() - lastRadar >= 65) {
    drawMap(el("radar") as HTMLCanvasElement, false);
    lastRadar = performance.now();
  }
  const near = g.people
    .slice()
    .sort((a, b) => a.p.distanceTo(g.pos) - b.p.distanceTo(g.pos))[0];
  set("zone", near.name);
  el("trafficStatus").hidden = !jam;
  const i = Math.max(g.request, g.active),
    active = g.active >= 0,
    offer = el("offer");
  offer.hidden = i < 0;
  const id = [i, active, g.dest(i), g.transfer, g.estimate].join();
  if (id !== lastOffer && i >= 0)
    offer.innerHTML = `<div class="row"><span class="tag">${g.transfer || (active ? "Trip in progress" : "Fare request")}</span><small id="distance"></small></div><div class="route"><div>${g.people[i].name}</div><div>${g.people[g.dest(i)].name}</div></div>${g.transfer ? '<div class="muted">Vehicle held at stop</div>' : active ? '<div class="muted">Stop within 13 m to drop off</div>' : `<div class="row price"><b>₹${g.estimate}</b>est. <span>incl. ₹${g.bonus} rush bonus</span></div><div class="row">${control("E", "Accept", "gold") + control("X", "Skip")}</div>`}`;
  lastOffer = id;
  if (i >= 0)
    set(
      "distance",
      g.transfer
        ? ""
        : active
          ? Math.ceil(length(g.path)) + " m"
          : g.km.toFixed(2) + " km",
    );
  const msg =
    g.messageTime > 0
      ? g.notice
      : !s.health || !s.fuel
        ? "V · Emergency recovery"
        : g.atPump()
          ? "F · Refill at IGL"
          : cam === 2
            ? "Drag to orbit • Scroll to zoom"
            : "";
  el("toast").hidden = !msg;
  set("toast", msg);
}
