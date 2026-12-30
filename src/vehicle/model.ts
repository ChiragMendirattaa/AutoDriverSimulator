import { swatch } from "../engine/finishes";
import * as T from "three";
import {
  G,
  box,
  cyl,
  oval,
  black,
  chrome,
  paint,
  pbr,
  glass,
  lit,
  label,
  shadow,
  canvas,
  texture,
} from "../engine/assets";
import { wear } from "./damage";
import { speed, body, vehicle, steer, braking } from "./physics";
import { face } from "../world/humans";
import { driver, moveHands } from "./driver";
import { cockpit, instrumentUpdate } from "./cockpit";
import { beam } from "../shaders/effects";
export const auto = new G(),
  bars = new G(),
  wheels = [new G(), new G(), new G()];
function lens(color: string) {
  const c = canvas(128, 64),
    gradient = c.createRadialGradient(64, 29, 4, 64, 32, 75);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.58, "#d3d3d3");
  gradient.addColorStop(1, "#474747");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 128; i += 7) {
    c.fillStyle = "#00000065";
    c.fillRect(i, 0, 2, 64);
    c.fillStyle = "#ffffff9c";
    c.fillRect(i + 2, 0, 1, 64);
  }
  for (let j = 0; j < 64; j += 8) {
    c.fillStyle = "#00000055";
    c.fillRect(0, j, 128, 2);
  }
  const map = texture(c);
  return new T.MeshPhysicalMaterial({
    color,
    map,
    emissive: color,
    emissiveMap: map,
    emissiveIntensity: 0.32,
    clearcoat: 1,
    roughness: 0.27,
  });
}
const indicator = lens("#f0750a"),
  reverse = lens("#dbe5df");
const green = paint("#009856"),
  roof = pbr("#ffbc09", "cloth", 6),
  brake = lens("#ef0b06"),
  light = lit("#fff5bd");
const roofSign = label("AUTO", "#ffc300", "#111"),
  centerStop = lit("#ff1508", 0.1),
  rearLight = new T.PointLight(0xff1607, 0, 3.8, 2);
const sides = [-1, 1];
export const rider = new G(),
  under = new T.PointLight(0x24fff1, 0, 2),
  head = new T.SpotLight(0xffedbe, 0, 33, 0.49, 0.58);
const cones = new G(),
  fog = new G(),
  decal = box(
    auto,
    label("दिल्ली दिलवालों की", "#007641"),
    0,
    0.23,
    1.349,
    1,
    0.185,
    0.018,
  );
const ctx = canvas(256, 96),
  meter = texture(ctx);
export function model() {
  auto.add(bars, rider, under, head, head.target, cones, fog);
  rearLight.position.set(0, 0.04, 1.99);
  auto.add(rearLight);
  under.position.y = -0.18;
  head.castShadow = true;
  head.shadow.mapSize.set(512, 512);
  head.shadow.camera.near = 0.29;
  head.shadow.camera.far = 32;
  head.shadow.bias = -0.00036;
  head.shadow.normalBias = 0.023;
  head.shadow.radius = 2.65;
  head.shadow.autoUpdate = false;
  head.shadow.needsUpdate = true;
  head.position.set(0, 0.35, -1.39);
  head.target.position.set(0, -0.7, -10);
  shadow(auto, 3.8, 4.8).position.set(-0.45, -0.465, 0.24);
  shadow(auto, 2.48, 3.5).position.set(0, -0.45, 0.39);
  box(auto, black, 0, -0.14, 0, 1.45, 0.17, 2.6, 0.08);
  box(auto, green, 0, 0.245, 1.02, 1.55, 0.82, 0.65, 0.13);
  box(auto, green, 0, 0.2, -1.03, 1.45, 0.8, 0.56, 0.18);
  const fabric = (x: number, y: number, w: number, h: number) => {
    const panel = roof.clone();
    panel.color = roof.color;
    panel.map = swatch(x, y, w, h, true);
    return panel;
  };
  const upright = fabric(660, 612, 30, 89);
  box(auto, fabric(691, 538, 198, 51), 0, 1.36, 0.04, 1.64, 0.32, 2.71, 0.15);
  box(
    auto,
    fabric(656, 703, 271, 21),
    0,
    0.532,
    1.18,
    1.59,
    0.267,
    0.38,
    0.068,
  );
  box(auto, fabric(662, 568, 255, 36), 0, 1.291, 1.18, 1.59, 0.24, 0.38, 0.08);
  for (const s of [-1, 1]) {
    box(auto, upright, s * 0.66, 0.926, 1.18, 0.27, 0.717, 0.38, 0.064);
    box(auto, black, s * 0.557, 0.933, 1.372, 0.066, 0.555, 0.041, 0.017);
    for (const y of [0.69, 1.174])
      box(auto, black, 0, y, 1.372, 1.14, 0.055, 0.041, 0.017);
    box(auto, chrome, s * 0.572, 0.202, 1.32, 0.235, 0.465, 0.035, 0.012);
    box(auto, black, s * 0.62, -0.237, 1.22, 0.28, 0.29, 0.044);
  }
  box(
    auto,
    new T.MeshPhysicalMaterial({
      color: 0x34555a,
      transparent: true,
      opacity: 0.54,
      roughness: 0.2,
      depthWrite: false,
    }),
    0,
    0.934,
    1.372,
    1.078,
    0.452,
    0.01,
  );
  box(auto, black, 0, 1.225, 1.379, 1.56, 0.013, 0.014);
  box(auto, black, 0, 0.513, 1.379, 1.55, 0.013, 0.013);
  box(auto, centerStop, 0, 1.248, 1.4, 0.408, 0.036, 0.038, 0.012);
  for (const s of sides) {
    box(auto, "#ae7726", s * 0.531, 1.337, 1.398, 0.009, 0.197, 0.008);
    for (let i = 0; i < 6; i++)
      oval(
        auto,
        chrome,
        s * (0.09 + 0.115 * i),
        0.473,
        1.409,
        0.017,
        0.017,
        0.009,
      );
    for (const y of [0.04, 0.327])
      oval(auto, chrome, s * 0.474, y, 1.362, 0.023, 0.023, 0.012);
  }
  const shell = new G();
  shell.position.set(0, -0.072, -0.22);
  auto.add(shell);
  oval(shell, "#526572", 0, 0.574, 0, 0.51, 0.72, 0.32);
  const driverHead = face(3);
  driverHead.name = "driverFace";
  driverHead.position.set(0, 0.954, 0);
  driverHead.rotation.y = Math.PI;
  shell.add(driverHead);
  cyl(shell, "#97573c", 0, 0.821, 0, 0.124, 0.16);
  shell.name = "seatedDriver";
  for (const s of [-1, 1])
    oval(
      shell,
      "#526572",
      s * 0.237,
      0.509,
      0.023,
      0.161,
      0.545,
      0.144,
    ).rotation.z = s * 0.31;

  for (let i = 0; i < 3; i++)
    box(auto, chrome, 0, 0.82 + i * 0.12, 1.415, 1.03, 0.016, 0.015);
  for (const s of sides) {
    box(auto, black, s * 0.767, 0.31, 1.16, 0.036, 0.36, 0.045);
    cyl(auto, chrome, s * 0.724, 0.89, 1.347, 0.028, 0.71);
    for (let j = 0; j < 4; j++)
      oval(auto, chrome, s * 0.723, 0.58 + j * 0.21, 1.365, 0.035, 0.035, 0.03);
    box(auto, black, s * 0.598, -0.153, 0.98, 0.31, 0.32, 0.08);
  }
  for (let j = 0; j < 5; j++)
    box(auto, "#00482f", 0, 0.354 + j * 0.021, 1.349, 0.8, 0.011, 0.014);
  box(auto, black, 0, 0.487, 1.376, 1.56, 0.065, 0.06);
  box(
    auto,
    new T.MeshStandardMaterial({
      map: swatch(652, 837, 279, 12),
      metalness: 0.38,
      roughness: 0.55,
    }),
    0,
    -0.145,
    1.38,
    1.65,
    0.09,
    0.12,
    0.035,
  );
  box(
    auto,
    label("DL 1R 4626", "#ffbd15", "#171714", 89),
    0,
    -0.003,
    1.36,
    0.54,
    0.15,
    0.05,
  );
  box(
    auto,
    label("CNG", "#f1ffd7", "#188441", 100),
    0.587,
    0.626,
    1.398,
    0.21,
    0.107,
    0.02,
  );
  box(auto, roofSign, 0, 1.56, -0.92, 0.42, 0.16, 0.2);
  box(auto, glass, 0, 0.87, -1.135, 1.36, 0.85, 0.03).rotation.x = 0.23;
  box(auto, black, 0, 0.48, -0.96, 1.3, 0.12, 0.46, 0.04);
  box(auto, black, -0.25, 0.66, -0.87, 0.39, 0.22, 0.16, 0.03);
  box(
    auto,
    new T.MeshBasicMaterial({ map: meter }),
    -0.25,
    0.66,
    -0.785,
    0.363,
    0.18,
    0.016,
  );
  bars.position.set(0, 0.49, -0.65);
  cyl(bars, chrome, 0, -0.22, 0, 0.062, 0.63);
  box(bars, chrome, 0, 0, 0, 0.86, 0.051, 0.06);
  box(auto, black, 0, 0.11, 0.54, 1.29, 0.28, 0.49, 0.09);
  box(auto, black, 0, 0.34, 0.83, 1.34, 0.58, 0.14, 0.064);
  box(auto, black, 0, 0.12, -0.22, 0.63, 0.22, 0.48, 0.09);
  for (const s of sides) {
    box(bars, black, s * 0.42, 0, 0, 0.24, 0.075, 0.076, 0.027);
    box(auto, black, s * 0.69, 0.88, -1.14, 0.056, 0.86, 0.063).rotation.x =
      0.23;
    cyl(auto, chrome, s * 0.73, 0.73, 0.1, 0.046, 1.22);
    box(auto, green, s * 0.71, 0.14, 0.86, 0.12, 0.63, 0.45, 0.055);
    box(auto, roof, s * 0.746, 0.91, 0.91, 0.105, 0.91, 0.55, 0.05);
    box(auto, black, s * 0.757, 1.22, 0.08, 0.052, 0.06, 2.44);
    box(auto, chrome, s * 0.74, 0.08, -0.32, 0.051, 0.048, 1.1);
    box(auto, black, s * 0.609, 0.202, 1.326, 0.192, 0.423, 0.06, 0.03);
    for (let j = 0; j < 3; j++)
      box(
        auto,
        [reverse, brake, indicator][j],
        s * 0.61,
        0.08 + j * 0.122,
        1.36,
        0.15,
        0.098,
        0.04,
        0.016,
      );
    cyl(auto, chrome, s * 0.79, 0.87, -1, 0.025, 0.44).rotation.z = s * 0.86;
    oval(auto, black, s * 0.97, 0.99, -1, 0.265, 0.326, 0.094).rotation.y =
      -s * 0.42;
    oval(auto, light, s * 0.46, 0.16, -1.297, 0.284, 0.284, 0.127);
    oval(fog, light, s * 0.56, -0.03, -1.27, 0.147, 0.127, 0.12);
    const cone = new T.Mesh(new T.ConeGeometry(1.48, 8, 24, 1, true), beam());
    cone.rotation.x = 1.49;
    cone.position.set(s * 0.46, -0.15, -5.3);
    cones.add(cone);
  }
  cockpit(auto, bars);
  driver(auto, bars);
  const rubber = canvas(512, 128);
  rubber.fillStyle = "#302e2c";
  rubber.fillRect(0, 0, 512, 128);
  for (let j = 0; j < 4; j++) {
    rubber.fillStyle = "#0e0e0e";
    rubber.fillRect(0, j * 32, 512, 6);
    for (let i = 0; i < 32; i++) {
      const x = i * 16,
        y = j * 32 + 4;
      rubber.strokeStyle = "#151414";
      rubber.lineWidth = 4;
      rubber.beginPath();
      rubber.moveTo(x, y);
      rubber.lineTo(x + (j % 2 ? 8 : -8), y + 29);
      rubber.stroke();
    }
  }
  const tread = texture(rubber);
  const tire = new T.MeshStandardMaterial({
    map: tread,
    bumpMap: tread,
    bumpScale: 0.012,
    roughness: 0.87,
  });
  for (const wheel of wheels) {
    for (const [r, w, m] of [
      [0.52, 0.175, tire],
      [0.324, 0.19, chrome],
      [0.23, 0.2, black],
      [0.14, 0.22, chrome],
    ] as const)
      cyl(wheel, m, 0, 0, 0, r, w).rotation.z = Math.PI / 2;
    box(wheel, chrome, 0, 0, 0, 0.21, 0.04, 0.29);
  }
}
export function customize(options: number[]) {
  const [p, r, u, f, , d] = options;
  green.color.set(["#00613c", "#22252c", "#0a68b1"][p]);
  green.metalness = [0.29, 0.08, 0.84][p];
  green.roughness = p === 1 ? 0.95 : 0.29;
  green.clearcoat = p === 1 ? 0 : 1;
  roof.color.set(["#ffbf09", "#842435", "#183546"][r]);
  under.intensity = u * 3;
  fog.visible = !!f;
  decal.material.dispose();
  decal.material = label(
    ["दिल्ली दिलवालों की", "HORN OK PLEASE", "फिर मिलेंगे"][d],
    ["#006c41", "#191c24", "#104485"][p],
    "#fff5c8",
    83,
  );
}
let last = -1;
export function sync(night: boolean, fare: number, quality: number) {
  auto.position.copy(body.position);
  auto.quaternion.copy(body.quaternion);
  instrumentUpdate();
  bars.rotation.y = steer;
  moveHands(bars);
  const reversing = speed < -0.3;
  roofSign.emissiveIntensity = night ? 0.95 : 0.32;
  centerStop.emissiveIntensity = braking ? 10 : night ? 0.85 : 0.08;
  reverse.emissiveIntensity = reversing ? 5 : 0.035;
  rearLight.color.set(reversing ? 0xfff2db : 0xff1205);
  rearLight.intensity = reversing ? 1.65 : braking ? 2.35 : night ? 0.31 : 0;
  brake.emissiveIntensity = braking ? 12 : night ? 3.8 : 0.43;
  light.emissiveIntensity = night ? 5 * wear.lights : 0.25;
  head.intensity = night ? wear.lights * (fog.visible ? 285 : 175) : 0;
  cones.visible = night && quality === 0;
  wheels.forEach((w, i) => {
    vehicle.updateWheelTransform(i);
    const t = vehicle.wheelInfos[i].worldTransform;
    w.position.copy(t.position);
    w.quaternion.copy(t.quaternion);
  });
  if (last !== fare) {
    ctx.fillStyle = "#081318";
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = "#55ffc6";
    ctx.font = "bold 15px monospace";
    ctx.fillText("FARE   •   INR", 12, 21);
    ctx.fillStyle = fare ? "#ffe986" : "#6cdcde";
    ctx.fillText(fare ? "HIRED" : "FREE", 196, 21);
    ctx.fillStyle = "#3f665f";
    ctx.fillRect(10, 29, 235, 2);
    ctx.fillStyle = "#83ffb0";
    ctx.font = "bold 51px monospace";
    ctx.fillText("₹" + fare + ".00", 13, 80, 230);
    meter.needsUpdate = true;
    last = fare;
  }
}
