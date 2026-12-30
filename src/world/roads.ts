import { V } from "../engine/assets";
export type Point = InstanceType<typeof V>;
export const P = (x: number, z: number) => new V(x, 0, z);
export const streets = [-440, -220, 0, 220, 440];
export const circles = [P(0, 0), P(-220, -220)];
export const stops = [
  ["India Gate", -11.4, 66],
  ["Connaught Place", -227, -162],
  ["Chandni Chowk", 210, -378],
  ["Red Fort", 430, -274],
  ["Karol Bagh", -430, -52],
  ["Rajiv Chowk Metro", -166, -227],
  ["Ring Road", 230, 306],
  ["Khan Market", 10, 382],
  ["Paharganj", -210, -383],
  ["Mandi House", 210, -55],
  ["Marine Drive", 135, 451],
] as const;
export const pumps = [P(-208, 76), P(206, -145), P(12, 274)];
export const nodes: Point[] = [],
  edges: number[][] = [];
function node(p: Point) {
  nodes.push(p);
  edges.push([]);
  return nodes.length - 1;
}
function join(i: number, j: number) {
  edges[i].push(j);
  edges[j].push(i);
}
export const intersections: Point[] = [];
for (const x of streets)
  for (const z of streets) {
    const p = P(x, z);
    if (circles.some((c) => c.equals(p))) {
      const start = nodes.length;
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        node(P(x + 32 * Math.cos(a), z + 32 * Math.sin(a)));
        if (i) join(start + i, start + i - 1);
      }

      join(start, start + 23);
    } else {
      node(p);
      intersections.push(p);
    }
  }
for (let i = 0; i < nodes.length; i++)
  for (let j = 0; j < i; j++) {
    const a = nodes[i],
      b = nodes[j],
      d = a.distanceTo(b);
    if (
      (Math.abs(a.x - b.x) < 0.01 || Math.abs(a.z - b.z) < 0.01) &&
      (Math.abs(d - 220) < 0.01 || Math.abs(d - 188) < 0.01)
    )
      join(i, j);
  }
export function nearestRoad(p: Point) {
  let best = Infinity,
    u = 0,
    v = 0,
    q = P(0, 0);
  nodes.forEach((x, i) =>
    edges[i].forEach((j) => {
      if (j <= i) return;
      const l = nodes[j].clone().sub(x),
        r = x
          .clone()
          .addScaledVector(
            l,
            Math.max(0, Math.min(1, p.clone().sub(x).dot(l) / l.lengthSq())),
          );
      if (r.distanceTo(p) < best) {
        best = r.distanceTo(p);
        u = i;
        v = j;
        q = r;
      }
    }),
  );
  return { q, u, v };
}
export const greenFor = (seconds: number, northSouth: boolean) =>
  seconds % 22 < 11 === northSouth;
export function route(a: Point, b: Point) {
  const pts = [...nodes, a, b],
    adj = edges.map((e) => [...e]);
  adj.push([], []);
  const n = nodes.length;
  function attach(p: Point, k: number) {
    const { q, u, v } = nearestRoad(p);
    pts[k] = q;
    for (const i of [u, v]) {
      adj[k].push(i);
      adj[i].push(k);
    }
    return [u, v].sort().join();
  }
  const first = attach(a, n),
    last = attach(b, n + 1);
  if (first === last) adj[n].push(n + 1);
  const dist = pts.map(() => Infinity),
    prev: number[] = [],
    open = new Set(pts.map((_, i) => i));
  dist[n] = 0;
  while (open.size) {
    let i = -1;
    open.forEach((j) => {
      if (i < 0 || dist[j] < dist[i]) i = j;
    });
    open.delete(i);
    for (const j of adj[i]) {
      const d = dist[i] + pts[i].distanceTo(pts[j]);
      if (d < dist[j]) {
        dist[j] = d;
        prev[j] = i;
      }
    }
  }
  const path = [b];
  for (let i = n + 1; i !== undefined; i = prev[i]) path.unshift(pts[i]);
  path.unshift(a);
  return path;
}
export function length(path: Point[]) {
  return path.slice(1).reduce((s, p, i) => s + p.distanceTo(path[i]), 0);
}
