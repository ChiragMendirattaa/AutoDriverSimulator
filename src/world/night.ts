import { trafficLights } from "./traffic";
import * as T from "three";
import { box, canvas, lit } from "../engine/assets";

export const markets = [
  [220, -330, 7],
  [440, -330, 7],
  [-440, -110, 11],
  [110, -330, 5.5],
  [330, -330, 5.5],
] as const;
const bulbs = lit("#ffd08a", 1),
  cool = lit("#a1efff", 1);
const shopLights = new Set<T.Vector3>();
const warm = new T.Color(0xffb45b),
  blue = new T.Color(0x88dfff);
export function lampColor(p: T.Vector3) {
  if (p.y < 2.5) return warm;
  return shopLights.has(p)
    ? p.z % 4 === 0
      ? blue
      : warm
    : Math.round(p.z) % 3 === 0
      ? newLED
      : sodium;
}
const newLED = new T.Color(0xffefdc),
  sodium = new T.Color(0xffc185);
let glow: T.InstancedMesh, spill: T.InstancedMesh;
export function nightScene(
  scene: T.Scene,
  town: T.Group,
  sources: T.Vector3[],
  stalls: { x: number; z: number; side: number }[],
) {
  for (const { x, z, side } of stalls) {
    const source = new T.Vector3(x - side * 0.85, 1.72, z);
    sources.push(source);
    shopLights.add(source);
  }
  const c = canvas(128, 128),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.14, 0.64],
    [0.44, 0.22],
    [0.75, 0.047],
    [1, 0],
  ])
    g.addColorStop(r, "rgba(255,255,255," + a + ")");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c.canvas);
  for (const [x, z, d] of markets) {
    for (let j = -4; j <= 4; j++) {
      if (!j && x > 0) continue;
      const v = z + j * 18;
      for (const s of [-1, 1]) {
        const p = new T.Vector3(x + s * (d + 3.3), 3.1, v);
        shopLights.add(p);
        sources.push(p);
        box(town, v % 4 === 0 ? cool : bulbs, p.x, 3.48, v, 0.14, 0.11, 5.8);
        // Canvas awning and striped valance above the sidewalk.
        for (let i = -5; i <= 5; i++) {
          const tint = i % 2 ? "#ead7af" : s < 0 ? "#a63722" : "#1a615e";
          box(
            town,
            tint,
            p.x + s * 1.22,
            3.99,
            v + i * 0.64,
            3.08,
            0.081,
            0.64,
          ).rotation.z = 0.21 * s;
          box(town, tint, p.x - s * 0.3, 3.56, v + i * 0.64, 0.056, 0.28, 0.64);
        }
      }
      // Sagging strings of bulbs above the shopping lanes.
      const span = d + 4.9;
      for (let k = -15; k < 15; k++) {
        const u = (k + 0.5) / 15;
        const y = 6.1 + 1.55 * u * u;
        box(
          town,
          "#2a2725",
          x + u * span,
          y,
          v,
          span / 14,
          0.027,
          0.027,
        ).rotation.z = Math.atan((3.1 * u) / span);
        box(town, bulbs, x + u * span, y - 0.092, v, 0.095, 0.144, 0.095);
      }
    }
  }
  const mat = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.24,
    fog: false,
  });
  const halo = mat.clone();
  halo.opacity = 0.56;
  glow = new T.InstancedMesh(new T.PlaneGeometry(), halo, 160);
  // Keep glows facing the camera even in the rear view and mirrored pavement pass.
  halo.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
 vec4 mvPosition=modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
 mvPosition.xy+=position.xy*length(instanceMatrix[0].xyz);
 gl_Position=projectionMatrix*mvPosition;`,
    );
  };
  spill = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI * 0.5),
    mat,
    360,
  );
  glow.frustumCulled = spill.frustumCulled = false;
  scene.add(glow, spill);
}
const matrix = new T.Matrix4(),
  beam = new T.Matrix4(),
  headlight = new T.Color(0xffefd1),
  brake = new T.Color(0xdd1e0c);
export function illumination(
  night: boolean,
  sources: T.Vector3[],
  pos: T.Vector3,
) {
  bulbs.emissiveIntensity = night ? 5.7 : 0.14;
  cool.emissiveIntensity = night ? 3.4 : 0.1;
  glow.visible = spill.visible = night;
  if (!night) return;
  let i = 0;
  for (const p of sources) {
    const distance = p.distanceTo(pos);
    if (distance > 104 || i >= 160) break;
    const shop = shopLights.has(p),
      r = p.y < 2.5 ? 1.15 : shop ? 2.4 : 4.7;
    const tint = lampColor(p)
      .clone()
      .multiplyScalar(1 - T.MathUtils.smoothstep(distance, 53, 104));
    glow.setMatrixAt(
      i,
      matrix
        .makeScale(r, r, r)
        .setPosition(p.x, p.y + (p.y < 2.5 ? 0.03 : shop ? 0.32 : 0.23), p.z),
    );
    glow.setColorAt(i, tint);
    spill.setMatrixAt(
      i,
      matrix
        .makeScale(
          p.y < 2.5 ? 5 : shop ? 13 : 24,
          1,
          p.y < 2.5 ? 5 : shop ? 14 : 29,
        )
        .setPosition(p.x, 0.038, p.z),
    );
    spill.setColorAt(i, tint.multiplyScalar(shop ? 0.59 : 0.32));
    i++;
  }
  glow.count = i;
  for (const { o, d } of trafficLights) {
    if (o.position.distanceToSquared(pos) > 72 * 72 || i > 357) continue;
    beam.makeScale(5.3, 1, 11).setPosition(0, 0.049, -d * 0.5 - 3.45);
    spill.setMatrixAt(i, matrix.multiplyMatrices(o.matrix, beam));
    spill.setColorAt(i++, headlight);
    beam.makeScale(3.5, 1, 3).setPosition(0, 0.049, d * 0.5 + 0.4);
    spill.setMatrixAt(i, matrix.multiplyMatrices(o.matrix, beam));
    spill.setColorAt(i++, brake);
  }
  spill.count = i;
  for (const m of [glow, spill]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}
