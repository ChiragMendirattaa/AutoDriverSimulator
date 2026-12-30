import * as T from "three";
import {
  box,
  cyl,
  black,
  chrome,
  lit,
  label,
  mat,
  oval,
  paint,
} from "../engine/assets";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const glazing = new T.MeshStandardMaterial({
  color: 0x1a2a31,
  roughness: 0.135,
  metalness: 0.66,
  envMapIntensity: 1.1,
});
const alloy = new T.MeshStandardMaterial({
  color: 0xabb4bb,
  metalness: 0.69,
  roughness: 0.32,
});
const head = lit("#ffedcb", 2.5),
  rear = lit("#ff1604", 1.9);
const tyre = new T.TorusGeometry(0.275, 0.072, 8, 24);
const roofRack = mat("#252a31");
// Profile rings run from the nose to the tail. The lower sill follows the wheel openings.
type Section = [number, number, number, number, number];
function loft(g: T.Group, m: T.Material, rings: Section[], arches = false) {
  const pos: number[] = [],
    ix: number[] = [];
  const N = 16;
  rings.forEach(([z, x0, x1, y0, y1], i) => {
    const f = arches
      ? Math.max(
          y0,
          0.32 + Math.sqrt(Math.max(0, 0.373 ** 2 - (Math.abs(z) - 1.41) ** 2)),
        )
      : y0;
    const points = [
      [0, y0],
      [x0 * 0.82, y0],
      [x0 * 0.94, f],
      [x0, f + 0.03],
      [x0 + 0.008, f + (y1 - f) * 0.44],
      [x0, y1 - (y1 - f) * 0.34],
      [x1 + 0.029, y1 - 0.043],
      [x1, y1 - 0.009],
      [0, y1 + 0.016],
    ];
    for (let j = 0; j < N; j++) {
      const [x, y] = points[j > 8 ? N - j : j];
      pos.push(j > 8 ? -x : x, y, z);
      if (i > 0) {
        const a = N * (i - 1) + j,
          b = N * (i - 1) + ((j + 1) % N);
        ix.push(a, b, a + N, b, b + N, a + N);
      }
    }
  });
  for (let j = 1; j < N - 1; j++) {
    const b = N * (rings.length - 1);
    ix.push(0, j + 1, j, b, b + j, b + j + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, m);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
}
function rail(
  g: T.Group,
  m: T.Material,
  a: number[],
  b: number[],
  w: number,
  h = w,
) {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b),
    mid = start.clone().lerp(end, 0.5);
  const o = box(g, m, mid.x, mid.y, mid.z, w, h, start.distanceTo(end));
  o.quaternion.setFromUnitVectors(
    new T.Vector3(0, 0, 1),
    end.sub(start).normalize(),
  );
}
export function saloon(g: T.Group, m: T.Material, style: number) {
  const suv = style % 3 === 0,
    h = suv ? 1.625 : 1.426,
    back = suv ? 1.55 : 1.03;
  const low: Section[] = [
    [-2.09, 0.676, 0.634, 0.252, 0.72],
    [-2.038, 0.821, 0.744, 0.207, 0.79],
  ];
  for (let j = 0; j <= 64; j++) {
    const z = (j - 32) * 0.0615,
      shoulder = 0.916 + 0.027 * Math.cos((Math.abs(z) - 1.4) * 4.3);
    low.push([
      z,
      shoulder,
      0.855,
      0.188,
      0.978 + 0.018 * z - 0.149 * Math.max(0, -z - 0.93) ** 1.5,
    ]);
  }
  low.push(
    [2.052, 0.852, 0.8, 0.225, 0.974],
    [2.091, 0.762, 0.712, 0.266, 0.922],
  );
  loft(g, m, low, true);
  loft(g, glazing, [
    [-1.224, 0.825, 0.79, 0.885, 0.991],
    [-0.532, 0.852, 0.706, 0.917, h - 0.074],
    [-0.364, 0.859, 0.69, 0.917, h],
    [0.52, 0.86, 0.687, 0.936, h + 0.023],
    [back, 0.847, 0.708, 0.931, h - 0.038],
    [suv ? 1.865 : 1.764, 0.808, 0.777, 0.942, 1.009],
  ]);
  loft(g, m, [
    [-0.517, 0.708, 0.693, h - 0.084, h - 0.014],
    [-0.288, 0.72, 0.683, h - 0.045, h + 0.066],
    [0.363, 0.719, 0.68, h - 0.025, h + 0.085],
    [back, 0.733, 0.694, h - 0.092, h + 0.044],
    [back + 0.16, 0.73, 0.71, h - 0.164, h - 0.026],
  ]);
  box(g, black, 0, 0.46, -2.087, 1.37, 0.338, 0.057, 0.026);
  for (let j = 0; j < 6; j++)
    box(g, alloy, 0, 0.322 + j * 0.056, -2.12, 1.275, 0.011, 0.013);
  for (const sign of [-1, 1]) {
    const x = (a: number) => a * sign;
    rail(g, m, [x(0.85), 0.94, -1.24], [x(0.71), h, -0.46], 0.081, 0.076);
    rail(g, black, [x(0.87), 0.953, 0.17], [x(0.715), h, 0.17], 0.076, 0.098);
    rail(
      g,
      m,
      [x(0.831), 0.953, 1.78],
      [x(0.718), h - 0.02, back],
      0.15,
      0.133,
    );
    rail(
      g,
      chrome,
      [x(0.862), 0.967, -1.186],
      [x(0.862), 1.02, 1.674],
      0.024,
      0.023,
    );
    if (suv) box(g, roofRack, x(0.59), h + 0.098, 0.56, 0.055, 0.06, 1.97);
    box(g, m, x(0.987), 1.036, -0.863, 0.248, 0.115, 0.177, 0.046);
    box(g, black, x(0.953), 0.983, -0.87, 0.23, 0.036, 0.153);
    box(g, black, x(0.924), 0.232, 0, 0.051, 0.095, 1.99);
    for (const z of [0.026, 1.048]) {
      box(g, alloy, x(0.938), 0.85, z, 0.048, 0.037, 0.191);
      box(g, black, x(0.949), 0.592, z + 0.093, 0.012, 0.565, 0.012);
    }
    for (const z of [-1.41, 1.41]) {
      const tire = new T.Mesh(tyre, black);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(x(0.89), 0.347, z);
      g.add(tire);
      cyl(g, black, x(0.875), 0.347, z, 0.597, 0.154).rotation.z =
        Math.PI * 0.5;
      cyl(g, alloy, x(0.953), 0.347, z, 0.435, 0.013).rotation.z =
        Math.PI * 0.5;
      cyl(g, black, x(0.962), 0.347, z, 0.394, 0.015).rotation.z =
        Math.PI * 0.5;
      for (let k = 0; k < 5; k++)
        box(g, alloy, x(0.974), 0.347, z, 0.018, 0.405, 0.03).rotation.x =
          (k * Math.PI) / 5;
      cyl(g, alloy, x(0.987), 0.347, z, 0.129, 0.016).rotation.z =
        Math.PI * 0.5;
    }
    for (const end of [-1, 1]) {
      const y = end < 0 ? 0.714 : 0.785;
      const lamp = new T.Group();
      g.add(lamp);
      lamp.position.set(x(0.608), y, end * 2.071);
      lamp.rotation.y = end * sign * 0.24;
      box(lamp, black, 0, 0, 0, 0.477, 0.16, 0.077, 0.035);
      box(
        lamp,
        end < 0 ? head : rear,
        0,
        0.026,
        end * 0.048,
        0.414,
        0.042,
        0.017,
      );
      box(
        lamp,
        end < 0 ? head : rear,
        x(0.161),
        -0.02,
        end * 0.048,
        0.069,
        0.059,
        0.017,
      );
      if (end < 0)
        oval(lamp, head, -0.078 * sign, -0.018, -0.052, 0.097, 0.054, 0.03);
    }
  }
  box(g, chrome, 0, 0.728, 2.092, 0.86, 0.018, 0.022);
  box(g, black, 0, 0.289, 2.053, 1.48, 0.115, 0.084);
  box(g, rear, 0, h - 0.048, back + 0.154, 0.327, 0.036, 0.048);
  for (const s of [-1, 1])
    box(
      g,
      label("DL 3C " + (2715 + style * 321), "#f2f0e1", "#17191b", 88),
      0,
      0.536,
      s * 2.137,
      0.527,
      0.136,
      0.024,
    ).rotation.y = s < 0 ? Math.PI : 0;
}

export function transit(g: T.Group, kind: number) {
  if (kind === 0) {
    box(g, glazing, 0, 2.187, -4.54, 2.32, 1.694, 0.059);
    box(g, "#efede6", 0, 3.45, 0, 2.36, 0.174, 8.84);
    box(g, black, 0, 0.46, 0, 2.486, 0.19, 9.05);
    for (const s of [-1, 1]) {
      box(g, black, 1.18 * s, 1.058, 0, 0.16, 0.042, 8.8);
      box(g, black, 1.37 * s, 2.5, -4.565, 0.107, 0.52, 0.23);
    }
    for (let i = 0; i < 5; i++)
      box(g, black, 0, 1.03 + i * 0.066, 4.53, 1.56, 0.033, 0.052);
    for (const z of [-3.48, 2.28]) {
      box(g, black, -1.281, 1.604, z, 0.061, 2.67, 1.287);
      for (const s of [-1, 1])
        box(g, glazing, -1.321, 1.682, z + s * 0.3, 0.03, 2.33, 0.484);
    }
  } else {
    box(g, black, 0, 0.354, 0, 1.488, 0.135, 2.708);
    box(g, glazing, 0, 1.357, -1.211, 1.41, 0.721, 0.043).rotation.x = -0.105;
    box(g, black, 0, 1.01, -1.281, 1.411, 0.065, 0.096);
    box(g, alloy, 0, 0.511, -1.336, 1.275, 0.047, 0.023);
    box(
      g,
      label("DL 1R 7368", "#efab1c", "#10191a"),
      0,
      0.811,
      -1.374,
      0.454,
      0.132,
      0.029,
    ).rotation.y = Math.PI;
    for (let j = 0; j < 3; j++)
      box(g, alloy, 0, 1.295 + j * 0.119, 1.303, 0.97, 0.019, 0.016);
    for (const s of [-1, 1]) {
      box(g, black, s * 0.58, 0.691, 1.33, 0.187, 0.396, 0.074);
      cyl(g, chrome, s * 0.7, 1.37, -0.67, 0.038, 0.774);
      oval(g, black, s * 0.895, 1.49, -1.03, 0.189, 0.26, 0.11);
      box(g, chrome, 0, 0.3, s * 1.36, 1.478, 0.081, 0.092);
    }
    box(
      g,
      label("AUTO", "#efba2a", "#192922"),
      0,
      2.081,
      -0.94,
      0.46,
      0.17,
      0.18,
    );
  }
}

// Bake transforms once so instancing costs one draw per finish, not per accessory.
export function bake(g: T.Group) {
  const groups = new Map<T.Material, T.BufferGeometry[]>();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!geo.attributes.uv)
      geo.setAttribute(
        "uv",
        new T.BufferAttribute(
          new Float32Array(geo.attributes.position.count * 2),
          2,
        ),
      );
    if (!groups.has(o.material)) groups.set(o.material, []);
    if (!geo.index)
      geo.setIndex(
        Array.from({ length: geo.attributes.position.count }, (_, i) => i),
      );
    groups.get(o.material)!.push(geo);
  });
  const result = new T.Group();
  groups.forEach((parts, m) => {
    const mesh = new T.Mesh(mergeGeometries(parts), m);
    mesh.castShadow = mesh.receiveShadow = true;
    result.add(mesh);
    parts.forEach((p) => p.dispose());
  });
  return result;
}
