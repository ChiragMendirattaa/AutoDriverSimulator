import * as T from "three";
import {
  box,
  cyl,
  oval,
  canvas,
  texture,
  black,
  chrome,
  lit,
  pbr,
  label,
  G,
  batch,
} from "../engine/assets";
import { speed, steer } from "./physics";
import { bladeAngle } from "./wipers";
import { time } from "../shaders/effects";
const needle = new G(),
  wiper = new G(),
  charm = new G(),
  controls = new G();
const brass = "#b47c26",
  rubber = "#202126";
export const rearTarget = new T.WebGLRenderTarget(384, 192, {
  type: T.HalfFloatType,
});
function speedometer(g: T.Group) {
  const c = canvas(512, 512);
  c.translate(256, 256);
  c.fillStyle = "#101a22";
  c.fillRect(-256, -256, 512, 512);
  c.lineWidth = 5;
  c.strokeStyle = "#61737c";
  c.beginPath();
  c.arc(0, 0, 243, 0, 7);
  c.stroke();
  for (let i = 0; i <= 50; i++) {
    const a = (i / 50 - 0.5) * 4.65;
    c.save();
    c.rotate(a);
    c.fillStyle = i >= 40 ? "#ff734a" : "#f6edce";
    c.fillRect(-2, -222, i % 5 ? 3 : 7, i % 5 ? 15 : 31);
    c.restore();
    if (!(i % 5)) {
      c.font = "bold 35px Arial";
      c.fillStyle = "#f5f3e6";
      c.textAlign = "center";
      c.fillText(String(i * 2), Math.sin(a) * 162, -Math.cos(a) * 162 + 12);
    }
  }
  c.font = "bold 23px Arial";
  c.fillText("km/h", 0, 93);
  c.fillStyle = "#d2b273";
  c.font = "bold 20px monospace";
  c.fillText("DELHI", 0, -66);
  c.fillStyle = "#d0d9bd";
  c.fillRect(-74, 118, 148, 43);
  c.fillStyle = "#111e20";
  c.font = "bold 34px monospace";
  c.fillText("04826.7", 0, 150);
  const face = new T.Mesh(
    new T.CircleGeometry(0.105, 64),
    new T.MeshBasicMaterial({ map: texture(c) }),
  );
  face.position.set(0.066, 0.682, -0.741);
  g.add(face);
  for (const [r, z, m] of [
    [0.26, -0.82, black],
    [0.235, -0.777, chrome],
    [0.219, -0.767, black],
  ] as const)
    cyl(g, m, 0.066, 0.682, z, r, 0.05).rotation.x = Math.PI / 2;
  needle.position.copy(face.position);
  needle.position.z += 0.004;
  box(needle, lit("#ff4929", 0.72), 0, 0.036, 0, 0.005, 0.107, 0.004);
  cyl(needle, chrome, 0, 0, 0.005, 0.021, 0.01).rotation.x = Math.PI / 2;
}
function wire(
  parent: T.Group,
  coords: number[][],
  width: number,
  color: string,
) {
  const path = new T.CatmullRomCurve3(
    coords.map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  parent.add(
    new T.Mesh(
      new T.TubeGeometry(path, 18, width, 7, false),
      new T.MeshStandardMaterial({ color }),
    ),
  );
}
export function cockpit(auto: T.Group, bars: T.Group) {
  const g = new G(),
    trim = pbr("#302c2a", "cloth", 5),
    vinyl = pbr("#362820", "cloth", 3);
  box(g, trim, 0, 1.202, -0.57, 1.47, 0.035, 1.17);
  for (const z of [-0.42, -0.78, -1.073]) {
    box(g, black, 0, 1.18, z, 1.44, 0.04, 0.041);
    box(g, "#a9895e", 0, 1.159, z, 1.41, 0.004, 0.006);
  }
  box(g, black, 0, 0.511, -0.8, 1.32, 0.137, 0.126);
  box(g, trim, 0, 0.304, -0.733, 1.26, 0.35, 0.037);
  box(g, vinyl, 0, 0.167, 0.51, 1.27, 0.22, 0.47);
  for (let j = -5; j <= 5; j++) {
    box(g, vinyl, j * 0.108, 0.434, 0.73, 0.107, 0.48, 0.12);
    box(g, "#997b53", j * 0.108 + 0.05, 0.43, 0.665, 0.003, 0.46, 0.005);
  }
  box(g, black, 0, 0.58, -1.12, 1.4, 0.044, 0.07);
  box(g, black, 0, 1.159, -1.052, 1.39, 0.062, 0.056);
  for (const s of [-1, 1]) {
    const mirror = new T.CircleGeometry(1, 36),
      uv = mirror.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setX(i, 0.5 - 0.203 * s - (uv.getX(i) - 0.5) * 0.37);
    const pane = new T.Mesh(
      mirror,
      new T.MeshBasicMaterial({ map: rearTarget.texture, color: 0xc7d2da }),
    );
    pane.scale.set(0.103, 0.138, 1);
    pane.position.set(s * 0.948, 0.991, -0.951);
    pane.rotation.y = -s * 0.42;
    auto.add(pane);
    box(g, black, s * 0.648, 0.876, -1.11, 0.026, 0.614, 0.045).rotation.x =
      0.23;

    for (let i = 0; i < 7; i++)
      box(g, black, s * 0.43, 0.421 - i * 0.018, -0.706, 0.185, 0.01, 0.024);
    for (const x of [0.35, 0.52])
      oval(g, chrome, s * x, 0.465, -0.72, 0.014, 0.014, 0.008);
  }
  speedometer(g);
  for (let i = 0; i < 3; i++) {
    const x = 0.263 + i * 0.092;
    box(g, rubber, x, 0.618, -0.798, 0.082, 0.103, 0.095);
    box(
      g,
      ["#bd3832", "#313b45", "#444a51"][i],
      x,
      0.62,
      -0.737,
      0.062,
      0.075,
      0.031,
    ).rotation.x = 0.18;
    box(
      g,
      lit(["#ffd595", "#94efbe", "#f5efdb"][i], 0.85),
      x,
      0.638,
      -0.716,
      0.025,
      0.005,
      0.005,
    );
  }
  box(
    g,
    label("DL  1R  4626", "#e6b342", "#302821", 78),
    -0.178,
    0.391,
    -0.704,
    0.186,
    0.044,
    0.008,
  );
  cyl(g, chrome, 0.239, 0.44, -0.708, 0.056, 0.032).rotation.x = Math.PI * 0.5;
  box(g, rubber, 0.239, 0.425, -0.68, 0.037, 0.06, 0.032);
  const ring = new T.Mesh(new T.TorusGeometry(0.019, 0.003, 8, 24), chrome);
  ring.position.set(0.239, 0.388, -0.664);
  g.add(ring);
  box(g, brass, 0.239, 0.352, -0.664, 0.012, 0.053, 0.006);
  for (let i = 0; i < 36; i++) {
    const x = (i - 17.5) * 0.034;
    oval(
      g,
      ["#e59516", "#ff6521", "#ffb900"][i % 3],
      x,
      1.166 - 0.076 * (1 - Math.abs(Math.cos(x * 5.2))),
      -1.02,
      0.046,
      0.044,
      0.044,
    );
  }
  charm.position.set(0.36, 1.15, -1);
  cyl(charm, brass, 0, -0.071, 0, 0.003, 0.142);
  for (let i = 0; i < 5; i++)
    oval(
      charm,
      i % 2 ? brass : "#c13924",
      0,
      -0.095 - i * 0.014,
      0,
      0.017,
      0.019,
      0.017,
    );
  cyl(charm, "#b91e16", 0, -0.185, 0, 0.029, 0.055);
  wiper.position.set(0.05, 0.596, -1.226);
  wiper.rotation.order = "XYZ";
  wiper.rotation.x = 0.23;
  box(wiper, rubber, 0, 0.201, 0, 0.014, 0.4, 0.014);
  box(wiper, black, 0, 0.392, 0, 0.021, 0.292, 0.015);
  box(wiper, rubber, 0, 0.393, 0.011, 0.009, 0.308, 0.009);
  for (const y of [0.32, 0.46])
    box(wiper, chrome, 0, y, -0.009, 0.024, 0.013, 0.012);
  oval(wiper, black, 0, 0, 0, 0.049, 0.049, 0.035);
  batch(g, controls);
  auto.add(controls, wiper, needle, charm);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      cyl(
        bars,
        "#343336",
        s * (0.338 + i * 0.021),
        0,
        0,
        0.083,
        0.011,
      ).rotation.z = Math.PI / 2;
    box(bars, black, s * 0.264, 0.013, 0, 0.098, 0.105, 0.109, 0.018);
    box(
      bars,
      s > 0 ? "#ad2a1d" : "#d49c24",
      s * 0.26,
      0.037,
      0.056,
      0.058,
      0.029,
      0.014,
    );
    box(
      bars,
      chrome,
      s * 0.405,
      0.054,
      -0.069,
      0.223,
      0.012,
      0.023,
    ).rotation.y = -s * 0.18;
    wire(
      bars,
      [
        [s * 0.24, 0, 0.03],
        [s * 0.19, -0.081, 0.055],
        [s * 0.087, -0.165, -0.022],
        [0, -0.24, -0.04],
      ],
      0.008,
      "#16181b",
    );
  }
  box(bars, rubber, 0, 0.006, 0, 0.161, 0.089, 0.103, 0.022);
  for (const x of [-0.052, 0.052])
    oval(bars, chrome, x, 0.047, 0.026, 0.023, 0.016, 0.024);
}
export function instrumentUpdate() {
  needle.rotation.z = 2.325 - Math.min(100, Math.abs(speed) * 3.6) * 0.0465;
  charm.rotation.z =
    Math.sin(time.value * 3.3) * 0.045 +
    steer * Math.min(1, Math.abs(speed) * 0.12);
  wiper.rotation.z = bladeAngle;
}
