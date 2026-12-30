import { wear } from "./damage";
import * as C from "cannon-es";
import { MathUtils, Vector3 } from "three";
export const world = new C.World({ gravity: new C.Vec3(0, -9.81, 0) });
// Traffic follows kinematic paths. Only the player is dynamically simulated.
// Keep SAP's ray queries for the wheels and skip static scenery pairs.
class PlayerBroadphase extends C.SAPBroadphase {
  override collisionPairs(w: C.World, a: C.Body[], b: C.Body[]) {
    for (const other of w.bodies) {
      if (other === body || !this.needBroadphaseCollision(body, other))
        continue;
      if (other.aabbNeedsUpdate) other.updateAABB();
      if (body.aabbNeedsUpdate) body.updateAABB();
      if (body.aabb.overlaps(other.aabb)) {
        a.push(body);
        b.push(other);
      }
    }
  }
}
world.broadphase = new PlayerBroadphase(world);
export function obstacle(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  angle = 0,
  moving = false,
) {
  const b = new C.Body({
    type: moving ? C.Body.KINEMATIC : C.Body.STATIC,
    position: new C.Vec3(x, y, z),
    shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)),
  });
  b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), angle);
  world.addBody(b);
  return b;
}
obstacle(0, -0.5, 0, 1000, 1, 1000);
for (const s of [-494, 494]) {
  obstacle(s, 2, 0, 2, 5, 990);
  obstacle(0, 2, s, 990, 5, 2);
}
export const body = new C.Body({
  mass: 365,
  linearDamping: 0.067,
  angularDamping: 0.48,
});
body.addShape(new C.Box(new C.Vec3(0.69, 0.38, 1.28)), new C.Vec3(0, 0.17, 0));
body.addShape(new C.Box(new C.Vec3(0.61, 0.38, 1)), new C.Vec3(0, 0.95, 0));
// A recovery needs both supported wheels and room for the full chassis.
export function clearRoad(p: Vector3) {
  if (Math.abs(p.x) > 490 || Math.abs(p.z) > 490) return false;
  for (const other of world.bodies) {
    if (other === body) continue;
    if (other.aabbNeedsUpdate) other.updateAABB();
    const { lowerBound: a, upperBound: b } = other.aabb;
    if (b.y <= 0.12 || a.y > 2.5) continue;
    const pad = other.type === C.Body.KINEMATIC ? 3.2 : 1.65;
    if (
      p.x >= a.x - pad &&
      p.x <= b.x + pad &&
      p.z >= a.z - pad &&
      p.z <= b.z + pad
    )
      return false;
  }
  // The continuous ground collider spans every lane inside the boundary.
  return true;
}
// Modify the ray contact depth for shallow depressions without a dense ground mesh.
class RoadVehicle extends C.RaycastVehicle {
  override castRay(wheel: C.WheelInfo) {
    const depth = super.castRay(wheel);
    if (depth < 0) return depth;
    const p = wheel.raycastResult.hitPointWorld;
    const x = p.x + 4 - 220 * Math.round((p.x + 4) / 220);
    for (const z of [101, -124, 314]) {
      const d = (x / 0.8) ** 2 + ((p.z - z) / 0.6) ** 2;
      if (d < 1) wheel.suspensionLength += 0.086 * (1 - d);
    }
    return depth;
  }
}
export const vehicle = new RoadVehicle({
  chassisBody: body,
  indexRightAxis: 0,
  indexUpAxis: 1,
  indexForwardAxis: 2,
});
for (const [x, z] of [
  [0, -1],
  [-0.59, 0.83],
  [0.59, 0.83],
])
  vehicle.addWheel({
    chassisConnectionPointLocal: new C.Vec3(x, 0, z),
    axleLocal: new C.Vec3(1, 0, 0),
    directionLocal: new C.Vec3(0, -1, 0),
    radius: 0.26,
    suspensionRestLength: 0.36,
    suspensionStiffness: 39,
    dampingCompression: 4.2,
    dampingRelaxation: 5.3,
    frictionSlip: 2.65,
    rollInfluence: 0.36,
    maxSuspensionTravel: 0.22,
  });
vehicle.addToWorld(world);
export function reset(p = new Vector3(-4, 0, 72)) {
  speed = steer = 0;
  braking = false;
  body.position.set(p.x, 0.68, p.z);
  body.velocity.setZero();
  body.angularVelocity.setZero();
  body.quaternion.set(0, 0, 0, 1);
  body.aabbNeedsUpdate = true;
}
export let speed = 0,
  steer = 0,
  braking = false;
export const forward = new Vector3();
reset();
export function drive(
  dt: number,
  keys: Set<string>,
  tiers: number[],
  model: number,
  enabled: boolean,
  hold = false,
) {
  const [motor, torque, brakes, susp] = tiers;
  forward.set(0, 0, -1).applyQuaternion(body.quaternion).setY(0).normalize();
  speed = forward.dot(body.velocity);
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const gas = down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
  steer = MathUtils.damp(
    steer,
    ((down("KeyA", "ArrowLeft") - down("KeyD", "ArrowRight")) * 0.58) /
      (1 + 0.095 * Math.abs(speed)),
    7,
    dt,
  );
  vehicle.setSteeringValue(steer + wear.pull, 0);
  braking = hold || keys.has("Space") || gas * speed < -0.5;
  const power =
    enabled &&
    !braking &&
    speed * gas < (gas < 0 ? 5 : 14 + motor * 1.65 + model * 2)
      ? gas * wear.power * (665 + torque * 89 + model * 110)
      : 0;
  vehicle.wheelInfos.forEach((w, i) => {
    w.dampingCompression = 4 + susp * 0.55;
    w.dampingRelaxation = 5 + susp * 0.5;
    vehicle.applyEngineForce(i ? power : 0, i);
    vehicle.setBrake(braking ? 17 + brakes * 4 : gas ? 0 : 1.8, i);
  });
  world.step(1 / 90, dt, 10);
}
