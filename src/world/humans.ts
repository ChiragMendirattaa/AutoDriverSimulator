import { expressive } from "./expression";
import { pores, cotton, denim } from "../engine/textiles";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { G, box, oval, cyl, black, mat } from "../engine/assets";

const skins = ["#b96e48", "#8f5234", "#c78860", "#a65b3d", "#b87950"];
const hair = ["#201814", "#1a1515", "#28201f", "#261916", "#3b302d"];
const heads: T.BufferGeometry[] = [];
export const complexion = new T.MeshStandardMaterial({
  vertexColors: true,
  ...pores,
});
// Angles run from the back of the skull through the face and back.
// Vary the profile from jaw to crown, then sculpt features in head space.
function sculpt(i: number) {
  const tone = new T.Color(skins[i]),
    dark = new T.Color("#441f19");
  const rows = [
    [-0.124, 0.018, 0.028, 0.045],
    [-0.114, 0.043, 0.052, 0.03],
    [-0.093, 0.059, 0.07, 0.017],
    [-0.06, 0.073, 0.086, 0.005],
    [-0.015, 0.083, 0.1, -0.008],
    [0.016, 0.084, 0.104, -0.011],
    [0.058, 0.082, 0.103, -0.01],
    [0.091, 0.077, 0.092, -0.014],
    [0.115, 0.055, 0.073, -0.018],
    [0.132, 0.003, 0.004, -0.018],
  ];
  const verts: number[] = [],
    colors: number[] = [],
    idx: number[] = [];
  const N = 64,
    H = 54;
  for (let k = 0; k <= H; k++) {
    const y = -0.124 + (0.256 * k) / H;
    let j = 1;
    while (j < rows.length - 1 && rows[j][0] < y) j++;
    const a = rows[j - 1],
      b = rows[j],
      u = (y - a[0]) / (b[0] - a[0]),
      at = (v: number) => T.MathUtils.lerp(a[v], b[v], u);
    for (let h = 0; h <= N; h++) {
      const angle = (h / N) * Math.PI * 2 - Math.PI,
        x = Math.sin(angle) * at(1) * (i % 2 ? 0.966 : 1.015),
        c = Math.cos(angle);
      const hill = (cx: number, cy: number, w: number, d: number) =>
        Math.exp(-(((Math.abs(x) - cx) / w) ** 2 + ((y - cy) / d) ** 2));
      const socket = hill(0.032, 0.011, 0.021, 0.014),
        cheek = hill(0.046, -0.022, 0.025, 0.024),
        nose = hill(0, -0.018, 0.014, 0.037);
      const chin = hill(0, -0.096, 0.036, 0.02),
        lip = hill(0, -0.061, 0.028, 0.012);
      const front = Math.max(0, c),
        z =
          at(3) +
          c * at(2) +
          front *
            (0.009 * cheek +
              0.022 * nose +
              0.011 * hill(0, -0.03, 0.015, 0.012) +
              0.009 * hill(0.03, 0.03, 0.028, 0.012) -
              0.008 * socket +
              0.008 * lip +
              0.008 * chin);
      const beard =
        i % 2 === 1 ? T.MathUtils.smoothstep(-y, 0.057, 0.09) * 0.58 : 0;
      const col = tone
        .clone()
        .lerp(
          dark,
          front *
            (socket * 0.41 +
              0.3 * lip +
              beard +
              0.28 * hill(0, -0.043, 0.019, 0.005)),
        );
      col.multiplyScalar(
        0.95 + 0.044 * Math.sin(h * 19 + k * 35) + cheek * 0.08,
      );
      verts.push(x, y, z);
      colors.push(col.r, col.g, col.b);
      const l = k * (N + 1) + h;
      if (h < N && k < H)
        idx.push(l, l + 1, l + N + 1, l + 1, l + N + 2, l + N + 1);
    }
  }
  const face = new T.BufferGeometry();
  face.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  face.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  face.setIndex(idx);
  face.computeVertexNormals();
  const details = new G();
  function part(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const mesh = oval(details, color, x, y, z, w, h, d);
    mesh.rotation.z = tilt;
    return mesh;
  }
  const locks = hair[i];
  for (const s of [-1, 1]) {
    part(skins[i], s * 0.082, -0.01, -0.008, 0.029, 0.055, 0.033, s * 0.12);
    part("#884830", s * 0.09, -0.01, 0.001, 0.011, 0.03, 0.019);
    part("#36211a", s * 0.032, 0.011, 0.083, 0.035, 0.013, 0.011, 0.06 * s);
    part("#e7dbbe", s * 0.032, 0.01, 0.084, 0.031, 0.009, 0.011, s * 0.07);
    part("#392119", s * 0.032, 0.01, 0.089, 0.011, 0.011, 0.005);
    part("#0b0a0a", s * 0.032, 0.01, 0.091, 0.006, 0.007, 0.003);
    part("#fffcdf", s * 0.032 + 0.002, 0.012, 0.093, 0.0027, 0.0027, 0.002);
    part(locks, s * 0.029, 0.033, 0.092, 0.037, 0.007, 0.009, 0.12 * s);
    part(locks, s * 0.051, 0.032, 0.081, 0.023, 0.005, 0.007, -s * 0.27);
    part("#55291f", s * 0.009, -0.038, 0.108, 0.008, 0.004, 0.006);
    part(locks, s * 0.078, 0.047, -0.003, 0.026, 0.109, 0.104, s * 0.05);
    if (i % 2 === 0)
      part("#efb740", s * 0.088, -0.039, 0.001, 0.009, 0.019, 0.009);
  }
  part("#7e3831", 0, -0.06, 0.099, 0.044, 0.007, 0.007);
  part("#ab5947", 0, -0.066, 0.097, 0.037, 0.009, 0.009);
  part("#4c2422", 0, -0.062, 0.103, 0.039, 0.002, 0.001);
  if (i % 2 === 1) part(locks, 0, -0.052, 0.098, 0.052, 0.01, 0.012);
  else part("#b5241d", 0, 0.046, 0.097, 0.006, 0.007, 0.004);
  part(locks, 0, 0.093, -0.018, 0.183, 0.112, 0.223, 0.09);
  part(locks, 0, 0.023, -0.071, 0.156, 0.189, 0.117);
  for (let j = -4; j <= 4; j++)
    part(
      locks,
      j * 0.016,
      0.092 + 0.013 * Math.cos(j * 0.52),
      0.054 - 0.0014 * j * j,
      0.045,
      0.062,
      0.075,
      0.42,
    );
  if (i % 2 === 0) part(locks, 0, -0.014, -0.128, 0.134, 0.144, 0.112);
  details.updateMatrixWorld();
  const parts = [face];
  details.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    geo.deleteAttribute("uv");
    const tint = new Float32Array(geo.attributes.position.count * 3);
    for (let k = 0; k < tint.length; k += 3) o.material.color.toArray(tint, k);
    geo.setAttribute("color", new T.BufferAttribute(tint, 3));
    parts.push(geo);
  });
  const result = mergeGeometries(parts);
  const pos = result.attributes.position,
    uv = new Float32Array(2 * pos.count);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = 0.5 + Math.atan2(pos.getX(i), pos.getZ(i)) / (2 * Math.PI);
    uv[i * 2 + 1] = 0.5 + pos.getY(i) * 4;
  }
  result.setAttribute("uv", new T.BufferAttribute(uv, 2));
  return result;
}
export function headGeometry(id: number) {
  const i = id % skins.length;
  return (heads[i] ??= sculpt(i));
}
export function face(id: number) {
  const o = expressive(headGeometry(id), complexion, id);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}
const taper = new T.CylinderGeometry(0.52, 0.41, 1, 12);
function segment(
  p: T.Object3D,
  color: string | T.Material,
  length: number,
  w: number,
) {
  const m = box(p, color, 0, -length * 0.5, 0, w, length, w, taper);
  oval(p, color, 0, -length, 0, w * 0.82, w * 0.82, w * 0.82);
  return m;
}
export function passenger(i: number, staff = false) {
  const root = new G(),
    hip = new G(),
    spine = new G(),
    head = face(i);
  root.add(hip);
  hip.add(spine);
  spine.add(head);
  head.position.y = 0.749;
  const shirt = new T.MeshStandardMaterial({
      ...cotton,
      color: ["#bc4726", "#177369", "#235397", "#9e3e55", "#b36b1e"][i % 5],
    }),
    skin = new T.MeshStandardMaterial({ ...pores, color: skins[i % 5] }),
    pants = new T.MeshStandardMaterial({
      ...denim,
      color: i % 2 ? "#333847" : "#3c5472",
    });
  const cloth = new T.CylinderGeometry(0.52, 0.45, 1, 32, 28);
  const vertices = cloth.attributes.position;
  for (let j = 0; j < vertices.count; j++) {
    const y = vertices.getY(j),
      x = vertices.getX(j);
    const drape =
      1 -
      0.095 * Math.cos(y * 7 + 0.7) +
      0.02 * Math.sin(y * 48 + 5 * x) +
      0.016 * Math.sin(y * 71 - 7 * x);
    vertices.setXYZ(j, x * drape, y, vertices.getZ(j) * drape);
  }
  cloth.computeVertexNormals();
  const coat = box(spine, shirt, 0, 0.28, 0, 0.397, 0.515, 0.233, cloth);
  coat.scale.z = 0.271;
  oval(spine, shirt, 0, 0.488, 0, 0.418, 0.174, 0.244);
  oval(hip, pants, 0, 0.004, 0, 0.351, 0.227, 0.245);
  cyl(spine, skin, 0, 0.589, 0, 0.106, 0.141);
  cyl(spine, shirt, 0, 0.551, 0, 0.163, 0.047);
  for (const s of [-1, 1])
    box(spine, shirt, s * 0.052, 0.519, 0.093, 0.061, 0.115, 0.027).rotation.z =
      -s * 0.59;
  box(spine, shirt, 0, 0.279, 0.134, 0.025, 0.455, 0.012);
  box(spine, shirt, 0.096, 0.345, 0.129, 0.105, 0.118, 0.016, 0.007);
  for (let j = 0; j < 4; j++)
    oval(spine, "#e2d3b9", 0, 0.439 - j * 0.096, 0.125, 0.011, 0.011, 0.009);
  const limbs = [-1, 1].map((s) => {
    const leg = new G(),
      shin = new G(),
      arm = new G(),
      fore = new G();
    hip.add(leg);
    leg.position.x = s * 0.09;
    leg.add(shin);
    shin.position.y = -0.418;
    segment(leg, pants, 0.418, 0.17);
    segment(shin, pants, 0.395, 0.131);
    oval(shin, black, 0, -0.424, 0.044, 0.133, 0.103, 0.25);
    spine.add(arm);
    arm.position.set(s * 0.205, 0.487, 0);
    oval(arm, shirt, 0, -0.017, 0, 0.137, 0.154, 0.143);
    segment(arm, shirt, 0.289, 0.127);
    cyl(arm, shirt, 0, -0.251, 0, 0.124, 0.039);
    oval(fore, skin, -s * 0.033, -0.259, 0.028, 0.038, 0.074, 0.04);
    arm.add(fore);
    fore.position.y = -0.288;
    segment(fore, skin, 0.242, 0.086);
    oval(fore, skin, 0, -0.282, 0.011, 0.079, 0.127, 0.071);
    return { leg, shin, arm, fore, s };
  });
  if (!staff && i % 2 === 0) {
    box(spine, "#c28d42", -0.145, 0.304, 0.113, 0.084, 0.48, 0.033).rotation.z =
      -0.093;
    box(spine, "#694732", -0.205, 0.125, -0.01, 0.099, 0.235, 0.247, 0.039);
  }
  root.scale.setScalar(0.945);
  function pose(
    phase: number,
    stride: number,
    sit: number,
    wave: number,
    step: number,
    lean: number,
  ) {
    hip.position.y = 0.926 + Math.abs(Math.cos(phase)) * 0.032 * stride;
    hip.position.x =
      0.036 * Math.cos(phase) * stride + 0.018 * Math.sin(phase * 0.28) * wave;
    hip.rotation.y = -0.105 * Math.sin(phase) * stride;
    spine.rotation.x = lean + 0.014 * Math.sin(phase * 0.45) * wave;
    spine.rotation.y = 0.095 * Math.sin(phase) * stride;
    spine.rotation.z = 0.028 * Math.cos(phase) * stride;
    for (const { s, leg, shin, arm, fore } of limbs) {
      const swing = Math.sin(phase) * s * stride,
        high = s === 1 ? step : 0,
        raise = s === 1 ? wave : 0;
      leg.rotation.x = -0.51 * swing - 1.52 * sit - 0.94 * high;
      shin.rotation.x =
        0.62 * Math.max(0, Math.cos(phase) * s) * stride +
        1.42 * sit +
        0.92 * high;
      if (stride > 0) {
        const u = (phase / (2 * Math.PI) + (s > 0 ? 0.5 : 0)) % 1;
        const lift = u > 0.5 ? Math.sin(2 * Math.PI * (u - 0.5)) : 0;
        const forward = (u < 0.5 ? 0.5 - 2 * u : 2 * u - 1.5) * 0.71 * stride;
        const height =
          0.805 -
          0.143 * lift * stride +
          0.032 * Math.abs(Math.cos(phase)) * stride;
        const bend = Math.acos(
          Math.min(1, Math.hypot(height, forward) / 0.843),
        );
        leg.rotation.x = -Math.atan2(forward, height) - bend;
        shin.rotation.x = 2 * bend;
      }
      arm.rotation.x = 0.43 * swing - 0.15 * step - 0.28 * sit - 0.36 * raise;
      arm.rotation.z = s * (0.085 + raise * 1.91);
      fore.rotation.z = 0.93 * raise + Math.sin(phase) * 0.35 * raise;
      fore.rotation.x = -0.24 - 0.92 * sit;
    }
  }
  pose(0, 0, 0, 1, 0, 0);
  let lastSpeed = 0,
    pitch = 0,
    roll = 0;
  function ride(
    t: number,
    dt: number,
    speed: number,
    steer: number,
    talking: boolean,
  ) {
    const acceleration = T.MathUtils.clamp(
      (speed - lastSpeed) / Math.max(dt, 0.001),
      -9,
      6,
    );
    lastSpeed = speed;
    pitch = T.MathUtils.damp(pitch, 0.055 - 0.016 * acceleration, 5, dt);
    roll = T.MathUtils.damp(
      roll,
      T.MathUtils.clamp(-steer * speed * 0.05, -0.16, 0.16),
      4,
      dt,
    );
    pose(0, 0, 1, 0, 0, pitch + 0.011 * Math.sin(t * 2.5));
    spine.rotation.z = roll;
    head.rotation.y = T.MathUtils.damp(
      head.rotation.y,
      talking ? 0.29 : 0.16 * Math.sin(t * 1.4),
      5,
      dt,
    );
    head.rotation.x =
      -pitch * 0.5 +
      (talking ? 0.064 * Math.sin(9 * t) : 0.018 * Math.sin(t * 2.9));
    head.rotation.z = -roll * 0.67;
    const arm = limbs[1];
    arm.fore.rotation.x -= talking ? 0.62 + 0.27 * Math.sin(t * 7) : 0;
    arm.arm.rotation.z += talking ? 0.25 + 0.11 * Math.cos(t * 4) : 0;
  }
  return { root, head, pose, ride, spine, limbs, shirt, pants };
}
