import { materialMaps } from "./noise";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export const V = T.Vector3,
  G = T.Group;
let seed = 908;
export function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
export function texture(c: CanvasRenderingContext2D) {
  const t = new T.CanvasTexture(c.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function label(s: string, bg: string, fg = "white", size = 74) {
  const c = canvas(512, 128);
  c.fillStyle = bg;
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = fg;
  c.textAlign = "center";
  c.font = "900 " + size + "px Arial";
  c.fillText(s, 256, 64 + size * 0.33, 478);
  const map = texture(c);
  return new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.32,
  });
}
const neutral = new T.MeshStandardMaterial();
const cache = new Map<string, T.MeshStandardMaterial>();
export function mat(color: string) {
  if (!cache.has(color))
    cache.set(color, new T.MeshStandardMaterial({ color }));
  return cache.get(color)!;
}
export function lit(color: string, power = 2) {
  return new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: power,
  });
}
export function pbr(
  color: string,
  kind = "stone",
  repeat = 1,
  metal = 0,
  rough = 0.8,
) {
  const n = 256,
    maps = materialMaps(n, Float32Array.from({ length: n * n }, rnd), kind);
  const [map, normalMap, aoMap, roughnessMap, metalnessMap] = maps.map(
    (data) => {
      const t = new T.DataTexture(data, n, n);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.setScalar(repeat);
      t.generateMipmaps = true;
      t.minFilter = T.LinearMipMapLinearFilter;
      t.magFilter = T.LinearFilter;
      t.needsUpdate = true;
      return t;
    },
  );
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshPhysicalMaterial({
    color,
    map,
    normalMap,
    aoMap,
    roughnessMap,
    metalnessMap,
    roughness: rough,
    metalness: metal,
  });
}
export const chrome = pbr("#dadede", "metal", 1, 0.92, 0.22),
  black = mat("#161c21"),
  glass = new T.MeshPhysicalMaterial({
    color: 0x93c7d4,
    transparent: true,
    opacity: 0.13,
    transmission: 0, // Refract the existing HDR buffer in the cockpit shader.
    thickness: 0.014,
    depthWrite: false,
    roughness: 0.09,
    ior: 1.5,
    envMapIntensity: 1.8,
    side: T.FrontSide,
  });
export function paint(color: string) {
  return new T.MeshPhysicalMaterial({
    color,
    metalness: 0.32,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.14,
  });
}
const cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  ball = new T.SphereGeometry(0.5, 12, 8);
export function box(
  parent: T.Object3D,
  m: string | T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  geo: T.BufferGeometry | number = cube,
) {
  const round = typeof geo === "number";
  const mesh = new T.Mesh(
    round ? new RoundedBoxGeometry(w, h, d, 3, geo) : geo,
    typeof m === "string" ? mat(m) : m,
  );
  if (!round) mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function cyl(
  p: T.Object3D,
  m: string | T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d = w,
) {
  return box(p, m, x, y, z, w, h, d, cylinder);
}
export function oval(
  p: T.Object3D,
  m: string | T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return box(p, m, x, y, z, w, h, d, ball);
}
export function batch(source: T.Object3D, target: T.Object3D, cell = 120) {
  const solid = new Set([...cache.values()].filter((m) => !m.map && !m.name));
  const groups = new Map<string, T.Mesh[]>();
  source.updateMatrixWorld();
  source.traverse((o) => {
    if (o instanceof T.Mesh) {
      const e = o.matrixWorld.elements,
        k = [
          solid.has(o.material) ? "solid" : o.material.uuid,
          o.geometry.uuid,
          Math.floor(e[12] / cell),
          Math.floor(e[14] / cell),
        ].join();
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(o);
    }
  });
  groups.forEach((list) => {
    const a = list[0],
      tint = solid.has(a.material as T.MeshStandardMaterial),
      b = new T.InstancedMesh(
        a.geometry,
        tint ? neutral : a.material,
        list.length,
      );
    list.forEach((o, i) => {
      b.setMatrixAt(i, o.matrixWorld);
      if (tint) b.setColorAt(i, (o.material as T.MeshStandardMaterial).color);
    });
    b.receiveShadow = true;
    b.castShadow = a.castShadow;
    b.computeBoundingSphere();
    target.add(b);
  });
}
export function shadow(p: T.Object3D, w: number, d: number) {
  const c = canvas(64, 64),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#000c");
  g.addColorStop(0.66, "#0007");
  g.addColorStop(1, "#0000");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const o = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map: texture(c),
      transparent: true,
      depthWrite: false,
    }),
  );
  o.rotation.x = -Math.PI / 2;
  p.add(o);
  return o;
}
