import * as T from "three";
import type { Body, ContactEquation } from "cannon-es";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
export type Impact = {
  x: number;
  y: number;
  z: number;
  side: boolean;
  loss: number;
};
export const wear = { pull: 0, power: 1, lights: 1 };
const panels: { mesh: T.Mesh; base: T.BufferGeometry }[] = [];
let glass: T.Mesh;
export function initDamage(auto: T.Group) {
  for (const mesh of auto.children) {
    if (
      !(mesh instanceof T.Mesh) ||
      mesh.position.y > 0.46 ||
      mesh.position.y < -0.26 ||
      Math.abs(mesh.position.z) < 0.63
    )
      continue;
    panels.push({ mesh, base: mesh.geometry });
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  function branch(x: number, y: number, angle: number, n: number) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      angle += Math.random() * 0.52 - 0.26;
      x += Math.cos(angle) * 9;
      y += Math.sin(angle) * 9;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(237,249,255,.83)";
    ctx.lineWidth = n > 10 ? 1.9 : 1;
    ctx.stroke();
    if (n > 5) {
      branch(x, y, angle + 0.51, n >> 1);
      branch(x, y, angle - 0.48, n >> 1);
    }
  }
  for (let i = 0; i < 17; i++)
    branch(512, 246, i * 2.4, 4 + Math.floor(Math.random() * 18));
  glass = new T.Mesh(
    new T.PlaneGeometry(1.32, 0.656),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  glass.rotation.x = 0.23;
  glass.renderOrder = 10;
  auto.add(glass);
}
export function impact(
  body: Body,
  c: ContactEquation,
  velocity: number,
): Impact {
  const inv = body.quaternion.conjugate(),
    p = inv.vmult(c.bi === body ? c.ri : c.rj),
    normal = inv.vmult(c.ni);
  const side = Math.abs(normal.x) > Math.abs(normal.z);
  return {
    x: side ? Math.sign(p.x) * 0.72 : T.MathUtils.clamp(p.x, -0.62, 0.62),
    y: T.MathUtils.clamp(p.y, -0.08, 0.32),
    z: side ? T.MathUtils.clamp(p.z, -1, 1) : Math.sign(p.z) * 1.3,
    side,
    loss: Math.min(80, Math.ceil(0.24 * velocity ** 2)),
  };
}
// Rebuild from pristine geometry only after a collision, reload or repair.
export function rebuild(hits: Impact[], health: number) {
  wear.power = 0.52 + 0.0048 * health;
  wear.pull = 0;
  wear.lights = 1;
  glass.visible = false;
  for (const h of hits) {
    if (h.side || h.z < 0)
      wear.pull = T.MathUtils.clamp(
        wear.pull + h.x * h.loss * 0.001,
        -0.055,
        0.055,
      );
    if (!h.side && h.z < 0 && h.loss >= 12) {
      glass.position.set(h.x * 0.39, 0.87, -1.109);
      glass.visible = true;
      wear.lights = Math.min(wear.lights,h.loss >= 36 ? 0.18 : 0.56);
    }
  }
  const v = new T.Vector3();
  for (const { mesh, base } of panels) {
    if (mesh.geometry !== base) mesh.geometry.dispose();
    mesh.geometry = base;
    if (!hits.length) continue;
    mesh.updateMatrix();
    const inverse = mesh.matrix.clone().invert();
    const geo =
      base.attributes.position.count > 200
        ? new TessellateModifier(0.098, 8).modify(base)
        : base.clone();
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrix);
      for (const h of hits) {
        const dist = Math.hypot(v.x - h.x, (v.y - h.y) * 1.25, v.z - h.z);
        const w = Math.max(
          0,
          1 - dist / (0.42 + Math.min(1, h.loss / 45) * 0.54),
        );
        if (!w) continue;
        const fold = Math.sin(v.y * 57 + v.x * 15 + v.z * 13);
        const depth =
          w * w * Math.min(0.31, 0.038 + h.loss * 0.008) * (0.88 + 0.19 * fold);
        if (h.side) v.x -= Math.sign(h.x) * depth;
        else v.z -= Math.sign(h.z) * depth;
        v.y += depth * 0.23 * fold;
      }
      v.applyMatrix4(inverse);
      a.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    mesh.geometry = geo;
  }
}
