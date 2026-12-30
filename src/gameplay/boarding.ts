import * as T from "three";
import { auto } from "../vehicle/model";
import { body } from "../vehicle/physics";
import { passenger } from "../world/humans";
type Passenger = ReturnType<typeof passenger>;
const smooth = T.MathUtils.smoothstep;
export let transfer: "boarding" | "exiting" | "" = "";
export const cameraEye = new T.Vector3(),
  focus = new T.Vector3(),
  foot = new T.Vector3();
let seconds = 0,
  side = 1,
  length = 0;
const door = new T.Vector3(),
  curb = new T.Vector3(),
  start = new T.Vector3(),
  relative = new T.Vector3();
const rotation = new T.Quaternion(),
  origin = new T.Vector3(),
  one = new T.Vector3(1, 1, 1);
const space = new T.Matrix4();
function chassis() {
  origin.copy(body.position);
  rotation.copy(body.quaternion);
  space.compose(origin, rotation, one);
}
export function beginTransfer(
  actor: Passenger,
  stop: T.Vector3,
  boarding: boolean,
  scene: T.Scene,
) {
  chassis();
  transfer = boarding ? "boarding" : "exiting";
  seconds = 0;
  curb.copy(stop);
  curb.y = curb.z > 450 ? 0.12 : 0.013;
  relative.copy(curb).applyMatrix4(space.clone().invert());
  side = relative.x >= 0 ? 1 : -1;
  door.set(side * 1.14, -origin.y + 0.018, 0.31);
  if (!boarding) {
    scene.attach(actor.root);
    // Leave space for a new passenger waiting at the same stop.
    if (Math.abs(relative.x) > Math.abs(relative.z)) curb.z += 1.2;
    else curb.x += 1.2;
  }
  start.copy(door).applyMatrix4(space);
  length = Math.max(0.5, start.distanceTo(curb));
  animateTransfer(actor, 0);
}
export function animateTransfer(actor: Passenger, dt: number) {
  chassis();
  const entering = transfer === "boarding";
  const walkTime = length / 1.87,
    climb = 1.58;
  seconds = Math.min(seconds + dt, walkTime + climb);
  const u = entering ? seconds : walkTime + climb - seconds;
  const f = Math.min(1, u / walkTime),
    k = Math.max(0, (u - walkTime) / climb);
  const sit = smooth(k, 0.37, 0.91),
    lift = Math.sin(Math.PI * smooth(k, 0, 0.77)),
    duck = Math.sin(Math.PI * smooth(k, 0.05, 1));
  const root = actor.root;
  if (k === 0) {
    start.copy(door).applyMatrix4(space);
    root.position.lerpVectors(curb, start, f);
    const yaw =
      Math.atan2(start.x - curb.x, start.z - curb.z) + (entering ? 0 : Math.PI);
    root.rotation.set(0, yaw, 0);
    actor.pose(
      (entering ? f : 1 - f) * length * 4.56,
      Math.min(1, (1 - f) * 8 + 0.06),
      0,
      0,
      0,
      0.045,
    );
    actor.head.rotation.y = 0.09 * Math.sin(u * 2.1);
  } else {
    const travel = smooth(k, 0.19, 0.98);
    relative.set(
      side * T.MathUtils.lerp(1.14, 0.293, travel),
      T.MathUtils.lerp(door.y, -0.552, travel) + 0.109 * lift - 0.12 * duck,
      0.31 + 0.207 * travel,
    );
    root.position.copy(relative).applyMatrix4(space);
    const yaw =
      Math.atan2(start.x - curb.x, start.z - curb.z) + (entering ? 0 : Math.PI);
    const first = rotation
      .clone()
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 1, 0),
          -side * Math.PI * 0.5,
        ),
      );
    const final = rotation
      .clone()
      .multiply(
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI),
      );
    root.quaternion
      .setFromAxisAngle(new T.Vector3(0, 1, 0), yaw)
      .slerp(first, smooth(k, 0, 0.23))
      .slerp(final, smooth(k, 0.24, 0.87));
    actor.pose(0, 0, sit, 0, lift, 0.78 * duck + 0.045);
    actor.head.rotation.y = side * 0.28 * duck;
  }
  foot.copy(root.position).setY(0);
  focus.copy(root.position);
  focus.y += 1.14;
  if (!k) {
    // Track the walk from a three-quarter angle, then move alongside the opening.
    cameraEye.set(side * 2.28, 1.15, 1.86).applyMatrix4(space);
    cameraEye.addScaledVector(curb.clone().sub(start), 0.76 * (1 - f));
    if (entering && length > 3) {
      const blend = 1 - smooth(f, 0.23, 0.84);
      relative.subVectors(start, curb).normalize();
      const eye = root.position.clone().addScaledVector(relative, 1.76);
      eye.x += relative.z * 0.68;
      eye.z -= relative.x * 0.68;
      eye.y = 1.54;
      cameraEye.lerp(eye, blend);
      focus.y += blend * 0.23;
    }
  } else
    cameraEye
      .set(
        side * (2.28 + 0.59 * smooth(k, 0, 0.8)),
        1.15 - 0.49 * k,
        1.86 - 2.32 * smooth(k, 0, 0.8),
      )
      .applyMatrix4(space);
  if (seconds < walkTime + climb) return false;
  if (entering) {
    auto.add(root);
    root.position.set(side * 0.293, -0.552, 0.517);
    root.rotation.set(0, Math.PI, 0);
    actor.pose(0, 0, 1, 0, 0, 0.045);
  }
  transfer = "";
  return true;
}
