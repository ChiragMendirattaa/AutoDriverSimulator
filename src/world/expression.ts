import { mouth } from "../gameplay/visemes";
import * as T from "three";
const actors: { face: T.Mesh; offset: number }[] = [];
const shapes = new Map<T.BufferGeometry, T.BufferGeometry>();
// Only close characters carry blend shapes. The instanced crowd keeps a static mesh.
export function expressive(
  base: T.BufferGeometry,
  material: T.Material,
  id: number,
) {
  let geo = shapes.get(base);
  if (!geo) {
    geo = base.clone();
    const p = geo.attributes.position;
    const blink = new Float32Array(p.count * 3),
      smile = blink.slice(),
      jaw = blink.slice(),
      look = blink.slice(),
      round = blink.slice(),
      wide = blink.slice();
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)),
        y = p.getY(i),
        z = p.getZ(i),
        k = 3 * i;
      if (z < 0.068) continue;
      if (x > 0.013 && x < 0.053 && y > 0.002 && y < 0.019 && z > 0.076) {
        blink[k + 1] = (0.0085 - y) * 0.94;
        blink[k + 2] = -0.003;
        if (z > 0.087 && x > 0.024 && x < 0.04) look[k] = 0.0026;
      }
      if (x < 0.063 && y > 0.024 && y < 0.041) smile[k + 1] = 0.002;
      const lip = Math.exp(-(((y + 0.062) / 0.016) ** 2 + (x / 0.028) ** 4));
      smile[k + 1] += lip * x * 0.39;
      smile[k] = Math.sign(p.getX(i)) * lip * x * 0.22;
      const lower = T.MathUtils.smoothstep(-y, 0.06, 0.065);
      jaw[k + 1] =
        -0.012 * lip * lower - 0.004 * T.MathUtils.smoothstep(-y, 0.074, 0.11);
      if (z > 0.1024 && Math.abs(y + 0.062) < 0.0011 && x < 0.02)
        jaw[k + 1] = -0.012 * T.MathUtils.smoothstep(-y, 0.061, 0.063);
      round[k] = -p.getX(i) * lip * 0.48;
      round[k + 2] = 0.006 * lip;
      wide[k] = p.getX(i) * lip * 0.37;
      wide[k + 1] = 0.002 * lip;
    }
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [blink, smile, jaw, look, round, wide].map(
      (a) => new T.BufferAttribute(a, 3),
    );
    shapes.set(base, geo);
  }
  const face = new T.Mesh(geo, material);
  actors.push({ face, offset: id * 1.293 });
  return face;
}
export function animateFaces(t: number, talking?: T.Object3D) {
  const lips = mouth();
  for (const { face, offset } of actors) {
    const f = face.morphTargetInfluences!,
      u = t + offset,
      phase = u % (3.61 + 0.39 * Math.sin(offset));
    f[0] = 1 - T.MathUtils.smoothstep(Math.abs(phase - 0.98), 0.027, 0.118);
    f[1] = 0.51 + 0.43 * Math.sin(u * 1.82);
    const sound = face === talking ? lips : undefined;
    f[2] = sound?.open ?? 0;
    f[4] = sound?.round ?? 0;
    f[5] = sound?.wide ?? 0;
    f[3] = Math.tanh(4 * Math.sin(u * 1.8)) * 0.79 * (1 - f[0]);
  }
}
