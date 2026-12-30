import * as T from "three";
import {
  P,
  Point,
  route,
  stops,
  length,
  pumps,
  nearestRoad,
  nodes,
} from "../world/roads";
import { passenger } from "../world/humans";
import { beginTransfer, animateTransfer, transfer } from "./boarding";
export { transfer } from "./boarding";
let worldScene: T.Scene;
import { G, lit } from "../engine/assets";
import { trafficLights } from "../world/traffic";
import { body, reset, speed, clearRoad, forward } from "../vehicle/physics";
import type { ContactEquation } from "cannon-es";
import { impact, initDamage, rebuild, type Impact } from "../vehicle/damage";
import { auto, customize } from "../vehicle/model";
const key = "delhi-driver-2";
export const state = {
  cash: 1250,
  rating: 5,
  fuel: 8,
  health: 100,
  impacts: [] as Impact[],
  tiers: [0, 0, 0, 0, 0, 0],
  style: [0, 0, 0, 0, 0, 0],
  model: 0,
  owned: 0,
  quality: 1,
  occlusion: true,
  motionBlur: 1,
  colorGrade: 1,
  rides: 0,
};
try {
  Object.assign(state, JSON.parse(localStorage.getItem(key) || "{}"));
} catch {}
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {}
}
export const capacity = () => 8 + state.tiers[4] * 2;
export const pos = P(-4, 72),
  line = new G(),
  beacon = new G(),
  people = stops.map(([name, x, z], i) => {
    const actor = passenger(i);
    actor.root.position.set(x, z > 450 ? 0.12 : 0.013, z);
    return { ...actor, p: P(x, z), name, returnAfter: 0 };
  });
export let notice = "",
  messageTime = 0,
  request = -1,
  active = -1,
  target: Point | null = null,
  path: Point[] = [],
  fare = 0,
  bonus = 0,
  estimate = 0,
  km = 0,
  seconds = 0,
  damage = 0;
let ignore = -1,
  cool = 0,
  refresh = 0,
  dist = 0;
const ribbon = new T.PlaneGeometry(0.36, 1).rotateX(-Math.PI / 2);
const gps = lit("#14ebbf", 1.5);
export function tell(s: string, duration = 3.2) {
  notice = s;
  messageTime = duration;
}
export function initGame(scene: T.Scene) {
  scene.add(line, beacon, ...people.map((p) => p.root));
  const ring = new T.Mesh(new T.RingGeometry(1.6, 1.8, 48), gps);
  ring.rotation.x = -Math.PI / 2;
  beacon.add(ring);
  worldScene = scene;
  initDamage(auto);
  rebuild(state.impacts, state.health);
  customize(state.style);
  body.addEventListener("collide", (e: { contact: ContactEquation }) => {
    const force = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (force > 2 && cool <= 0) {
      cool = 1;
      damage++;
      const hit = impact(body, e.contact, force);
      state.impacts.push(hit);
      if (state.impacts.length > 16) state.impacts.shift();
      state.health = Math.max(0, state.health - hit.loss);
      rebuild(state.impacts, state.health);
      state.rating = Math.max(1, state.rating - 0.08);
      tell(
        (hit.side
          ? hit.x > 0
            ? "Right side"
            : "Left side"
          : hit.z < 0
            ? "Front"
            : "Rear") +
          " hit  •  " +
          state.health +
          "% condition",
      );
      save();
    }
  });
}
export const dest = (i: number) =>
  (i + 1 + (state.rides % (people.length - 1))) % people.length;
export function navigate(p: Point | null) {
  target = p;
  refresh = 0;
}
let tripRate = 1;
export function refreshQuote() {
  if (request >= 0)
    estimate =
      Math.round((30 + km * 32) * (1 + state.tiers[5] * 0.1)) + bonus + 10;
}
export function accept() {
  if (request < 0 || active >= 0) return;
  if (Math.abs(speed) > 0.8) return tell("Stop to let the passenger board");
  tripRate = 1 + state.tiers[5] * 0.1;
  active = request;
  request = -1;
  seconds = damage = dist = fare = 0;
  navigate(null);
  beacon.visible = false;
  line.clear();
  path = [];
  beginTransfer(people[active], people[active].p, true, worldScene);
  tell("Passenger boarding", 1.6);
}
export function skip() {
  if (request < 0) return;
  ignore = request;
  request = -1;
}
export const atPump = () => pumps.some((p) => p.distanceTo(pos) < 16);
export function repair() {
  spend(3 * (100 - state.health), () => {
    state.health = 100;
    state.impacts = [];
    rebuild([], 100);
  });
}
export function spend(n: number, fn: () => void) {
  if (n > state.cash) {
    tell("Insufficient balance");
    return;
  }
  state.cash -= n;
  fn();
  save();
}
export function refuel() {
  if (!atPump()) {
    tell("Visit a green IGL station");
    return;
  }
  if (
    Math.abs(speed) > 0.5 ||
    Math.hypot(body.velocity.x, body.velocity.z) > 0.5
  )
    return tell("Park to refill");
  spend(Math.round((capacity() - state.fuel) * 65), () => {
    state.fuel = capacity();
    tell("Tank filled");
  });
}
export function recover() {
  const closest = people
    .slice()
    .sort((a, b) => a.p.distanceTo(pos) - b.p.distanceTo(pos))[0];
  const { q, u, v } = nearestRoad(closest.p);
  const along = nodes[v].clone().sub(nodes[u]).normalize();
  const normal = P(along.z, -along.x);
  if (normal.dot(closest.p.clone().sub(q)) < 0) normal.negate();
  const candidate = q.clone();
  let found = false;
  search: for (const offset of [0, 4, -4, 8, -8, 12, -12, 16, -16]) {
    for (const lane of [4, 2, 6, -4, -2, -6]) {
      candidate
        .copy(q)
        .addScaledVector(normal, lane)
        .addScaledVector(along, offset);
      if (!clearRoad(candidate)) continue;
      if (
        trafficLights.some(
          (c) =>
            c.o.position.distanceToSquared(candidate) < (c.d * 0.5 + 3.1) ** 2,
        )
      )
        continue;
      found = true;
      break search;
    }
  }
  if (!found) return tell("Road blocked • Try recovery again in a moment");
  reset(candidate);
  // Face the direction of travel for the selected left-hand lane.
  const lateral = candidate.clone().sub(q);
  forward.copy(along);
  if (along.z * lateral.x - along.x * lateral.z < 0) forward.negate();
  body.quaternion.setFromEuler(0, Math.atan2(-forward.x, -forward.z), 0);
  pos.copy(candidate);
  cool = Math.max(cool, 0.6);
  refresh = 0;
  tell("Recovered near " + closest.name);
  if (state.health === 0 || state.fuel <= 0) {
    state.health = Math.max(15, state.health);
    rebuild(state.impacts, state.health);
    state.fuel = Math.max(1, state.fuel);
    state.cash = Math.max(0, state.cash - 100);
  }
  save();
}
export function updateGame(dt: number, t: number) {
  pos.set(body.position.x, 0, body.position.z);
  cool -= dt;
  refresh -= dt;
  messageTime -= dt;
  const travel = (Math.abs(speed) * dt) / 1000;
  if (travel > 0.000001)
    state.fuel = Math.max(
      0,
      state.fuel - travel / (state.model === 2 ? 34 : 22),
    );
  people.forEach((actor, i) => {
    if (i === active) return;
    const d = actor.p.distanceTo(pos);
    if (actor.returnAfter > t) {
      actor.root.visible =
        actor.returnAfter - t > 9 && actor.root.position.distanceTo(pos) < 45;
      return;
    }
    actor.root.visible = d < 72;
    if (!actor.root.visible) return;
    actor.root.position.set(
      actor.p.x,
      actor.p.z > 450 ? 0.12 : 0.013,
      actor.p.z,
    );
    actor.root.rotation.set(
      0,
      Math.atan2(pos.x - actor.p.x, pos.z - actor.p.z),
      0,
    );
    actor.head.rotation.y = 0.11 * Math.sin(t + i);
    actor.pose(t * 5 + i, 0, 0, d < 34 ? 1 : 0, 0, 0);
  });
  if (transfer) {
    const entering = transfer === "boarding";
    if (!animateTransfer(people[active], dt)) return;
    if (entering) {
      fare = 30;
      navigate(people[dest(active)].p);
      tell("Passenger aboard  •  Follow the green route");
    } else {
      const payout =
        fare +
        Math.max(0, 10 - damage * 5) +
        (seconds < km * 150 + 30 ? bonus : 0);
      state.cash += payout;
      state.rides++;
      state.rating = Math.min(5, state.rating + 0.05);
      people[active].returnAfter = t + 12;
      active = -1;
      fare = 0;
      navigate(null);
      save();
      tell("Trip complete  •  +₹" + payout);
    }
  }
  const near = people.findIndex(
    (p) => p.returnAfter <= t && p.p.distanceTo(pos) < 21,
  );
  if (ignore >= 0 && people[ignore].p.distanceTo(pos) >= 21) ignore = -1;
  if (active < 0) {
    if (request !== near && (near < 0 || near !== ignore)) {
      request = near;
      if (near >= 0) {
        km = length(route(people[near].p, people[dest(near)].p)) / 1000;
        bonus = 10 + (near % 3) * 5;
        refreshQuote();
      }
    }
  } else {
    seconds += dt;
    dist += travel;
    fare = Math.round((30 + dist * 32 + seconds * 0.08) * tripRate);
    if (target && target.distanceTo(pos) < 13 && Math.abs(speed) < 0.8) {
      beacon.visible = false;
      line.clear();
      path = [];
      beginTransfer(people[active], target, false, worldScene);
      tell("Passenger getting out", 1.5);
      return;
    }
  }
  if (active < 0 && target && target.distanceTo(pos) < 9) navigate(null);
  if (refresh <= 0) {
    refresh = 0.6;
    line.clear();
    path = target ? route(pos.clone(), target) : [];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        d = a.distanceTo(b);
      if (d < 0.05) continue;
      const strip = new T.Mesh(ribbon, gps);
      strip.scale.z = d;
      strip.position.lerpVectors(a, b, 0.5);
      strip.position.y = 0.135;
      strip.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      line.add(strip);
    }
  }
  beacon.visible = !!target || request >= 0;
  if (beacon.visible)
    beacon.position.copy(target || people[request].p).setY(0.22);
}
window.addEventListener("pagehide", save);
setInterval(save, 5000);
