import * as T from "three";
import { box, cyl, label, lit, black, mat, oval, pbr } from "../engine/assets";
import { obstacle } from "../vehicle/physics";
import { sun, time, wet } from "../shaders/effects";
import { noiseGLSL } from "../shaders/noise";

const ivory = mat("#e9d6ba"),
  gold = lit("#ffc46a"),
  neon = lit("#49eaff"),
  windows = lit("#ffd8a3");
const sea = new T.ShaderMaterial({
  uniforms: {
    solar: sun,
    clockT: time,
    rain: wet,
    horizon: { value: new T.Color() },
  },
  vertexShader: `varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
  fragmentShader:
    noiseGLSL +
    `
 varying vec3 world;
 uniform float clockT,rain;
 uniform vec3 solar,horizon;
 void main(){
 vec2 p=world.xz;
 float t=clockT;
 vec3 v=normalize(cameraPosition-world);
 float d=length(cameraPosition-world);
 float n=noise2(p*vec2(.82,2.1)+vec2(t*.3,t*.57));
 float wave=sin(p.x*.67+p.y*1.38+t*1.18+3.*n);
 vec3 normal=normalize(vec3((n-.5)*.38,1.,wave*.105+(noise2(p*.31-t*.13)-.5)*.16));
 vec3 r=reflect(-v,normal);
 float fres=pow(1.-max(dot(v,normal),.0),4.);
 float day=smoothstep(-.2,.15,solar.y);
 float dusk=1.-smoothstep(.02,.32,abs(solar.y));
 vec3 blue=mix(vec3(.002,.019,.043),vec3(.009,.23,.29),day);
 vec3 sky=mix(vec3(.025,.043,.1),vec3(.23,.5,.75),day);
 sky=mix(sky,vec3(1.15,.42,.14),dusk*pow(max(dot(r,solar),0.),3.));
 vec3 color=mix(blue,sky,.16+.57*fres);
 float glint=pow(max(dot(r,solar),0.),290.);
 color+=vec3(3.4,1.72,.57)*glint*day*(1.-rain);
 color+=vec3(.34,.67,.78)*smoothstep(.87,1.,n)*(.025+.7*day);
 float strand=sin(p.x*.36+1.8*wave+p.y*.1);
 color+=vec3(.9,.48,.17)*smoothstep(.53,1.,strand)*pow(n,3.)*(1.-day)*.86;
 float foam=1.-smoothstep(.0,2.3,world.z-458.+wave*.45);
 color+=vec3(.38,.53,.57)*foam*(.24+n)*day;
 color=mix(color,horizon,smoothstep(95.,350.,d)*.74);
 gl_FragColor=vec4(color,1.);
 }`,
});
let seed = 13;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const leaf = new T.BufferGeometry();
const points: number[] = [];
for (let i = 0; i < 22; i++) {
  const a = i / 22,
    b = (i + 1) / 22;
  const xyz = (f: number, w: number) => [
    f * 4.1,
    Math.sin(f * Math.PI) * 1.14 - f * f * 0.69,
    w * Math.sin(f * Math.PI) * 0.54,
  ];
  for (const s of [-1, 1])
    points.push(
      ...xyz(a, 0),
      ...xyz(b, 0),
      ...xyz(a + 0.062, s),
      ...xyz(a + 0.062, s),
      ...xyz(b, 0),
      ...xyz(b + 0.05, s),
    );
}
leaf.setAttribute("position", new T.Float32BufferAttribute(points, 3));
leaf.computeVertexNormals();
const fronds = ["#366956", "#50804a", "#629955"].map(
  (color) => new T.MeshStandardMaterial({ color, side: T.DoubleSide }),
);
function palm(root: T.Group, x: number, z: number) {
  const h = 6.3 + random() * 3;
  for (let i = 0; i < 12; i++) {
    const y = (i + 0.5) / 12;
    cyl(
      root,
      i % 2 ? "#775336" : "#8c6a47",
      x + 0.44 * y * y,
      h * y,
      z,
      0.44 - 0.19 * y,
      h / 12 + 0.035,
    ).rotation.z = (-0.88 * y) / h;
  }
  for (let j = 0; j < 14; j++) {
    const o = box(
      root,
      fronds[j % 3],
      x + 0.43,
      h,
      z,
      0.76 + random() * 0.34,
      1,
      1,
      leaf,
    );
    o.rotation.order = "YXZ";
    o.rotation.y = j * 2.4;
    o.rotation.z = (j % 4) * 0.22 - 0.37;
  }
}
export function marine(scene: T.Scene, town: T.Group, sources: T.Vector3[]) {
  const ocean = new T.Mesh(
    new T.PlaneGeometry(2000, 900).rotateX(-Math.PI / 2),
    sea,
  );
  ocean.position.set(0, -0.72, 908);
  scene.add(ocean);
  const paving = pbr("#b99c81", "stone", 4);
  for (let x = -480; x <= 480; x += 24) {
    box(town, paving, x, 0.04, 454, 24, 0.14, 8);
    box(town, ivory, x, 0.32, 457.8, 24, 0.77, 0.69);
    box(town, black, x, 0.74, 457.8, 24, 0.11, 0.81);
    box(town, gold, x, 0.56, 457.42, 24, 0.035, 0.055);
    for (let j = -12; j < 12; j += 2) {
      box(town, j % 4 ? black : "#f3b62a", x + j + 1, 0.12, 450, 2, 0.24, 0.29);
      box(
        town,
        "#586570",
        x + j,
        0.04,
        458.94 + random(),
        1.5,
        1.34,
        1.54,
      ).rotation.set(random(), random(), random());
    }
    if (x % 48 === 0) palm(town, x + 2, 454.8);
    cyl(town, black, x, 3.6, 451, 0.16, 7.2);
    box(town, black, x, 7.1, 450, 0.16, 0.15, 2.25);
    box(town, gold, x, 6.97, 449, 0.64, 0.16, 1.35);
    sources.push(new T.Vector3(x, 6.85, 449));
    for (const z of [455.2, 455.8])
      box(town, black, x + 7, 0.28, z, 2, 0.5, 0.08);
    box(town, "#9a5d34", x + 7, 0.56, 455.5, 2.45, 0.14, 0.85);
    box(town, "#9a5d34", x + 7, 0.94, 455.91, 2.45, 0.55, 0.11);
  }
  obstacle(0, 0.43, 457.8, 990, 1.2, 0.7);
  const sign = label("MARINE DRIVE", "#073944", "#ffedca", 61);
  for (const x of [-340, -116, 132, 356]) {
    const board = box(town, sign, x, 3.33, 453, 6.2, 1.42, 0.2);
    board.rotation.y = 1.94;
    cyl(town, black, x, 1.5, 453, 0.13, 3);
  }
  // Illuminated crescent along the opposite headland.
  for (const side of [-1, 1])
    for (let i = 0; i < 28; i++) {
      const theta = i * 0.046,
        x = side * (500 - 158 * (1 - Math.cos(theta))),
        z = 455 + 158 * Math.sin(theta);
      const h = 14 + random() * 56;
      box(town, "#344655", x, h * 0.5, z, 11, h, 12).rotation.y = -theta * side;
      for (let j = 3; j < h; j += 3.5)
        if (random() > 0.25)
          box(town, windows, x, j, z, 11.15, 0.48, 12.15).rotation.y =
            -theta * side;
      box(town, i % 3 ? neon : gold, x, h, z, 11.25, 0.51, 12.25).rotation.y =
        -theta * side;
    }
  // Low breakwater and distant residential towers across the bay.
  for (let i = 0; i < 23; i++) {
    const x = -102 + i * 5,
      z = 542 + i * 2.2 + Math.sin(i * 0.17) * 13;
    const h = 10 + 8 * random() + 17 * Math.pow(random(), 4);
    box(town, "#253c4a", x, 0, z, 12, 4, 17);
    box(town, "#475362", x, h * 0.5, z, 4.8, h, 5.8);
    for (let y = 2; y < h - 1; y += 2.4)
      if (random() < 0.66) box(town, windows, x, y, z, 4.9, 0.25, 5.9);
    if (i % 5 === 1) cyl(town, black, x, h + 1.5, z, 0.18, 3);
  }
  for (let i = 0; i < 16; i++) {
    const x = -445 + random() * 890,
      z = 487 + random() * 110;
    oval(town, "#e6e4d8", x, -0.47, z, 5, 1.65, 2.3);
    cyl(town, ivory, x, 2.52, z, 0.08, 6);
    box(town, gold, x, 5.56, z, 0.22, 0.24, 0.23);
    box(town, "#e9ecef", x + 0.66, 2.64, z, 1.2, 3.5, 0.06).rotation.z = 0.24;
  }
}
export function tide(fog: T.Color, night: boolean, elevation: number) {
  sea.uniforms.horizon.value.copy(fog);
  const lamps = night || elevation < 0.18;
  gold.emissiveIntensity = lamps ? 5 : 0.48;
  neon.emissiveIntensity = lamps ? 3 : 0.12;
  windows.emissiveIntensity = lamps ? 2 : 0.08;
}
