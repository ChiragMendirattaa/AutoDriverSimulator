import { pores } from "../engine/textiles";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, cyl, oval, chrome, black, mat, pbr, G } from "../engine/assets";
import { speed, steer } from "./physics";
import { time } from "../shaders/effects";

// Rings along an anatomical centerline, using a transported local frame.
type Ring = [number, number, number, number, number?];
function skinMesh(rings: Ring[], n = 14) {
  const path = new T.CatmullRomCurve3(
    rings.map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  const positions: number[] = [],
    index: number[] = [],
    uv: number[] = [];
  const N = (rings.length - 1) * 3;
  let across = new T.Vector3(1, 0, 0);
  for (let i = 0; i <= N; i++) {
    const f = i / N,
      p = path.getPoint(f),
      t = path.getTangent(f);
    const up = new T.Vector3().crossVectors(t, across).normalize();
    across = new T.Vector3().crossVectors(up, t).normalize();
    const k = Math.min(rings.length - 2, Math.floor(i / 3)),
      a = rings[k],
      b = rings[k + 1];
    const rx = T.MathUtils.lerp(a[3], b[3], i / 3 - k),
      ry = T.MathUtils.lerp(a[4] ?? a[3], b[4] ?? b[3], i / 3 - k);
    for (let j = 0; j <= n; j++) {
      const angle = (j / n) * 2 * Math.PI;
      const v = p
        .clone()
        .addScaledVector(across, Math.cos(angle) * rx)
        .addScaledVector(up, Math.sin(angle) * ry);
      positions.push(v.x, v.y, v.z);
      uv.push(j / n, f);
      const l = i * (n + 1) + j;
      if (i < N && j < n)
        index.push(l, l + 1, l + n + 1, l + 1, l + n + 2, l + n + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
const skin = new T.MeshStandardMaterial({
  color: 0xa85d3b,
  ...pores,
  emissive: 0x290e06,
  emissiveIntensity: 0.26,
});
const cloth = pbr("#526572", "cloth", 3);
const arms: { s: number; hand: T.Group; arm: T.Group }[] = [];
const local = new T.Vector3(),
  end = new T.Vector3(),
  axis = new T.Vector3(0, 0, 1);
export function driver(auto: T.Group, bars: T.Group) {
  for (const s of [-1, 1]) {
    const hand = new G(),
      arm = new G();
    bars.add(hand);
    auto.add(arm);
    hand.position.x = 0.404 * s;
    const parts = [
      skinMesh([
        [0, 0.002, 0.148, 0.032, 0.027],
        [0, 0.01, 0.102, 0.04, 0.03],
        [0, 0.03, 0.063, 0.047, 0.033],
        [0, 0.051, 0.022, 0.053, 0.026],
        [0, 0.054, -0.007, 0.05, 0.023],
        [0, 0.055, -0.018, 0.031, 0.012],
      ]),
    ];
    for (let j = 0; j < 4; j++) {
      const x = s * (j - 1.5) * 0.024,
        short = j === 3 ? 0.012 : 0,
        w = j === 3 ? 0.0105 : 0.013;
      parts.push(
        skinMesh(
          [
            [x, 0.057, 0.017, w, 0.016],
            [x, 0.058, -0.009, w * 1.03, 0.017],
            [x, 0.046, -0.035 + short, w],
            [x, 0.026, -0.048 + short, w * 0.99],
            [x, 0.001, -0.052 + short, w * 0.9],
            [x, -0.021, -0.043 + short, w * 0.84],
            [x, -0.036, -0.024 + short, w * 0.73],
            [x, -0.038, -0.019 + short, 0.002],
          ],
          10,
        ),
      );
    }
    parts.push(
      skinMesh(
        [
          [-s * 0.018, 0.02, 0.084, 0.021],
          [-s * 0.037, 0.014, 0.058, 0.024],
          [-s * 0.052, -0.002, 0.038, 0.019],
          [-s * 0.057, -0.023, 0.027, 0.016],
          [-s * 0.055, -0.04, 0.006, 0.014],
          [-s * 0.054, -0.041, -0.008, 0.005],
        ],
        12,
      ),
    );
    const palm = new T.Mesh(mergeGeometries(parts), skin);
    palm.castShadow = palm.receiveShadow = true;
    hand.add(palm);
    for (const part of parts) part.dispose();
    const forearm = new T.Mesh(
      skinMesh([
        [0, 0, 0, 0.034, 0.027],
        [0, 0, 0.13, 0.038, 0.031],
        [0, 0, 0.33, 0.047, 0.041],
        [0, 0, 0.76, 0.057, 0.053],
        [0, 0, 1, 0.052, 0.05],
      ]),
      skin,
    );
    const sleeve = new T.Mesh(
      skinMesh([
        [0, 0, 0.49, 0.055, 0.049],
        [0, 0, 0.51, 0.063, 0.056],
        [0, 0, 0.57, 0.062, 0.055],
        [0, 0, 0.59, 0.057, 0.052],
        [0, 0, 0.66, 0.065, 0.059],
        [0, 0, 0.72, 0.059, 0.056],
        [0, 0, 0.96, 0.072, 0.067],
        [0, 0, 1.16, 0.067, 0.066],
      ]),
      cloth,
    );
    arm.add(forearm, sleeve);
    if (s < 0) {
      hand.add(new T.Mesh(new T.TorusGeometry(0.037, 0.009, 8, 28), black));
      hand.children[1].position.set(0, 0.006, 0.125);
      box(hand, black, 0, 0.036, 0.125, 0.044, 0.017, 0.052, 0.006);
      cyl(hand, chrome, 0, 0.046, 0.125, 0.049, 0.007);
      cyl(hand, "#112230", 0, 0.05, 0.125, 0.044, 0.003);
      box(hand, "#f7dcae", 0, 0.052, 0.119, 0.002, 0.001, 0.015);
      box(
        hand,
        "#f7dcae",
        0.006,
        0.052,
        0.127,
        0.012,
        0.001,
        0.002,
      ).rotation.y = -0.42;
    } else
      for (let i = 0; i < 3; i++) {
        const thread = new T.Mesh(
          new T.TorusGeometry(0.036, 0.0025, 6, 30),
          mat(i === 1 ? "#ecaa24" : "#b81c0e"),
        );
        thread.position.set(0, 0.005, 0.115 + 0.005 * i);
        thread.scale.y = 0.84;
        hand.add(thread);
      }
    arms.push({ s, arm, hand });
  }
}
export function moveHands(bars: T.Group) {
  bars.updateMatrix();
  for (const { arm, hand, s } of arms) {
    hand.rotation.x = s === 1 ? -0.085 * Math.min(1, Math.abs(speed) / 12) : 0;
    local
      .set(0, 0.005, 0.116)
      .applyQuaternion(hand.quaternion)
      .add(hand.position)
      .applyMatrix4(bars.matrix);
    arm.position.copy(local);
    end
      .set(
        s * 0.308,
        0.26 + 0.006 * Math.sin(time.value * 5) + steer * s * 0.05,
        -0.115,
      )
      .sub(local);
    arm.scale.z = end.length();
    arm.quaternion.setFromUnitVectors(axis, end.normalize());
  }
}
