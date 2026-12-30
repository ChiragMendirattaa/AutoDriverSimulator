import { pedestrianShadow } from "./contact";
import { forward } from "../vehicle/physics";
import * as T from "three";
import { passenger } from "./humans";
import { box, cyl, oval, label, shadow, black, lit } from "../engine/assets";
import { stalls } from "./details";
import { crossings, states } from "./crossings";
import { tell } from "../gameplay/game";

const patrols = [...crossings, { x: 0, z: 54, width: 10 }];
function worker(id: number, officer: boolean) {
  const actor = passenger(id, true);
  const { root, shirt, pants, head, spine, limbs } = actor;
  shadow(root, 1.24, 0.74).position.y = 0.028;
  if (officer) {
    shirt.color.set("#fffdf8");
    pants.color.set("#18253a");
    cyl(head, "#fafafa", 0, 0.133, 0, 0.224, 0.067);
    cyl(head, black, 0, 0.105, 0, 0.217, 0.035);
    oval(head, black, 0, 0.085, 0.103, 0.17, 0.017, 0.124);
    oval(head, "#dda937", 0, 0.121, 0.11, 0.035, 0.042, 0.008);
    box(spine, black, 0, 0.078, 0, 0.389, 0.061, 0.269, 0.014);
    box(spine, "#c08a34", 0, 0.078, 0.143, 0.064, 0.043, 0.012);
    box(spine, "#1a2530", 0.093, 0.387, 0.147, 0.081, 0.026, 0.011);
    for (const s of [-1, 1]) {
      box(spine, "#1c2a40", s * 0.151, 0.54, 0, 0.104, 0.025, 0.095);
      box(
        spine,
        "#db5930",
        s * 0.144,
        0.312,
        0.105,
        0.068,
        0.4,
        0.025,
      ).rotation.z = s * 0.123;
      box(
        spine,
        "#f6ffbe",
        s * 0.144,
        0.312,
        0.12,
        0.031,
        0.4,
        0.015,
      ).rotation.z = s * 0.123;
    }
    for (const s of [-1, 1]) {
      box(spine, "#ddddcc", s * 0.069, 0.343, 0.139, 0.109, 0.097, 0.013);
      box(spine, "#cfd2c7", s * 0.069, 0.382, 0.15, 0.12, 0.022, 0.014);
      oval(spine, "#cea949", s * 0.069, 0.378, 0.159, 0.012, 0.012, 0.009);
    }
    const hand = limbs[1].fore;
    cyl(hand, black, 0, -0.366, 0, 0.036, 0.207);
    cyl(hand, lit("#ff4218", 1.55), 0, -0.6, 0, 0.047, 0.31);
  } else {
    box(
      spine,
      id === 1 ? "#314745" : "#623b2f",
      0,
      0.232,
      0.126,
      0.32,
      0.49,
      0.047,
      0.022,
    );
    for (const s of [-1, 1])
      box(
        spine,
        "#ddc49b",
        s * 0.112,
        0.486,
        0.104,
        0.039,
        0.155,
        0.017,
      ).rotation.z = s * 0.25;
    box(spine, "#b6a185", 0, 0.207, 0.152, 0.207, 0.009, 0.006);
    cyl(head, id === 1 ? "#884223" : "#26514c", 0, 0.118, -0.01, 0.214, 0.07);
    const hand = limbs[1].fore;
    if (id === 1) {
      cyl(hand, "#bd7844", 0, -0.296, 0.052, 0.092, 0.107).rotation.x = 1.4;
    } else oval(hand, "#e84f19", 0, -0.288, 0.05, 0.118, 0.119, 0.115);
  }
  return actor;
}
export function staff(scene: T.Scene) {
  const steamGeo = new T.BufferGeometry();
  const coords = new T.BufferAttribute(new Float32Array(144), 3);
  steamGeo.setAttribute("position", coords);
  const steam = new T.Points(
    steamGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying float a;void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p;
 float rising=position.y-1.52;
 a=.142*(1.-smoothstep(.06,.55,rising));
 gl_PointSize=clamp((49.+rising*336.)/-p.z,2.,68.);
 }`,
      fragmentShader: `varying float a;void main(){
 float v=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));
 gl_FragColor=vec4(.94,.94,.9,v*v*a);}`,
    }),
  );
  steam.frustumCulled = false;
  scene.add(steam);
  const police = worker(3, true),
    vendors = [worker(1, false), worker(3, false)];
  const board = new T.Group();
  const stop = label("STOP", "#c12319"),
    go = label("GO", "#125f41"),
    slow = label("SLOW", "#93521c");
  const panel = box(board, stop, 0, 0.777, 0, 0.87, 0.235, 0.046);
  for (const s of [-1, 1]) {
    box(board, "#efb316", s * 0.41, 0.41, 0, 0.045, 0.83, 0.07);
    box(board, "#efb316", s * 0.41, 0.047, 0, 0.076, 0.07, 0.46);
  }
  box(
    board,
    label("DELHI POLICE", "#152554", "#ffffff", 56),
    0,
    0.489,
    0,
    0.826,
    0.195,
    0.043,
  );
  scene.add(board, police.root, ...vendors.map((v) => v.root));
  const cameraSpot = new T.Vector3(),
    look = new T.Vector3();
  let last = Infinity;
  return (
    pos: T.Vector3,
    t: number,
    inspect: number,
    camera: T.PerspectiveCamera,
  ) => {
    let closest = -1,
      dist = 68;
    patrols.forEach(({ x, z, width }, i) => {
      const d = Math.hypot(pos.x - x + width, pos.z - z);
      if (d < dist) {
        closest = i;
        dist = d;
      }
    });
    const officer = patrols[closest];
    board.visible = police.root.visible = !!officer;
    if (officer) {
      const { x, z, width } = officer,
        red = states[closest];
      const side = pos.z >= z ? 1 : -1;
      const r = police.root;
      r.position.set(x - width + 0.31, 0.035, z + 3.1);
      r.rotation.y = side > 0 ? 0.32 : Math.PI - 0.32;
      board.position.copy(r.position);
      board.position.x -= 0.84;
      board.rotation.y = side > 0 ? 0.2 : Math.PI - 0.2;
      panel.material = red === undefined ? slow : red ? stop : go;
      police.pose(t, 0, 0, 0, 0, 0.017);
      police.head.rotation.y = 0.21 * Math.sin(t * 1.4);
      const { arm, fore } = police.limbs[1];
      arm.rotation.z = red ? 1.25 : 1.04 + 0.47 * Math.sin(t * 3);
      fore.rotation.z = red ? 1.71 : 1.25 + 0.44 * Math.cos(t * 3);
      fore.rotation.x = -0.12;
      police.limbs[0].arm.rotation.x = -0.38;
      police.limbs[0].fore.rotation.x = -1.13;
      const ahead = Math.abs(pos.z - z);
      if (red && Math.abs(x - pos.x) < width && ahead < 21 && last >= 21)
        tell("Traffic police  •  Stop for pedestrians", 3);
      last = ahead;
    } else last = Infinity;
    steam.visible = false;
    let best = Infinity,
      subject: T.Object3D | undefined;
    for (let kind = 0; kind < 2; kind++) {
      const v = vendors[kind];
      let range = 59,
        nearest: (typeof stalls)[number] | undefined;
      for (const s of stalls)
        if (s.kind === kind) {
          const d = Math.hypot(s.x - pos.x, s.z - pos.z);
          if (d < range) {
            range = d;
            nearest = s;
          }
        }
      v.root.visible = !!nearest;
      if (!nearest) continue;
      const { x, side, z } = nearest;
      if (kind === 0 && range < 30) {
        steam.visible = true;
        steam.position.set(x, 0, z);
        for (let j = 0; j < 48; j++) {
          const a = (t * 0.58 + j * 0.319) % 1;
          coords.setXYZ(
            j,
            a * 0.077 + Math.sin(t * 3 + j) * 0.042,
            1.52 + a * 0.54,
            (j % 2 ? 0.79 : -0.79) +
              Math.cos(a * 6 + t * 2 + j * 0.24) * (0.037 + a * 0.052),
          );
        }
        coords.needsUpdate = true;
      }
      v.root.position.set(x + side * 0.83, 0.037, z);
      v.root.rotation.y = -side * Math.PI * 0.5;
      const cycle = t * 2.4 + kind;
      v.pose(cycle, 0, 0, 0, 0, 0.14 + 0.1 * Math.cos(cycle));
      v.head.rotation.x = 0.17 + 0.14 * Math.cos(cycle);
      v.head.rotation.y = 0.22 * Math.sin(cycle * 0.5);
      for (const { arm, fore, s } of v.limbs) {
        arm.rotation.x = -0.38 - 0.32 * Math.sin(cycle + s);
        fore.rotation.x = -1.12 - 0.39 * Math.cos(cycle + s);
        fore.rotation.z = -0.29 * s;
      }
      if (range < best) {
        best = range;
        subject = v.root;
      }
    }
    for (const a of [police, ...vendors])
      if (a.root.visible)
        pedestrianShadow(a.root.position.x, a.root.position.z, pos, forward);
    const focus = inspect === 2 ? officer && police.root : subject;
    if (inspect && focus) {
      cameraSpot
        .set(
          inspect === 2 ? 1.28 : -1.34,
          inspect === 2 ? 1.42 : 1.64,
          inspect === 2 ? 3.35 : 4.1,
        )
        .applyQuaternion(focus.quaternion)
        .add(focus.position);
      look.copy(focus.position);
      look.y += 1.12;
      camera.position.copy(cameraSpot);
      camera.lookAt(look);
      camera.fov = 43;
      return true;
    }
    return false;
  };
}
