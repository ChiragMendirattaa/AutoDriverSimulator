import { beginContact, contacts, pedestrianShadow } from "./contact";
import { forward } from "../vehicle/physics";
import { crossings } from "./crossings";
import { markets } from "./night";
import { cotton } from "../engine/textiles";
import * as T from "three";
import { streets, Point, circles, P } from "./roads";
import { headGeometry, complexion } from "./humans";
const crowdHeads = Array.from(
  { length: 5 },
  (_, i) => new T.InstancedMesh(headGeometry(i), complexion, 48),
);
const walkers: {
  cross?: number;
  stream?: number;
  x: number;
  z: number;
  alongX: boolean;
  length: number;
  pace: number;
  phase: number;
  color: string;
  skin: string;
  h: number;
}[] = [];
const body = new T.InstancedMesh(
  new T.SphereGeometry(1, 8, 5),
  new T.MeshLambertMaterial({ map: cotton.map }),
  5500,
);
const pose = new T.Object3D(),
  part = new T.Object3D(),
  tint = new T.Color(),
  matrix = new T.Matrix4();
const shirts = [
  "#d38236",
  "#446ca4",
  "#b42743",
  "#d7c9b3",
  "#318977",
  "#675987",
  "#eee4c9",
  "#56738c",
  "#e94c37",
];
let seed = 874;
function rand() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function pedestrians(scene: T.Scene) {
  contacts(scene);
  for (const head of crowdHeads) {
    head.frustumCulled = false;
    head.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(head);
  }
  body.instanceMatrix.setUsage(T.DynamicDrawUsage);
  body.frustumCulled = false;
  body.castShadow = body.receiveShadow = true;
  scene.add(body);
  crossings.forEach(({ x, z, width }, cross) => {
    for (let i = 0; i < 6; i++)
      walkers.push({
        cross,
        x,
        z: z - 1.4 + 0.55 * i,
        alongX: true,
        length: width + 1.4,
        pace: (width + 1.4) / 5.45,
        phase: i * 0.26,
        color: shirts[i],
        skin: "#a26843",
        h: 0.91 + 0.03 * i,
      });
  });
  for (const [x, z, d] of markets)
    for (const s of [-1, 1]) {
      // Each stream has its own walking speed and spacing. Groups stop near the canopies.
      for (let lane = 0; lane < 3; lane++)
        for (let k = 0; k < 32; k++) {
          const browsing = lane === 2;
          const length = browsing ? 1.2 : 77;
          const center = browsing ? z + (k - 15.5) * 4.7 : z;
          if (browsing && Math.abs(center - z) < 7) continue;
          walkers.push({
            alongX: false,
            stream: browsing ? undefined : s,
            x: x + s * (d + 0.68 + lane * 1.18 + rand() * 0.09),
            z: center,
            length,
            pace: browsing ? 0.14 : 1.05 + lane * 0.32,
            phase: browsing
              ? rand() * 4
              : ((k + 0.32 * rand()) * 4 * length) / 32 + lane * 79,
            color: shirts[Math.floor(rand() * shirts.length)],
            skin: rand() < 0.5 ? "#bd774b" : "#8c4f32",
            h: 0.88 + 0.19 * rand(),
          });
        }
    }
  for (const road of streets)
    for (const block of [-330, -110, 110, 330])
      for (const alongX of [true, false])
        for (const s of [-1, 1]) {
          const edge =
            road +
            s *
              (alongX && road === 440 && s > 0
                ? 452 - 440 + rand() * 1.8
                : ((alongX ? block : road) > 0 && (alongX ? road : block) < -220
                    ? 8
                    : 12) +
                  rand() * 1.4);
          const n = road === 440 && alongX ? 9 : 5;
          for (let k = 0; k < n; k++) {
            const center = block + (k % 2 ? 37 : -37),
              length = 28 + rand() * 18;
            walkers.push({
              alongX,
              x: alongX ? center : edge,
              z: alongX ? edge : center,
              length,
              pace: 1.03 + rand() * 0.61,
              phase: rand() * length * 4,
              color: shirts[Math.floor(rand() * shirts.length)],
              skin: rand() < 0.5 ? "#aa683f" : "#84462f",
              h: 0.92 + rand() * 0.14,
            });
          }
        }
}
export function walk(t: number, camera: Point, detail = 1) {
  beginContact();
  let count = 0;
  for (const head of crowdHeads) head.count = 0;
  function ball(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angle = 0,
  ) {
    part.position.set(x, y, z);
    part.rotation.x = angle;
    part.scale.set(w, h, d);
    part.updateMatrix();
    body.setMatrixAt(count, matrix.multiplyMatrices(pose.matrix, part.matrix));
    body.setColorAt(count++, tint.set(color));
  }
  for (const w of walkers) {
    const crossing = w.cross !== undefined;
    const clock = crossing ? (t + 13 * w.cross!) % 54 : 0;
    const travelTime = T.MathUtils.clamp(clock - 2.7 - w.phase, 0, 10.9);
    const moving = !crossing || (travelTime > 0 && travelTime < 10.9);
    const distance = crossing
      ? travelTime * w.pace +
        ((Math.round(w.phase / 0.26) + Math.floor((t + 13 * w.cross!) / 54)) % 2
          ? 2 * w.length
          : 0)
      : w.phase + t * w.pace;
    const dist = distance % (4 * w.length),
      dir = dist < 2 * w.length ? 1 : -1;
    const travel = w.length - Math.abs(2 * w.length - dist),
      x =
        w.x +
        (w.alongX ? travel : 0) +
        (w.stream && dir < 0 ? w.stream * 0.59 : 0),
      z = w.z + (w.alongX ? 0 : travel);
    if (
      (x - camera.x) ** 2 + (z - camera.z) ** 2 >
        (detail === 2 ? 104 : detail === 1 ? 77 : 52) ** 2 ||
      circles.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 48 ** 2)
    )
      continue;
    const near = (x - camera.x) ** 2 + (z - camera.z) ** 2;
    if (count > body.instanceMatrix.count - 22) break;
    const cycle = distance * 4.96;
    const stride = moving ? Math.min(1, w.pace * 1.7) : 0;
    const bob = 0.024 * Math.sin(cycle) ** 2 * stride;
    const sway =
      0.029 * Math.sin(cycle) * stride + 0.008 * Math.sin(t * 1.8 + w.phase);
    pose.position.set(x, (z > 450 ? 0.12 : 0.024) + bob, z);
    pose.rotation.y = w.alongX ? dir * Math.PI * 0.5 : dir < 0 ? Math.PI : 0;
    pose.translateX(sway);
    pose.scale.setScalar(w.h);
    pose.updateMatrix();
    if (near < 32 * 32)
      pedestrianShadow(pose.position.x, pose.position.z, camera, forward);
    const pants = "#232d3b";
    ball(0, 0.86, 0, 0.188, 0.17, 0.137, pants);
    ball(
      -sway * 0.6,
      1.17,
      0.014 * stride,
      0.217,
      0.36 + 0.004 * Math.sin(3 * t + w.phase),
      0.144,
      w.color,
      0.055 * stride,
    );
    ball(0, 1.48, 0, 0.07, 0.115, 0.075, w.skin);
    if (
      (x - camera.x) ** 2 + (z - camera.z) ** 2 <
      (detail === 2 ? 14 : detail === 1 ? 8 : 6) ** 2
    ) {
      const face = crowdHeads[Math.floor(w.phase * 193) % 5];
      part.position.set(0, 1.636, 0.016);
      part.scale.setScalar(1.06);
      part.rotation.set(
        0,
        0.24 * Math.sin(t + w.phase) + (w.pace < 0.3 ? 0.47 : 0),
        0,
      );
      part.updateMatrix();
      face.setMatrixAt(
        face.count++,
        matrix.multiplyMatrices(pose.matrix, part.matrix),
      );
    } else {
      ball(0, 1.637, 0.018, 0.119, 0.156, 0.126, w.skin);
      ball(0, 1.718, -0.01, 0.126, 0.104, 0.137, "#231c1b");
    }
    if (near > (detail === 2 ? 46 : detail === 1 ? 28 : 17) ** 2) {
      for (const s of [-1, 1])
        ball(
          0.087 * s,
          0.46,
          0,
          0.091,
          0.46,
          0.108,
          pants,
          s * Math.sin(cycle) * 0.21 * stride,
        );
      continue;
    }
    if (w.phase % 3 < 1) {
      ball(0.12, 1.238, 0.107, 0.081, 0.295, 0.049, "#e9b854", 0.025);
      ball(0.215, 0.92, 0.066, 0.086, 0.132, 0.119, "#703e23");
    }
    for (const s of [-1, 1]) {
      // The planted foot moves back at ground speed. The other foot clears
      // the road before the heel strike. Solve the two linked leg angles.
      const phase = (cycle / (2 * Math.PI) + (s === 1 ? 0.5 : 0)) % 1;
      const lift =
        phase > 0.5 ? Math.sin(2 * Math.PI * (phase - 0.5)) * stride : 0;
      const footZ =
        ((phase < 0.5 ? 0.5 - 2 * phase : 2 * phase - 1.5) * 0.633 * stride) /
        w.h;
      const ankle = 0.062 - bob / w.h + 0.139 * lift;
      const span = 0.869 - ankle;
      const bend = Math.acos(
        T.MathUtils.clamp(Math.hypot(span, footZ) / 0.852, 0, 1),
      );
      const swing = -Math.atan2(footZ, span) - bend,
        knee = swing + 2 * bend;
      const ky = 0.869 - 0.426 * Math.cos(swing),
        kz = -0.426 * Math.sin(swing);
      ball(
        0.092 * s,
        (0.869 + ky) / 2,
        kz * 0.5,
        0.092,
        0.26,
        0.092,
        pants,
        swing,
      );
      ball(
        0.092 * s,
        ky - 0.198 * Math.cos(knee),
        kz - 0.198 * Math.sin(knee),
        0.071,
        0.236,
        0.074,
        pants,
        knee,
      );
      ball(
        0.092 * s,
        ankle,
        footZ + 0.056,
        0.075,
        0.056,
        0.144,
        "#242223",
        0.42 * lift,
      );
      const arm = -swing * 0.83 - 0.05 - 0.14 * (1 - stride),
        elbow = -0.32 * Math.sin(arm);
      ball(s * 0.219, 1.24, elbow * 0.5, 0.073, 0.205, 0.076, w.color, arm);
      ball(
        s * 0.236,
        1.09 - 0.135 * Math.cos(arm - 0.32),
        elbow - 0.135 * Math.sin(arm - 0.32),
        0.053,
        0.19,
        0.056,
        w.skin,
        arm - 0.32,
      );
    }
  }
  for (const head of crowdHeads) {
    head.visible = head.count > 0;
    if (head.visible) head.instanceMatrix.needsUpdate = true;
  }
  body.count = count;
  body.instanceMatrix.needsUpdate = true;
  if (body.instanceColor) body.instanceColor.needsUpdate = true;
}
