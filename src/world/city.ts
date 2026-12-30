import { swatch } from "../engine/finishes";
import { nightScene, lampColor, illumination } from "./night";
import { zebra } from "./crossings";
import * as T from "three";
import {
  G,
  box,
  cyl,
  oval,
  mat,
  pbr,
  batch,
  lit,
  label,
  canvas,
  texture,
  rnd,
  black,
} from "../engine/assets";
import { obstacle } from "../vehicle/physics";
import { streets, circles, intersections, pumps, P, greenFor } from "./roads";
import { details, stalls, lightStalls } from "./details";
import { marine } from "./marine";
const town = new G(),
  sand = pbr("#dba66e"),
  red = pbr("#ae4c32"),
  concrete = pbr("#c5bfb1"),
  white = mat("#fff4dd"),
  yellow = mat("#ffbf16");
const road = pbr("#655f5b", "road", 350);
road.name = "asphalt";
const ringRoad = pbr("#626269", "road", 31);
ringRoad.name = "asphalt";
const curbYellow = pbr("#cc9225", "stone", 3),
  curbDark = pbr("#353238", "stone", 3);
// Share generated stone maps across pavers; lawn patches use a larger repeat.
const pavers = ["#b19a83", "#a4907d", "#bda88f"].map((color) => {
  const material = concrete.clone();
  material.color.set(color);
  return material;
});
const lawn = concrete.clone();
lawn.color.set("#6f803e");
lawn.map = concrete.map!.clone();
lawn.map.repeat.setScalar(15);
lawn.normalMap = null;
const lamps = lit("#fff1bd"),
  windows = lit("#324958", 0.04),
  signals = [0, 1].map(() => ({
    red: lit("#ff2412", 0),
    green: lit("#12ff66", 0),
  }));
import { facade, roadsideTree, lightWindows } from "./streetscape";
const sources: T.Vector3[] = [],
  pools = Array.from({ length: 4 }, () => new T.PointLight(0xffc985, 0, 19));
export const streetLights = pools;
function lamp(x: number, z: number, s: number) {
  sources.push(new T.Vector3(x + s * 2, 7.6, z));
  cyl(town, black, x, 4, z, 0.15, 8);
  box(town, black, x + s, 8, z, 2.2, 0.1, 0.12);
  box(town, lamps, x + s * 2, 7.88, z, 1, 0.16, 0.43);
}
const gateFace = new T.MeshStandardMaterial({
  map: swatch(654, 30, 380, 450),
  roughness: 0.92,
  emissive: 0xffb869,
  emissiveIntensity: 0,
});
const uplights = lit("#ffca80", 0);
// Shape the floodlight beams in facade UV space, preserving masonry detail.
gateFace.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <emissivemap_fragment>",
    `
    vec2 wall = vec2(abs(vMapUv.x-.5), vMapUv.y);
    float beamWidth = .033 + .185 * wall.y;
    float offset = min(abs(wall.x-.18),abs(wall.x-.365));
    float shafts = exp(-offset*offset/(beamWidth*beamWidth));
    float crown = smoothstep(.54,.83,wall.y);
    float wash = .23 + shafts*(1.55-wall.y) + crown*.66;
    totalEmissiveRadiance *= diffuseColor.rgb * wash;
  `,
  );
};
function gate(scene: T.Scene) {
  // Front elevation in texture pixels. Extrude the same profile through the stone.
  const outline = new T.Shape();
  outline.moveTo(780, 469);
  outline.lineTo(780, 290);
  outline.bezierCurveTo(780, 213, 896, 213, 896, 290);
  const edge = [
    [896, 469],
    [1013, 469],
    [1013, 441],
    [1004, 432],
    [1003, 214],
    [1009, 206],
    [1007, 156],
    [1024, 124],
    [1024, 116],
    [998, 116],
    [1012, 67],
    [950, 67],
    [950, 60],
    [886, 60],
  ];
  for (const [x, y] of edge) outline.lineTo(x, y);
  outline.quadraticCurveTo(844, 28, 802, 60);
  for (const [x, y] of edge.reverse()) outline.lineTo(1688 - x, y);
  outline.closePath();
  const stone = new T.ExtrudeGeometry(outline, {
    depth: 12,
    bevelEnabled: false,
  });
  stone.translate(-844, -469, -6);
  stone.scale(0.077, -0.077, -1);
  const { position, uv } = stone.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / 0.077;
    // Flare the vault toward the far opening.
    if (position.getZ(i) < 0 && Math.abs(x) < 70 && position.getY(i) < 19)
      position.setY(i, position.getY(i) * 1.115);
    uv.setXY(
      i,
      (190 + (position.getZ(i) > 0 ? x : -x)) / 380,
      (11 + position.getY(i) / 0.077) / 450,
    );
  }
  for (const z of [-7.5, 7.5])
    for (const x of [-10.7, -5.4, 5.4, 10.7]) {
      box(town, black, x, 0.57, z, 0.96, 0.37, 0.56);
      box(town, uplights, x, 0.77, z, 0.82, 0.12, 0.46);
    }
  const monument = new T.Mesh(stone, [gateFace, sand]);
  monument.position.y = 0.36;
  monument.castShadow = monument.receiveShadow = true;
  scene.add(monument);
  obstacle(0, 16, 0, 27, 32, 12);
  const x = 1,
    z = -17;
  cyl(town, red, x, 1.05, z, 5, 1.5);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      cyl(town, sand, x + s * 1.33, 4.4, z + t * 1.33, 0.34, 5.6);
      cyl(town, red, x + s * 1.33, 6.97, z + t * 1.33, 0.61, 0.34);
    }
  cyl(town, red, x, 7.3, z, 4.8, 0.38);
  oval(town, sand, x, 7.56, z, 4.05, 3.65, 4.05);
  cyl(town, sand, x, 9.42, z, 0.28, 1.36);
  obstacle(x, 4, z, 4, 8, 4);
}

function fort() {
  for (let i = -3; i <= 3; i++) {
    const x = 330 + i * 23;
    box(town, red, x, 7, -466, 24, 14, 14);
    cyl(town, red, x, 9, -458, 12, 18);
    cyl(town, red, x, 18, -458, 13, 1);
    for (let j = 0; j < 7; j++)
      box(town, red, x + j * 3 - 9, 14.7, -459, 2, 2, 1);
    if (i % 2 === 0) {
      for (const s of [-1, 1]) cyl(town, red, x + s * 3, 21, -458, 0.7, 6);
      oval(town, red, x, 24, -458, 10, 6, 10);
      cyl(town, yellow, x, 28, -458, 0.3, 4);
    }
  }
  obstacle(330, 7, -463, 167, 15, 20);
}
const signs = [
  "DELHI  •  चाय",
  "KAROL FASHION",
  "मोहन स्वीट्स",
  "HOTEL RAJ",
  "PHARMACY +",
  "दिल्ली बाजार",
  "SPICE HOUSE",
  "METRO SHOES",
].map((s, i) => label(s, ["#b22a17", "#164075", "#e76515", "#166952"][i % 4]));
const walls = ["#ebc490", "#db9f74", "#ecdac3", "#baada1", "#eecba5"].map(mat);
function building(x: number, z: number, a: number, cp = false) {
  const g = new G();
  town.add(g);
  g.position.set(x, 0, z);
  g.rotation.y = a;
  const h = cp ? 11 : 8 + 4 * Math.floor(rnd() * 5);
  box(g, cp ? white : walls[Math.floor(rnd() * 5)], 0, h / 2, 0, 17.8, h, 16);
  box(g, concrete, 0, h, 0, 18.3, 0.48, 16.8);
  facade(g, h, cp);
  box(g, signs[Math.floor(rnd() * 8)], 0, 4.45, 8.22, 13, 1.55, 0.25);
  if (cp) {
    for (let j = -2; j <= 2; j++) cyl(g, white, j * 4, 4.5, 10, 0.86, 9);
    box(g, white, 0, 9, 9, 18, 1, 4);
  }
  obstacle(x, h / 2, z, 18, h, 16, a);
}
export const train = new G();
export function city(scene: T.Scene) {
  // The circular road surface covers the ends of the surrounding park blocks.
  for (const center of circles) {
    const r = cyl(town, ringRoad, center.x, 0.013, center.z, 87, 0.024);
    r.castShadow = false;
  }
  const base = box(town, road, 0, -0.12, -21, 1000, 0.24, 958);
  base.castShadow = false;
  for (const x of [-550, -330, -110, 110, 330, 550])
    for (const z of [-550, -330, -110, 110, 330, 550]) {
      if (z === 550) continue;
      if (Math.abs(x) > 500 && Math.abs(z) > 500) continue;
      const old = x > 0 && z < -220,
        half = old ? 103 : 99;
      box(town, concrete, x, 0.003, z, half * 2, 0.009, half * 2);
      box(town, lawn, x, 0.008, z, half * 2 - 6, 0.009, half * 2 - 6);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2,
          s = Math.round(Math.sin(a)),
          c = Math.round(Math.cos(a));
        if (Math.abs(x + s * 110) > 445 || Math.abs(z + c * 110) > 445)
          continue;
        if (z === -550 && x === 330) continue;
        for (let j = -4; j <= 4; j++) {
          const u = x + c * j * 18,
            v = z - s * j * 18;
          const garden =
            Math.abs(u + s * 87) < 105 && Math.abs(v + c * 87) < 105;
          if (
            !(old && j === 0) &&
            !garden &&
            circles.every((p) => p.distanceTo(P(u + s * 85, v + c * 85)) > 78)
          )
            building(
              u + s * (half - 14),
              v + c * (half - 14),
              a,
              Math.abs(u + s * 85 + 220) < 100 &&
                Math.abs(v + c * 85 + 220) < 100,
            );
          if (
            !(old && j === 0) &&
            (garden || j % 2 === 0) &&
            circles.every(
              (p) =>
                p.distanceTo(P(u + s * (half - 2), v + c * (half - 2))) > 44,
            )
          )
            roadsideTree(town, u + s * (half - 2), v + c * (half - 2));
        }
        for (let j = -96; j < 97; j += 3)
          if (
            !(old && Math.abs(j) < 7) &&
            circles.every(
              (p) =>
                p.distanceTo(P(x + s * half + c * j, z + c * half - s * j)) >
                44,
            )
          )
            box(
              town,
              j % 2 ? curbYellow : curbDark,
              x + s * half + c * j,
              0.14,
              z + c * half - s * j,
              3,
              0.3,
              0.38,
            ).rotation.y = a;
      }
    }
  // Smaller shop-lined lanes running across Old Delhi blocks.
  for (const x of [110, 330]) {
    box(town, "#575860", x, 0.017, -330, 11, 0.013, 220);
    for (let i = -4; i <= 4; i++)
      for (const s of [-1, 1])
        building(x + s * 16, -330 + i * 18, (-s * Math.PI) / 2);
  }
  for (const x of streets)
    for (let i = -487; i < 490; i += 6) {
      for (const flip of [false, true]) {
        const u = flip ? i : x,
          v = flip ? x : i;
        if (
          v > 451 ||
          streets.some((j) => Math.abs(i - j) < 12) ||
          circles.some((p) => p.distanceTo(P(u, v)) < 44)
        )
          continue;
        for (const j of [-5, 0, 5])
          box(
            town,
            j ? white : yellow,
            u + (flip ? 0 : j),
            0.014,
            v + (flip ? j : 0),
            flip ? 3 : 0.13,
            0.016,
            flip ? 0.13 : 3,
          );
        if (!flip && (i + 487) % 36 === 0)
          for (const s of [-1, 1]) lamp(u + 10 * s, v, -s);
        if (rnd() < 0.2)
          for (let k = 0; k < 5; k++)
            box(
              town,
              "#383738",
              u + 3 + rnd() * 0.25,
              0.014,
              v + k * 0.45,
              0.04,
              0.013,
              0.64,
            ).rotation.y = rnd() - 0.5;
      }
    }
  for (const { x, z } of intersections) {
    for (let j = -8; j < 9; j += 2)
      for (const s of [-1, 1])
        box(town, white, x + j, 0.019, z + s * 14, 1.17, 0.02, 3);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * k * 0.5,
        u = x + 9 * (Math.sin(a) - Math.cos(a)),
        v = z + 9 * (Math.cos(a) + Math.sin(a));
      cyl(town, black, u, 2.5, v, 0.09, 5);
      box(town, black, u, 5, v, 0.68, 1.55, 0.54);
      for (const s of [-1, 1])
        oval(
          town,
          s === 1 ? signals[k % 2].green : signals[k % 2].red,
          u + 0.34 * Math.sin(a),
          5 - s * 0.36,
          v + 0.34 * Math.cos(a),
          k % 2 ? 0.12 : 0.49,
          0.49,
          k % 2 ? 0.49 : 0.12,
        );
    }
  }
  for (const { x, z } of circles) {
    cyl(town, "#7d973e", x, 0.19, z, 45, 0.38);
    for (let i = 0; i < 80; i++) {
      const a = (i * Math.PI) / 40;
      box(
        town,
        i % 2 ? black : yellow,
        x + 22.5 * Math.sin(a),
        0.22,
        z + 22.5 * Math.cos(a),
        1.8,
        0.46,
        0.48,
      ).rotation.y = a;
      if (i % 2 === 0)
        box(
          town,
          white,
          x + 32 * Math.sin(a),
          0.036,
          z + 32 * Math.cos(a),
          2.4,
          0.02,
          0.15,
        ).rotation.y = a;
    }
    if (x) {
      for (let i = 0; i < 20; i++) {
        if (i % 5 === 0) continue;
        const a = (i * Math.PI) / 10;
        building(x + 66 * Math.sin(a), z + 66 * Math.cos(a), a + Math.PI, true);
      }
      cyl(town, white, x, 17, z, 0.5, 34);
      for (let i = 0; i < 3; i++)
        box(
          town,
          ["#ff8224", white, "#168340"][i],
          x + 5,
          33 - i * 2,
          z,
          10,
          2,
          0.15,
        );
    }
  }
  gate(scene);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      roadsideTree(town, side * (16 + i * 5), 49 - i * 3);
      roadsideTree(town, side * (16 + i * 4), -51 - i * 2);
    }
    for (let i = 0; i < 6; i++)
      roadsideTree(town, side * (19 + Math.sin(i) * 2), 62 + i * 9, 1.45);
    roadsideTree(town, side * 14.8, 59, 1.65);
    roadsideTree(town, side * 14.3, 68, 1.55);
    for (let j = 0; j < 43; j++) {
      for (let i = 0; i < 3; i++) {
        box(
          town,
          pavers[(i + j * j) % 3],
          side * (11.52 + 0.82 * i),
          0.016,
          44 + j * 0.96 + 0.48 * (i % 2),
          0.8,
          0.029,
          0.944,
        );
      }
    }
  }
  fort();
  for (const [x, z, text, angle] of [
    [10, 48, "← Connaught Place", 0],
    [-56, -10, "↑ Karol Bagh", Math.PI / 2],
    [210, -289, "↑ Chandni Chowk", 0],
    [383, 216, "Ring Road ↗", Math.PI / 2],
    [-220, -283, "Rajiv Chowk  Ⓜ", Math.PI],
    [450, -352, "Red Fort ↑", 0],
  ] as const) {
    const board = new G();
    town.add(board);
    board.position.set(x, 0, z);
    board.rotation.y = angle;
    for (const s of [-1, 1]) cyl(board, black, s * 1.65, 1.72, 0, 0.09, 3.44);
    box(board, label(text, "#086552", "#fff", 55), 0, 3.52, 0, 5.1, 1.13, 0.13);
  }
  for (const { x, z } of pumps) {
    box(town, "#0b914c", x, 4, z, 8, 0.5, 15);
    box(town, label("IGL  •  CNG", "#007842"), x, 4, z, 8, 1.4, 15.1);
    for (const s of [-4, 4]) box(town, white, x, 2, z + s, 1.2, 4, 1);
  }
  for (const x of streets)
    for (const z of [115, -110, 328]) {
      obstacle(x, 0.035, z, 18, 0.12, 0.85);
      for (let j = -9; j < 9; j++)
        box(
          town,
          j % 2 ? yellow : black,
          x + j + 0.5,
          0.052,
          z,
          1,
          0.105,
          0.94,
        );
      oval(town, "#302f2e", x - 4, 0.015, z - 14, 1.6, 0.046, 1.2);
    }
  // Ring Road bridge, with a collision deck and two graded approaches.
  for (const [x, y, w, angle] of [
    [0, 8, 570, 0],
    [-335, 4, 100.32, Math.atan(0.08)],
    [335, 4, 100.32, -Math.atan(0.08)],
  ]) {
    for (const dz of [0, -4, 4]) {
      const rail = dz !== 0,
        cy = y + (rail ? 0.43 : -0.35),
        width = rail ? 0.32 : 8,
        height = rail ? 0.86 : 0.7;
      box(
        town,
        rail ? white : "#525963",
        x,
        cy,
        229 + dz,
        w,
        height,
        width,
      ).rotation.z = angle;
      obstacle(x, cy, 229 + dz, w, height, width).quaternion.setFromEuler(
        0,
        0,
        angle,
      );
    }
  }
  for (let i = -270; i <= 270; i += 30) {
    if (streets.every((x) => Math.abs(i - x) > 10)) {
      cyl(town, concrete, i, 3.7, 229, 1.65, 7.4);
      obstacle(i, 3.7, 229, 1.65, 7.4, 1.65);
    }
    box(town, white, i, 8.02, 229, 6, 0.02, 0.13);
  }
  for (const z of [-229]) {
    box(town, concrete, 0, 8, z, 990, 1.4, 8);
    for (const j of [-4, 4]) box(town, white, 0, 9, z + j, 990, 1, 0.28);
    for (let i = -480; i < 490; i += 30)
      if (streets.every((x) => Math.abs(i - x) > 10)) {
        cyl(town, concrete, i, 4, z, 1.65, 8);
        obstacle(i, 4, z, 1.6, 8, 1.6);
      }
  }
  for (let i = 0; i < 5; i++) {
    const x = i * 17;
    box(train, white, x, 10.6, -229, 16.7, 3.7, 3.8, 0.48);
    box(train, windows, x, 11, -229, 16, 1.4, 3.86);
    box(train, "#256fbc", x, 10, -229, 16.5, 0.4, 3.9);
  }
  marine(scene, town, sources);
  scene.add(train, ...pools);
  details(town);
  nightScene(scene, town, sources, stalls);
  zebra(town);
  batch(town, scene);
  town.clear();
}
export function environment(
  t: number,
  night: boolean,
  rain: number,
  pos: T.Vector3,
) {
  if (night)
    sources.sort((a, b) => a.distanceToSquared(pos) - b.distanceToSquared(pos));
  illumination(night, sources, pos);
  pools.forEach((l, i) => {
    l.position.copy(sources[i]);
    l.color.copy(lampColor(sources[i]));
    const shop = l.position.y < 5;
    l.distance = shop ? 13 : 23;
    l.intensity = night
      ? (l.position.y < 2.5 ? 4.6 : shop ? 27 : 134) *
        (1 - T.MathUtils.smoothstep(l.position.distanceTo(pos), 17, 30))
      : 0;
  });
  train.position.x = ((t * 14) % 1100) - 570;
  signals.forEach(({ red, green }, i) => {
    const open = greenFor(t, i === 0);
    red.color.set(open ? 0x361710 : 0xff2412);
    green.color.set(open ? 0x12ff66 : 0x08251c);
    const power = night ? 5 : 1.45;
    green.emissiveIntensity = open ? power : 0;
    red.emissiveIntensity = open ? 0 : power;
  });
  gateFace.emissiveIntensity = night ? 1.42 : 0;
  sand.emissive.set(0xff9b45);
  sand.emissiveIntensity = night ? 0.23 : 0;
  uplights.emissiveIntensity = night ? 6 : 0;

  lightStalls(night);
  lightWindows(night);
  signs.forEach((m) => (m.emissiveIntensity = night ? 1.38 : 0.32));
  lamps.emissiveIntensity = night ? 6 : 0.3;
  windows.emissive.set(0xffb35a);
  windows.emissiveIntensity = night ? 0.84 : 0.015;
  road.roughness = 0.95 - 0.76 * rain;
  road.clearcoat = rain * 0.94;
  road.clearcoatRoughness = 0.16;
  ringRoad.clearcoat = road.clearcoat;
  ringRoad.clearcoatRoughness = 0.16;
  ringRoad.roughness = road.roughness;
}
