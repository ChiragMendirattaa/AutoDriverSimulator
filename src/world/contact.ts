import * as T from "three";
import { canvas } from "../engine/assets";
import { sun, wet } from "../shaders/effects";
const c = canvas(128, 128);
const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, "#000d");
gradient.addColorStop(0.48, "#0009");
gradient.addColorStop(1, "#0000");
c.fillStyle = gradient;
c.fillRect(0, 0, 128, 128);
const shade = new T.InstancedMesh(
  new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c.canvas),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  }),
  720,
);
shade.frustumCulled = false;
shade.count = 0;
const m = new T.Matrix4(),
  local = new T.Object3D();
export function contacts(scene: T.Scene) {
  scene.add(shade);
}
export function beginContact() {
  shade.count = 0;
}
export function ground(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  angle: number,
) {
  if (shade.count >= 720) return;
  local.position.set(x, y, z);
  local.scale.set(w, 1, d);
  local.rotation.y = angle;
  local.updateMatrix();
  shade.setMatrixAt(shade.count++, m.copy(local.matrix));
  shade.instanceMatrix.needsUpdate = true;
}
export function pedestrianShadow(
  x: number,
  z: number,
  player: T.Vector3,
  forward: T.Vector3,
) {
  const y = z > 450 ? 0.159 : 0.048;
  ground(x, y, z, 0.83, 0.69, 0);
  const dx = x - player.x,
    dz = z - player.z,
    r = Math.hypot(dx, dz);
  const day = sun.value.y > 0.035;
  const lamp = !day && r < 16 && forward.x * dx + forward.z * dz > 0.888 * r;
  if (!day && !lamp) return;
  const extent = lamp
    ? 1.65
    : Math.min(1.7, 0.56 / Math.max(0.2, sun.value.y)) * (1 - 0.73 * wet.value);
  const angle = lamp
    ? Math.atan2(dx, dz)
    : Math.atan2(-sun.value.x, -sun.value.z);
  ground(
    x + Math.sin(angle) * extent * 0.45,
    y,
    z + Math.cos(angle) * extent * 0.45,
    0.534,
    extent * 1.38,
    angle,
  );
}
