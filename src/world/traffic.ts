import { saloon, transit, bake } from "./coachwork";
import { pedestrians, walk } from "./walkers";
import { Vec3 } from "cannon-es";
import { crossings, crossingCycle, states } from "./crossings";
import * as T from "three";
import {
  G,
  box,
  cyl,
  oval,
  black,
  paint,
  lit,
  rnd,
  shadow,
  label,
  chrome,
} from "../engine/assets";
import { nodes, edges, intersections, Point, P, greenFor } from "./roads";
import { world, obstacle } from "../vehicle/physics";
const paints = ["#f6f3ea", "#df4331", "#426684", "#aab4b6", "#e4a628"].map(
  paint,
);
const headlight = lit("#ffebbc", 2.3);
const tail = lit("#ef2414", 1.1);
function build(kind: number, style: number) {
  const g = new G(),
    m = paints[Math.floor(rnd() * 5)],
    window = "#203340";
  if (kind === 0) {
    box(g, "#c84024", 0, 1.85, 0, 2.48, 3.18, 9);
    box(g, window, 0, 2.29, 0, 2.51, 1.39, 9.05);
    for (let j = -4; j < 5; j++) box(g, black, 0, 2.3, j, 2.55, 1.4, 0.1);
    box(
      g,
      label("DTC  •  522", "#161c1e", "#ffbc41", 81),
      0,
      3.2,
      0,
      1.8,
      0.36,
      9.08,
    );
    box(g, "#ffd338", 0, 1.48, 0, 2.54, 0.17, 9.1);
  } else if (kind === 1) {
    box(g, "#00954a", 0, 0.64, 0, 1.5, 0.85, 2.67, 0.14);
    box(g, window, 0, 1.38, 0, 1.49, 0.71, 2.35);
    box(g, "#ffc315", 0, 1.85, 0, 1.57, 0.37, 2.55, 0.16);
    box(g, "#ffc315", 0, 1.44, 1.19, 1.54, 0.75, 0.14);
    box(g, window, 0, 1.42, 1.27, 1, 0.45, 0.04);
  } else if (kind === 2) {
    box(g, m, 0, 0.55, 0, 0.52, 0.6, 1.66, 0.22);
    oval(g, "#7364ae", 0, 1.2, 0, 0.62, 0.94, 0.43);
    oval(g, black, 0, 1.79, -0.06, 0.38, 0.42, 0.41);
    box(g, window, 0, 1.8, -0.222, 0.343, 0.164, 0.136, 0.05);
    for (const s of [-1, 1]) {
      box(
        g,
        "#584785",
        s * 0.27,
        1.26,
        -0.156,
        0.161,
        0.161,
        0.459,
        0.062,
      ).rotation.x = -0.6;
      box(g, "#242e3c", s * 0.265, 0.767, -0.18, 0.158, 0.175, 0.52, 0.078);
      box(g, "#242e3c", s * 0.265, 0.53, -0.393, 0.14, 0.517, 0.16, 0.058);
      box(g, black, s * 0.265, 0.29, -0.429, 0.162, 0.138, 0.31, 0.05);
    }
    box(g, black, 0, 1.094, -0.43, 0.73, 0.05, 0.06);
    oval(g, m, 0, 0.813, -0.59, 0.575, 0.62, 0.343);
  } else {
    saloon(g, m, style);
  }
  if (kind < 2) transit(g, kind);
  const w = [1.12, 0.65, 0.1, 0.82][kind],
    d = [4.5, 1.32, 0.8, 2.07][kind];
  if (kind !== 3) {
    if (kind === 1) {
      cyl(g, black, 0, 0.297, -1.04, 0.58, 0.183).rotation.z = Math.PI / 2;
      cyl(g, chrome, 0, 0.297, -1.04, 0.31, 0.217).rotation.z = Math.PI / 2;
    }
    for (const s of [-1, 1]) {
      for (const j of kind === 1 ? [1] : [-1, 1])
        cyl(g, black, w * s, 0.325, j * d * 0.68, 0.65, 0.26).rotation.z =
          Math.PI / 2;
      for (const j of kind === 1 ? [1] : [-1, 1])
        cyl(g, chrome, w * s, 0.325, j * d * 0.68, 0.37, 0.281).rotation.z =
          Math.PI / 2;
      box(g, tail, w * s * 0.79, 0.74, d, 0.33, 0.19, 0.12);
      box(g, headlight, w * s * 0.79, 0.74, -d, 0.32, 0.22, 0.13);
    }
    box(
      g,
      label(
        kind === 0 ? "DL 1P 8539" : "DL 3C 2794",
        kind === 3 ? "#f4f3e9" : "#f7b01e",
        "#151912",
        88,
      ),
      0,
      0.557,
      d + 0.018,
      0.55,
      0.15,
      0.027,
    );
  }
  const out = bake(g);
  shadow(out, w * 2 + 1, d * 2 + 1).position.y = 0.04;
  return out;
}
const axis = new Vec3(0, 1, 0);
export const trafficLights: { o: T.Group; d: number; pace: number }[] = [];
const pool: ReturnType<typeof spawn>[] = [];
// Pack copies of each vehicle part together. Only nearby vehicles enter the GPU buffers.
type Piece = { mesh: T.InstancedMesh; local: T.Matrix4 };
const groups: Piece[][] = [];
const buffers: T.InstancedMesh[] = [];
const temp = new T.Matrix4();
function template(scene: T.Scene, style: number) {
  const root = build(Math.min(3, style), style),
    parts: Piece[] = [];
  root.updateMatrixWorld();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const n = o instanceof T.InstancedMesh ? o.count : 1;
    const mesh = new T.InstancedMesh(o.geometry, o.material, 320 * n);
    mesh.castShadow = o.castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    buffers.push(mesh);
    // Solid-color parts in the original batch have a per-instance tint.
    for (let j = 0; j < n; j++) {
      const local = new T.Matrix4();
      if (o instanceof T.InstancedMesh) {
        o.getMatrixAt(j, local);
        if (o.instanceColor) {
          const color = new T.Color();
          o.getColorAt(j, color);
          for (let k = 0; k < 320; k++) mesh.setColorAt(k * n + j, color);
        }
      }
      parts.push({ mesh, local: local.premultiply(o.matrixWorld) });
    }
  });
  return parts;
}
function spawn(i: number, a: number, b: number, start: number, lane: number) {
  const kind = i % 12 === 0 ? 0 : i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 3;
  const style = kind === 3 ? 3 + (i % 7) : kind;
  const o = new G(),
    d = [9, 2.65, 1.62, 4.15][kind];
  return {
    a,
    b,
    o,
    d,
    init: false,
    lane,
    style,
    pace: 0,
    deferred: 0,
    waiting: 0,
    delay: 0.28 + rnd() * 0.53,
    next: -1,
    turn: false,
    offset: 0,
    t: start,
    v: 6 + rnd() * 5,
    horn: 0,
    collider: obstacle(
      0,
      0.7,
      0,
      [2.4, 1.45, 0.55, 1.8][kind],
      1.35,
      d,
      0,
      true,
    ),
  };
}
const grid = new Map<number, typeof pool>();
const cell = (x: number, z: number) =>
  Math.floor(x / 32) * 128 + Math.floor(z / 32);
const brakes = new T.InstancedMesh(new T.BoxGeometry(), lit("#ff1709", 5), 640);
const distant = new T.InstancedMesh(
  new T.BoxGeometry(),
  new T.MeshLambertMaterial(),
  1600,
);
const coarse = new T.Object3D(),
  color = new T.Color();
function lowModel(c: ReturnType<typeof spawn>) {
  const bus = c.style === 0,
    bike = c.style === 2;
  const width = bus ? 2.4 : bike ? 0.52 : c.style === 1 ? 1.37 : 1.79;
  const h = bus ? 2.9 : bike ? 1.46 : c.style === 1 ? 1.82 : 1.45;
  function block(
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
    tint: string,
  ) {
    coarse.position.set(0, y, z);
    coarse.scale.set(w, height, d);
    coarse.updateMatrix();
    distant.setMatrixAt(
      distant.count,
      temp.multiplyMatrices(c.o.matrix, coarse.matrix),
    );
    distant.setColorAt(distant.count++, color.set(tint));
  }
  block(
    0.54,
    0,
    width,
    0.81,
    c.d,
    bus ? "#cc4020" : c.style === 1 ? "#009147" : bike ? "#303030" : "#a0a8b2",
  );
  block(
    (h + 0.9) * 0.5,
    0.1,
    width * 0.93,
    h - 0.9,
    c.d * (bus ? 0.98 : 0.64),
    "#25313d",
  );
  block(
    h,
    0.1,
    width * 0.95,
    0.13,
    c.d * (bus ? 1 : 0.65),
    c.style === 1 ? "#fabb12" : "#b4b6b9",
  );
}
const lamp = new T.Object3D();
export function traffic(scene: T.Scene) {
  scene.add(brakes, distant);
  distant.frustumCulled = false;
  buffers.push(distant);
  brakes.frustumCulled = false;
  buffers.push(brakes);
  pedestrians(scene);
  for (let i = 0; i < 10; i++) groups.push(template(scene, i));
  nodes.forEach((p, a) =>
    edges[a].forEach((b) => {
      const q = nodes[b],
        len = p.distanceTo(q);
      if (len < 150) return;
      const market = crossings.find(
        (c) => p.x === c.x && q.x === c.x && (p.z - c.z) * (q.z - c.z) < 0,
      );
      const count = market ? 13 : len > 200 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const start = 20 + ((len - 43) * (i + rnd() * 0.42)) / count;
        const at = p.clone().lerp(q, start / len);
        if (
          market &&
          (Math.abs(at.z - market.z) < 9 || Math.abs(at.z + 304) < 12)
        )
          continue;
        if (at.distanceTo(P(-4, 72)) < 19 || at.distanceTo(P(143, 448)) < 22)
          continue;
        pool.push(spawn(pool.length, a, b, start, i % 2 ? 5.8 : 2.35));
      }
    }),
  );
  // Oncoming traffic at the initial pickup and a vehicle ahead in the inner lane.
  const north = nodes.findIndex((p) => p.distanceTo(P(0, 32)) < 0.01),
    south = nodes.findIndex((p) => p.equals(P(0, 220)));
  pool.push(spawn(1, south, north, 174, 2.35), spawn(4, north, south, 27, 5.8));
  trafficLights.push(...pool);
}
export let jam = false;
let congestion = 0;
export function move(
  elapsed: number,
  t: number,
  player: Point,
  honk: boolean,
  pedestrian?: Point,
  hour = 8,
  rain = 0,
  detail = 1,
) {
  crossingCycle(t, hour, rain);
  let stopped = 0;
  walk(t, player, detail);
  const fullRange = (detail === 2 ? 70 : detail === 1 ? 38 : 24) ** 2;
  for (const mesh of buffers) mesh.count = 0;
  for (const bucket of grid.values()) bucket.length = 0;
  for (const car of pool)
    if (car.init) {
      const { x, z } = car.o.position,
        key = cell(x, z);
      let bucket = grid.get(key);
      if (!bucket) grid.set(key, (bucket = []));
      bucket.push(car);
    }
  for (const c of pool) {
    const range = c.o.position.distanceToSquared(player);
    c.deferred += elapsed;
    if (c.init && range > 185 ** 2 && c.deferred < 0.12) continue;
    const dt = c.deferred;
    c.deferred = 0;
    const a = nodes[c.a],
      b = nodes[c.b],
      dir = b.clone().sub(a),
      len = dir.length();
    dir.normalize();
    const left = P(dir.z, -dir.x),
      p = a.clone().addScaledVector(dir, c.t);
    if (c.next < 0) {
      const choices = edges[c.b].filter((x) => x !== c.a);
      const straight = choices.find(
        (j) => nodes[j].clone().sub(b).normalize().dot(dir) > 0.94,
      );
      c.next =
        straight !== undefined && rnd() < 0.72
          ? straight
          : (choices[Math.floor(rnd() * choices.length)] ?? c.a);
      c.turn = c.next !== straight;
    }
    if (
      honk &&
      p.distanceTo(player) < 23 &&
      (player.x - p.x) * dir.x + (player.z - p.z) * dir.z < 0
    )
      c.horn = 2.8;
    c.horn = Math.max(0, c.horn - dt);
    const junction = intersections.includes(b);
    const narrow = Math.min(
      len < 30 ? 1 : 0.15 + Math.max(0, 1 - Math.min(c.t, len - c.t) / 15),
      1,
    );
    p.addScaledVector(left, T.MathUtils.lerp(c.lane, 3.65, narrow) + c.offset);
    // Give a parked auto room when it straddles two lanes. Inner traffic
    // keeps right and the outer lane moves toward the kerb.
    const dx = player.x - p.x,
      dz = player.z - p.z;
    const lateral = left.x * dx + left.z * dz;
    const separation = Math.abs(lateral);
    const along = dir.x * dx + dir.z * dz;
    if (
      len > 60 &&
      narrow < 0.25 &&
      along > -9 &&
      along < 27 &&
      separation > 0.7 &&
      separation < 2.3
    ) {
      const space =
        Math.min(0.96, 2.32 - separation) *
        (1 - T.MathUtils.smoothstep(Math.abs(along), 7, 26));
      if ((c.lane < 4 && lateral > 0) || (c.lane > 4 && lateral < 0))
        p.addScaledVector(left, -Math.sign(lateral) * space);
    }
    const red = junction && !greenFor(t, Math.abs(dir.z) > 0.5);
    // Search nearby lanes, including crossing traffic, before moving aside.
    const remaining = len - c.t;
    let gap = red && remaining > 10 ? remaining - 12 - c.d * 0.5 : Infinity;
    if (Math.abs(dir.z) > 0.99)
      for (let j = 0; j < crossings.length; j++) {
        const crossing = crossings[j];
        if (!states[j] || Math.abs(crossing.x - p.x) > crossing.width) continue;
        const distance = (crossing.z - p.z) * dir.z - c.d * 0.5;
        if (distance > 1.8) gap = Math.min(gap, distance - 2.5);
      }
    let leader = 0,
      clear = !junction || remaining > 20;
    const key = cell(p.x, p.z);
    function check(q: Point, r: number, speed = 0, width = 2.05) {
      const dx = q.x - p.x,
        dz = q.z - p.z;
      const ahead = dx * dir.x + dz * dir.z,
        lateral = dx * left.x + dz * left.z;
      if (Math.abs(ahead) < 8 + r && lateral > 0.12 && lateral < 3.6)
        clear = false;
      const distance = ahead - c.d * 0.5 - r;
      if (ahead > 0 && Math.abs(lateral) < width && distance < gap) {
        gap = distance;
        leader = speed;
      }
    }
    check(player, 1.65, 0, 2.23);
    if (pedestrian) check(pedestrian, 1.1, 0, 2.45);
    for (let x = -1; x <= 1; x++)
      for (let z = -1; z <= 1; z++) {
        const bucket = grid.get(key + x * 128 + z);
        if (bucket)
          for (const k of bucket)
            if (k !== c) {
              const v = k.collider.velocity;
              const projection = dir.x * v.x + dir.z * v.z;
              check(
                k.o.position,
                k.d * 0.5,
                Math.max(0, projection),
                k.style === 0 ? 2.26 : 1.94,
              );
            }
      }
    c.offset = T.MathUtils.damp(
      c.offset,
      c.horn && clear && len > 50 ? 1.24 : 0,
      2.9,
      dt,
    );
    // Match the lead vehicle at a 1.1 second headway. Cap approach speed by braking distance.
    const cruise =
      len < 30
        ? 5
        : c.turn && remaining < 22
          ? Math.min(c.v, 3.2 + remaining * 0.26)
          : c.v;
    let allowed = Math.max(
      0,
      Math.min(
        cruise * (1 - 0.19 * rain),
        leader + (gap - 1.65 - (1.1 + 0.37 * rain) * c.pace) * 0.84,
        Math.sqrt(leader ** 2 + 9 * Math.max(0, gap - 1.65)),
      ),
    );
    if (allowed < 0.17 && c.pace < 0.35) c.waiting = c.delay + 0.3 * rain;
    else c.waiting = Math.max(0, c.waiting - dt);
    if (c.waiting > 0) allowed = 0;
    if (c.pace < 1.5 && p.distanceToSquared(player) < 64 * 64) stopped++;
    c.pace = Math.max(
      0,
      c.pace +
        T.MathUtils.clamp(
          allowed - c.pace,
          -dt * (gap < 3 ? 13 : 5.8),
          dt * (c.style === 0 ? 1.7 : 3.2),
        ),
    );
    c.t += dt * c.pace;
    if (c.t >= len) {
      c.a = c.b;
      c.b = c.next;
      c.next = -1;
      c.t -= len;
    }
    const yaw = Math.atan2(-dir.x, -dir.z),
      delta = yaw - c.o.rotation.y;
    if (!c.init) {
      c.o.position.copy(p);
      c.o.rotation.y = yaw;
      c.init = true;
    }
    const velocity = c.collider.velocity;
    velocity.set(p.x - c.o.position.x, 0, p.z - c.o.position.z);
    velocity.scale((1 - Math.exp(-dt * 6)) / dt, velocity);
    c.o.position.lerp(p, 1 - Math.exp(-dt * 6));
    c.o.rotation.y +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 5));
    if (range > fullRange && range < 145 ** 2) {
      c.o.updateMatrix();
      lowModel(c);
    } else if (range <= fullRange) {
      c.o.updateMatrix();
      if (allowed < c.pace - 0.45 || c.pace < 0.4) {
        const w = [0.87, 0.57, 0, 0.65][Math.min(3, c.style)];
        for (let i = 0; i < (w ? 2 : 1); i++) {
          lamp.position.set(
            i ? w : -w,
            c.style === 0 ? 0.93 : 0.69,
            c.d * 0.5 + 0.028,
          );
          lamp.scale.set(w ? 0.225 : 0.14, 0.096, 0.067);
          lamp.updateMatrix();
          brakes.setMatrixAt(
            brakes.count++,
            temp.multiplyMatrices(c.o.matrix, lamp.matrix),
          );
        }
      }
      for (const { mesh, local } of groups[c.style])
        mesh.setMatrixAt(
          mesh.count++,
          temp.multiplyMatrices(c.o.matrix, local),
        );
    }
    // Cannon only needs traffic bodies in reach of the player. AI still uses the full lane grid.
    const close =
      p.distanceToSquared(player) < (c.collider.world ? 56 : 46) ** 2;
    if (!close) {
      if (c.collider.world) world.removeBody(c.collider);
      continue;
    }
    if (!c.collider.world) world.addBody(c.collider);
    c.collider.position.set(c.o.position.x, 0.7, c.o.position.z);
    c.collider.quaternion.setFromAxisAngle(axis, c.o.rotation.y);
    c.collider.aabbNeedsUpdate = true;
  }
  if (distant.instanceColor) distant.instanceColor.needsUpdate = true;
  congestion = T.MathUtils.damp(congestion, stopped >= 4 ? 1 : 0, 1.5, elapsed);
  jam = congestion > (jam ? 0.22 : 0.79);
  for (const mesh of buffers) {
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
