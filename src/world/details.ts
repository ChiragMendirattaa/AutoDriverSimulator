import { G, box, cyl, oval, label, chrome, lit } from "../engine/assets";
import { streets } from "./roads";
import { obstacle } from "../vehicle/physics";

export const stalls: { x: number; z: number; side: number; kind: number }[] =
  [];
const counterLight = lit("#ffcf87", 0);
const stallSigns: ReturnType<typeof label>[] = [];
export function lightStalls(night: boolean) {
  counterLight.emissiveIntensity = night ? 5 : 0.08;
  for (const sign of stallSigns) sign.emissiveIntensity = night ? 1.65 : 0.32;
}
export function details(town: InstanceType<typeof G>) {
  const tea = label("दिल्ली चाय  •  CHAI", "#92271b", "#fff5c5", 56);
  const fruit = label("ताज़े फल  •  FRUIT", "#125d40", "#fff5c5", 57);
  const dtc = label("दिल्ली परिवहन  •  DTC", "#bd2834", "white", 55);
  const tag = label("चाय   ₹10", "#38382c", "#f6e7b2", 72),
    price = label("ताज़ा   ₹60 / kg", "#243f2c", "#fdf8df", 56);
  stallSigns.push(tea, fruit, dtc);
  const blackHandle = "#252120",
    metal = "#536063",
    dark = "#242625",
    cream = "#fff0cc";
  function stand(x: number, z: number, side: number, kind: number) {
    const g = new G();
    town.add(g);
    g.position.set(x, 0, z);
    g.rotation.y = -side * Math.PI * 0.5;
    const shelter = kind === 2,
      w = shelter ? 5.6 : 2.6,
      h = shelter ? 2.95 : 2.32;
    obstacle(x, 1, z, 1.44, 2, w);
    for (const s of [-1, 1]) {
      cyl(g, metal, s * (w * 0.5 - 0.13), h * 0.5, -0.51, 0.085, h);
      box(g, metal, s * (w * 0.5 - 0.13), h - 0.09, 0, 0.086, 0.1, 1.77);
    }
    if (shelter) {
      box(g, "#39535d", 0, 1.57, -0.61, w, 2.1, 0.09);
      box(g, "#b4c6c5", 0, 1.52, -0.547, w - 0.27, 1.76, 0.048);
      box(g, metal, 0, h, 0, w + 0.35, 0.15, 2.08);
      box(g, dtc, 0, h - 0.25, 1, w, 0.48, 0.08);
      box(g, "#924328", 0, 0.56, -0.18, 4, 0.095, 0.52);
      for (const s of [-1, 1]) {
        box(g, metal, s * 1.63, 0.28, -0.18, 0.12, 0.56, 0.41);
        box(g, "#253e51", s * 1.95, 1.59, -0.47, 0.91, 1.44, 0.05);
        for (let i = 0; i < 9; i++)
          box(g, cream, s * 1.95, 2.13 - 0.13 * i, -0.433, 0.69, 0.024, 0.019);
      }
      return;
    }
    box(g, counterLight, 0, h - 0.57, 0.8, 2.18, 0.047, 0.09);
    stalls.push({ x, z, side, kind });
    const tint = kind ? "#147d52" : "#c44220";
    for (let j = 0; j < 11; j++) {
      const m = j % 2 ? cream : tint;
      box(g, m, (j - 5) * 0.27, h, 0, 0.271, 0.056, 1.94).rotation.x = 0.17;
      box(g, m, (j - 5) * 0.27, h - 0.25, 0.94, 0.271, 0.21, 0.04);
    }
    box(g, kind ? fruit : tea, 0, h - 0.4, 0.88, 2.31, 0.24, 0.065);
    box(g, tint, 0, 0.73, 0, w, 0.47, 1.24);
    box(g, "#ac7b48", 0, 1, 0, w + 0.1, 0.11, 1.31);
    for (const s of [-1, 1]) {
      cyl(g, dark, s * 0.86, 0.36, 0.52, 0.68, 0.085).rotation.x = Math.PI / 2;
      cyl(g, "#a19483", s * 0.86, 0.36, 0.52, 0.51, 0.098).rotation.x =
        Math.PI / 2;
      cyl(g, dark, s * 0.86, 0.36, 0.52, 0.093, 0.125).rotation.x = Math.PI / 2;
    }
    box(g, kind ? price : tag, 0.59, 0.81, 0.634, 1.045, 0.273, 0.035);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++)
        box(g, metal, 0.86 * s, 0.36, 0.577, 0.016, 0.53, 0.015).rotation.z =
          k * 0.628;
      cyl(g, cream, s * 1.16, 1.62, 0.59, 0.043, 1.18);
    }
    if (kind) {
      for (let i = -1; i <= 1; i++) {
        box(g, "#795336", i * 0.81, 1.105, 0.185, 0.78, 0.124, 0.64);
        for (const s of [-1, 1])
          box(
            g,
            "#bf915d",
            i * 0.81,
            1.19,
            0.185 + s * 0.32,
            0.78,
            0.11,
            0.025,
          );
        for (let j = -1; j <= 1; j++)
          oval(
            g,
            ["#ce5323", "#aad041", "#ffa72e"][i + 1],
            i * 0.81 + j * 0.164,
            1.347,
            0.2,
            0.178,
            0.173,
            0.168,
          );
      }
      for (let i = 0; i < 15; i++)
        for (let j = 0; j < 3; j++)
          oval(
            g,
            ["#c63c1a", "#91a324", "#ffa42e"][Math.floor(i / 5)],
            (i - 7) * 0.16,
            1.227 + 0.035 * (i % 2),
            j * 0.19,
            0.182,
            0.187,
            0.184,
          );
    } else {
      for (const s of [-1, 1]) {
        cyl(g, chrome, s * 0.79, 1.27, 0, 0.39, 0.45);
        for (const y of [1.084, 1.112, 1.46, 1.48])
          cyl(g, metal, s * 0.79, y, 0, 0.403, 0.013);
        for (const j of [-1, 1])
          box(
            g,
            blackHandle,
            s * 0.79 + j * 0.236,
            1.375,
            0,
            0.115,
            0.039,
            0.073,
          );
        cyl(g, metal, s * 0.79, 1.274, 0.19, 0.041, 0.055).rotation.x =
          Math.PI * 0.5;
        cyl(g, chrome, s * 0.79, 1.238, 0.23, 0.032, 0.097);
        box(g, blackHandle, s * 0.79, 1.305, 0.226, 0.112, 0.027, 0.035);
        for (let k = 0; k < 3; k++)
          box(
            g,
            "#69442d",
            s * 0.89,
            0.671 + 0.122 * k,
            0.627,
            0.64,
            0.077,
            0.018,
          );
        cyl(g, metal, s * 0.79, 1.51, 0, 0.45, 0.049);
        cyl(g, dark, s * 0.79, 1.56, 0, 0.087, 0.072);
      }
      for (let k = 0; k < 3; k++) {
        cyl(
          g,
          ["#9c602e", "#d69841", "#d4ca95"][k],
          -0.33 + 0.21 * k,
          1.18,
          -0.06,
          0.186,
          0.25,
        );
        cyl(g, "#a01c13", -0.33 + 0.21 * k, 1.314, -0.06, 0.19, 0.037);
      }
      cyl(g, "#626667", 0.32, 1.14, 0.24, 0.284, 0.16);
      cyl(g, "#99572e", 0.32, 1.223, 0.24, 0.256, 0.014);
      for (const s of [-1, 1])
        box(g, "#2e3031", 0.32 + s * 0.156, 1.18, 0.24, 0.08, 0.032, 0.061);
      for (let i = 0; i < 6; i++)
        cyl(g, "#b8623a", i * 0.126 - 0.3, 1.13, 0.43, 0.104, 0.16);
    }
  }
  for (const x of streets)
    for (const z of [-440, -220, 0, 220]) {
      const side = (x + z) % 440 === 0 ? -1 : 1;
      const offset = x > 0 && z === -440 ? 9 : 13.7;
      stand(x + side * offset, z + 59, side, 0);
      stand(x - side * offset, z + 107, -side, 1);
      stand(x + side * offset, z + 148, side, 2);
    }
  // Low painted railings around the lawns, with breaks at paths.
  for (const s of [-1, 1])
    for (const axis of [0, 1])
      for (const end of [-1, 1]) {
        const g = new G();
        town.add(g);
        g.rotation.y = (axis * Math.PI) / 2;
        for (const z of [53, 80, 107, 134]) {
          for (const y of [0.25, 0.86])
            box(g, "#204737", s * 15, y, end * z, 0.067, 0.072, 24);
          for (let i = -12; i <= 12; i++) {
            const post = i % 4 === 0;
            box(
              g,
              post ? "#c7b597" : "#264e46",
              s * 15,
              0.5,
              end * (z + i),
              post ? 0.21 : 0.04,
              post ? 1.12 : 0.92,
              post ? 0.21 : 0.04,
            );
            if (post)
              box(g, "#ede1c7", s * 15, 1.1, end * (z + i), 0.31, 0.096, 0.31);
          }
          box(g, "#56743a", s * 16, 0.29, end * z, 1.4, 0.58, 24);
        }
      }
}
