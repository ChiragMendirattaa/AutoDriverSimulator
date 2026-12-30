import * as T from "three";
import {
  box,
  cyl,
  black,
  canvas,
  texture,
  mat,
  pbr,
  G,
  rnd,
} from "../engine/assets";
let seed = 228;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Interior layers, glazing and baked recess shadows share one texture per bay.
function bay(index: number) {
  const c = canvas(512, 256),
    e = canvas(512, 256);
  const shop = index < 3;
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  fill("#282627", 0, 0, 512, 256);
  const count = shop ? 4 : 3,
    width = 488 / count;
  for (let j = 0; j < count; j++) {
    const x = 12 + j * width;
    const reflection = c.createLinearGradient(0, 0, 0, 256);
    reflection.addColorStop(0, "#233239");
    reflection.addColorStop(0.24, "#829698");
    reflection.addColorStop(1, "#232c33");
    c.fillStyle = reflection;
    c.fillRect(x, 12, width - 6, 228);
    if (shop) {
      fill("#312e29", x, 70, width - 6, 163);
      for (let k = 0; k < 4; k++) {
        for (let i = 0; i < 11; i++)
          fill(
            ["#caa662", "#e7e5cc", "#884332", "#6b8c90", "#ac8056"][
              Math.floor(rand() * 5)
            ],
            x + 4 + i * 10,
            99 + k * 35 - rand() * 12,
            8,
            15 + rand() * 6,
          );
        fill("#867358", x, 115 + k * 35, width - 6, 4);
      }
      fill("#fff9cf", x + 17, 43, width - 42, 4);
    } else {
      const open = rand();
      for (let y = 22; y < open * 176; y += 6)
        fill("#acaa9c", x + 3, y, width - 12, 4);
      for (let i = 0; i < 6; i++) fill("#cdc0a48a", x + i * 4 + 3, 24, 3, 209);
      fill("#171f23", x, 73, width - 6, 6);
      fill("#ccc1ae", x, 79, width - 6, 2);
    }
    for (let i = 0; i < 18; i++)
      fill("#061c2950", x + rand() * (width - 22), 128 + rand() * 45, 14, 110);
    fill("#e0d9ca", x - 4, 10, 3, 230);
    if (shop || rand() > 0.46) {
      e.fillStyle = shop ? "#dbb483" : "#dab892";
      e.fillRect(x, 15, width - 7, 222);
    }
  }
  e.globalCompositeOperation = "multiply";
  e.drawImage(c.canvas, 0, 0);
  const shade = c.createLinearGradient(0, 0, 0, 112);
  shade.addColorStop(0, "#100e0bef");
  shade.addColorStop(1, "#17161000");
  c.fillStyle = shade;
  c.fillRect(0, 0, 512, 112);
  return new T.MeshStandardMaterial({
    map: texture(c),
    emissiveMap: texture(e),
    emissive: 0xffdfae,
    roughness: 0.32,
    metalness: 0.22,
  });
}
const bays = Array.from({ length: 8 }, (_, i) => bay(i));
const plaster = pbr("#fffaf2", "stone", 2);
const shades = ["#9f422d", "#266157", "#bc8835", "#38516d"];
const fan = canvas(192, 128);
fan.fillStyle = "#dbd9cf";
fan.fillRect(0, 0, 192, 128);
fan.fillStyle = "#242e30";
fan.beginPath();
fan.arc(66, 64, 56, 0, 7);
fan.fill();
for (let i = 0; i < 24; i++) {
  fan.fillStyle = "#a3a6a0";
  fan.fillRect(4, 5 + 5 * i, 180, 2);
}
const ac = new T.MeshStandardMaterial({ map: texture(fan) });
export function facade(g: T.Group, h: number, cp: boolean) {
  const shade = shades[Math.floor(rand() * 4)],
    balcony = rand() > 0.5;
  for (let y = 2; y < h - 1; y += 4) {
    const shop = y === 2;
    for (let j = -1; j <= 1; j++) {
      const x = j * 5.6;
      const material =
        bays[shop ? Math.floor(rand() * 3) : 3 + Math.floor(rand() * 5)];
      box(
        g,
        "#514942",
        x,
        y,
        8.02,
        shop ? 5.45 : 4.5,
        shop ? 3.55 : 2.48,
        0.16,
      );
      box(
        g,
        material,
        x,
        y,
        8.115,
        shop ? 5.32 : 4.35,
        shop ? 3.44 : 2.3,
        0.08,
      );
      if (!shop && j === 1 && !cp)
        box(g, ac, x - 2.33, y - 0.68, 8.44, 1.05, 0.69, 0.78);
      if (shop && !cp) {
        box(g, shade, x, 3.37, 8.78, 5.45, 0.11, 1.55).rotation.x = 0.28;
        box(g, shade, x, 3.06, 9.49, 5.44, 0.26, 0.06);
        box(g, "#f4e1b3", x, 2.97, 9.53, 5.44, 0.045, 0.03);
      }
    }
    if (balcony && !shop && !cp) {
      for (let k = 0; k < 4; k++)
        box(g, "#42484b", 0, y - 0.99 + k * 0.24, 9.22, 17.6, 0.045, 0.045);
      for (let k = -4; k <= 4; k++)
        box(g, black, k * 2.17, y - 0.84, 9.22, 0.054, 1.28, 0.05);
    }
    box(g, cp ? "#fff9ec" : "#bfb4a2", 0, y + 1.55, 8.5, 18, 0.26, 1.55);
  }
  for (const s of [-1, 1]) {
    box(g, plaster, s * 8.66, h / 2, 8.08, 0.38, h, 0.45);
    box(g, "#5b5f5c", s * 8.27, h / 2, 8.25, 0.083, h, 0.11);
  }
  box(g, plaster, 0, h + 0.53, 7.98, 17.92, 0.76, 0.3);
  if (!cp) {
    const x = rand() * 10 - 5;
    cyl(g, "#323a3a", x, h + 1.32, 3, 2, 2.33);
    for (let i = 0; i < 4; i++)
      cyl(g, "#202928", x, h + 0.52 + i * 0.57, 3, 2.1, 0.1);
    box(g, "#c7b29d", -x, h + 1, 1, 4.1, 2, 4);
  }
}
export function lightWindows(night: boolean) {
  bays.forEach(
    (m, i) =>
      (m.emissiveIntensity = night ? (i < 3 ? 2.4 : 1.6) : i < 3 ? 0.46 : 0.08),
  );
}

// Generate a leaf spray with a branching silhouette and space between leaflets.
const sprig = canvas(512, 512);
function twig(x: number, y: number, theta: number, len: number, depth: number) {
  const u = x + Math.cos(theta) * len,
    v = y + Math.sin(theta) * len;
  sprig.strokeStyle = "#655236";
  sprig.lineWidth = depth * 1.2 + 0.8;
  sprig.beginPath();
  sprig.moveTo(x, y);
  sprig.lineTo(u, v);
  sprig.stroke();
  if (depth > 0) {
    for (const s of [-1, 0, 1])
      twig(
        u,
        v,
        theta + s * (0.39 + rand() * 0.63),
        len * (0.61 + rand() * 0.19),
        depth - 1,
      );
  } else
    for (let j = 0; j < 13; j++) {
      sprig.fillStyle = ["#e6efb9", "#a8bf71", "#789855", "#d9f3a8", "#94b568"][
        Math.floor(rand() * 5)
      ];
      sprig.beginPath();
      sprig.ellipse(
        u + rand() * 47 - 24,
        v + rand() * 45 - 23,
        3 + rand() * 7,
        1.8 + rand() * 3,
        theta + rand() * 2,
        0,
        7,
      );
      sprig.fill();
    }
}
for (let i = 0; i < 7; i++) twig(256, 274, i * 0.898, 64, 3);
for (let i = 0; i < 11; i++)
  twig(
    256 + rand() * 52 - 26,
    260 + rand() * 45 - 23,
    i * 2.41,
    15 + rand() * 23,
    2,
  );
const foliage = texture(sprig);
const leaves = ["#73723c", "#575a34", "#ab9f53"].map((color) => {
  const m = new T.MeshStandardMaterial({
    map: foliage,
    alphaTest: 0.36,
    color,
    side: T.DoubleSide,
  });
  m.name = "leaves";
  return m;
});
const bark = pbr("#745342", "stone", 3),
  branch = new T.CylinderGeometry(0.32, 0.54, 1, 7),
  plane = new T.PlaneGeometry();
function limb(g: T.Group, a: T.Vector3, b: T.Vector3, w: number) {
  const p = a.clone().lerp(b, 0.5);
  const mesh = box(g, bark, p.x, p.y, p.z, w, a.distanceTo(b), w, branch);
  mesh.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    b.clone().sub(a).normalize(),
  );
}
export const treeCrowns: T.Vector3[] = [];
export function roadsideTree(town: T.Group, x: number, z: number, size = 1) {
  const h = (4.3 + rand() * 3.2) * size,
    r = (2.1 + rand() * 1.52) * size;
  treeCrowns.push(new T.Vector3(x, h, z));
  const base = new T.Vector3(x, 0, z),
    fork = new T.Vector3(x + rand() - 0.5, h * 0.55, z + rand() - 0.5);
  limb(town, base, fork, 0.54);
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4,
      reach = r * (0.4 + rand() * 0.45);
    const end = new T.Vector3(
      fork.x + Math.cos(a) * reach,
      h * (0.8 + 0.3 * rand()),
      fork.z + Math.sin(a) * reach,
    );
    const mid = fork.clone().lerp(end, 0.53);
    mid.y -= rand() * 0.55;
    limb(town, fork, mid, 0.21);
    limb(town, mid, end, 0.13);
    for (let k = 0; k < 4; k++) {
      const u = a + k * 2.4,
        w = r * (1.04 + 0.58 * rand());
      const m = box(
        town,
        leaves[(j + (k % 2)) % 3],
        end.x + 0.79 * Math.cos(u),
        end.y + rand() * 1.9 - 0.56,
        end.z + 0.79 * Math.sin(u),
        w,
        w * 0.88,
        1,
        plane,
      );
      m.rotation.set(rand() * 1.9 - 0.95, u, rand() * 2);
    }
  }
}
