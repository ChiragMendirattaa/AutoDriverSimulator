import { soften } from "../shaders/softShadows";
import { wipeHistory } from "../vehicle/wipers";
import * as T from "three";
import { tyreSpray } from "../shaders/spray";
import { thunder } from "./input";
import { atmosphere, particles, lightning } from "../shaders/atmosphere";
import { streetLights } from "../world/city";
import { CSM } from "three/examples/jsm/csm/CSM.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import {
  vertexShader,
  fragmentShader,
  time,
  sun,
  wet,
  surface,
  reflection,
  mirrorVP,
  reflectivity,
} from "../shaders/effects";
import { rnd, V } from "./assets";
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.06, 550);
const renderer = new T.WebGLRenderer({ powerPreference: "high-performance" });
document.body.append(renderer.domElement);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.type = T.PCFShadowMap;
const sky = atmosphere(renderer, scene),
  dust = particles(scene),
  spray = tyreSpray(scene),
  ambient = new T.HemisphereLight(0xfffaff, 0xcfb89d, 1.6),
  fog = new T.FogExp2(0xffefdd, 0.004);
scene.fog = fog;
scene.add(ambient);
const csm = new CSM({
  camera,
  parent: scene,
  cascades: 2,
  maxFar: 112,
  shadowMapSize: 1280,
  mode: "practical",
  lightFar: 560,
  shadowBias: -0.000085,
});
csm.fade = true;
csm.lights.forEach((l, i) => {
  l.shadow.normalBias = i === 0 ? 0.022 : 0.055;
  l.shadow.radius = i === 0 ? 2.85 : 2.1;
});
const previousVP = new T.Matrix4(),
  vp = new T.Matrix4(),
  inverseVP = new T.Matrix4(),
  lastEye = new T.Vector3();
const seen = new Set<T.Material>();
export function prepare(o: T.Object3D) {
  o.traverse((x) => {
    if (
      x instanceof T.Mesh &&
      x.material instanceof T.MeshStandardMaterial &&
      !seen.has(x.material)
    ) {
      const m = x.material;
      seen.add(m);
      csm.setupMaterial(m);
      if (m.name === "leaves" || m.name === "asphalt")
        surface(m, m.name === "leaves");
      const depth = csm.lights[0].shadow.camera;
      soften(m, depth.far - depth.near);
    }
  });
}
let frame = 0,
  lastReflection = -100,
  lastRear = -100;
const roadMeshes: T.Mesh[] = [];
const mirrorCamera = new T.PerspectiveCamera(),
  mirroredView = new T.Vector3();
const puddleTarget = new T.WebGLRenderTarget(640, 360, {
  type: T.HalfFloatType,
});
reflection.value = puddleTarget.texture;
function reflectionInterval() {
  if (quality === 2) return pixelScale < 0.85 ? 5 : 4;
  return pixelScale < 0.85 ? 8 : 5;
}
function renderPuddles() {
  reflectivity.value = quality === 0 ? 0 : wet.value;
  if (reflectivity.value < 0.001) return;
  if (!roadMeshes.length)
    scene.traverse((o) => {
      if (o instanceof T.Mesh && o.material.name === "asphalt")
        roadMeshes.push(o);
    });
  if (frame - lastReflection < reflectionInterval()) return;
  lastReflection = frame;
  mirrorCamera.copy(camera, false);
  mirrorCamera.far = quality === 1 ? 49 : 88;
  mirrorCamera.updateProjectionMatrix();
  mirrorCamera.position.y *= -1;
  camera.getWorldDirection(mirroredView);
  mirroredView.y *= -1;
  mirrorCamera.lookAt(mirroredView.add(mirrorCamera.position));
  mirrorCamera.updateMatrixWorld();
  mirrorVP.value.multiplyMatrices(
    mirrorCamera.projectionMatrix,
    mirrorCamera.matrixWorldInverse,
  );
  roadMeshes.forEach((m) => (m.visible = false));
  const wasRaining = rain.visible;
  rain.visible = false;
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(puddleTarget);
  renderer.render(scene, mirrorCamera);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = true;
  rain.visible = wasRaining;
  roadMeshes.forEach((m) => (m.visible = true));
}
import { rearTarget } from "../vehicle/cockpit";
import { auto, head } from "../vehicle/model";
const rearCamera = new T.PerspectiveCamera(61, 2, 0.1, 60);

function updateMirrors() {
  if (
    camera.fov !== 84 ||
    frame - lastRear < (quality === 2 ? 5 : pixelScale < 0.85 ? 10 : 7) ||
    (quality > 0 &&
      wet.value > 0.001 &&
      frame - lastReflection >= reflectionInterval())
  )
    return;
  lastRear = frame;
  rearCamera.position
    .set(0, 1.12, 1.44)
    .applyQuaternion(auto.quaternion)
    .add(auto.position);
  rearCamera.quaternion.copy(auto.quaternion);
  rearCamera.rotateY(Math.PI);
  rearCamera.rotateX(-0.095);
  auto.visible = false;
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rearTarget);
  renderer.render(scene, rearCamera);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = true;
  auto.visible = true;
}
const rainGeo = new T.BufferGeometry(),
  drops = new Float32Array(6000);
for (let i = 0; i < drops.length; i += 6) {
  drops[i] = rnd() * 42 - 21;
  drops[i + 1] = rnd() * 22;
  drops[i + 2] = rnd() * 42 - 21;
}
rainGeo.setAttribute("position", new T.BufferAttribute(drops, 3));
const rain = new T.LineSegments(
  rainGeo,
  new T.LineBasicMaterial({
    color: 0xc5deff,
    transparent: true,
    opacity: 0.42,
  }),
);
rain.frustumCulled = false;
scene.add(rain);
// Read a tiny log-luminance image asynchronously, avoiding a full-frame readback.
let adapting = false,
  nextSample = 0,
  exposure = 1;
const probe = new T.WebGLRenderTarget(8, 8, { depthBuffer: false });
const meterScene = new T.Scene(),
  meterCamera = new T.Camera();
const meterMaterial = new T.ShaderMaterial({
  vertexShader,
  uniforms: { source: { value: null } },
  fragmentShader: `
 varying vec2 vUv;
 uniform sampler2D source;
 void main(){
 float lum=dot(texture2D(source,vUv).rgb,vec3(.2126,.7152,.0722));
 gl_FragColor=vec4(vec3(clamp((log2(lum+.001)+8.)/12.,0.,1.)),1.);
 }`,
});
meterScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), meterMaterial));
async function sampleLight(source: T.Texture) {
  adapting = true;
  try {
    const old = renderer.getRenderTarget();
    meterMaterial.uniforms.source.value = source;
    renderer.setRenderTarget(probe);
    renderer.render(meterScene, meterCamera);
    renderer.setRenderTarget(old);
    const data = new Uint8Array(256);
    await renderer.readRenderTargetPixelsAsync(probe, 0, 0, 8, 8, data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i] / 255;
    exposure = T.MathUtils.clamp(
      0.5 / Math.pow(2, (sum * 12) / 64 - 8),
      0.8,
      1.63,
    );
  } finally {
    adapting = false;
  }
}
const composer = new EffectComposer(renderer),
  pass = new RenderPass(scene, camera),
  bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.17, 0.36, 1.35);
// Supplying a material keeps live matrix and uniform references across frames.
const grade = new ShaderPass(
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader,
      fragmentShader,
      uniforms: {
        tDiffuse: { value: null },
        depthTex: { value: null },
        water: { value: 0 },
        cockpitView: { value: 0 },
        elapsed: time,
        wipeHistory: { value: wipeHistory },
        aspect: { value: 1 },
        nearSun: { value: null },
        farSun: { value: null },
        headDepth: { value: null },
        nearSunVP: { value: csm.lights[0].shadow.matrix },
        farSunVP: { value: csm.lights[1].shadow.matrix },
        headVP: { value: head.shadow.matrix },
        solarPower: { value: 0 },
        headPower: { value: 0 },
        headShadow: { value: 0 },
        beamOrigin: { value: new T.Vector3() },
        beamAxis: { value: new T.Vector3() },
        moisture: wet,
        previousVP: { value: previousVP },
        inverseVP: { value: inverseVP },
        eye: { value: camera.position },
        lampPos: { value: streetLights.map((l) => l.position) },
        lampFlux: { value: streetLights.map(() => new T.Color()) },
        shutter: { value: 0 },
        worldToAuto: { value: new T.Matrix4() },
        farRatio: { value: 0 },
        solar: { value: sun.value },
        aoEnabled: { value: 1 },
        aoFocal: { value: 1 },
        lookIndex: { value: 1 },
        advanced: { value: 0 },
      },
    }),
  ),
  fxaa = new ShaderPass(FXAAShader);
for (const p of [pass, bloom, grade, new OutputPass(), fxaa])
  composer.addPass(p);
let quality = 1,
  pixelScale = 1,
  sampleSeconds = 0,
  samples = 0;
function setResolution(scale: number) {
  renderer.setPixelRatio(scale);
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(scale);
  composer.setSize(innerWidth, innerHeight);
  fxaa.uniforms.resolution.value.set(
    1 / (innerWidth * scale),
    1 / (innerHeight * scale),
  );
}
// Maintain the CSS viewport and full-resolution HUD. Hysteresis prevents
// changes of render size in response to one slow shader compile or tab switch.
function adapt(dt: number) {
  if (!quality || !dt || frame < 24) return;
  sampleSeconds += dt;
  samples++;
  if (sampleSeconds < 0.95 || samples < 16) return;
  const avg = sampleSeconds / samples;
  sampleSeconds = samples = 0;
  const next =
    avg > 0.0169
      ? Math.max(
          quality === 2 ? 0.64 : 0.66,
          pixelScale - (avg > 0.021 ? 0.14 : 0.06),
        )
      : avg < 0.0128
        ? Math.min(1, pixelScale + 0.06)
        : pixelScale;
  if (next !== pixelScale) {
    pixelScale = next;
    camera.far =
      quality === 2 ? (next < 0.85 ? 170 : 245) : next < 0.85 ? 118 : 189;
    camera.updateProjectionMatrix();
    csm.updateFrustums();
    setResolution(baseScale * pixelScale);
  }
}
let baseScale = 1;
let exposureTime = 0.028,
  historyReady = false,
  lastFov = 0;
const lastOrientation = new T.Quaternion();
export function setColorGrade(index: number) {
  grade.uniforms.lookIndex.value = index;
}
export function setMotionBlur(level: number) {
  exposureTime = [0, 0.028, 0.054][level] ?? 0.028;
  historyReady = false;
}
export function setOcclusion(enabled: boolean) {
  grade.uniforms.aoEnabled.value = Number(enabled);
}
export function resize(q = quality) {
  historyReady = false;
  quality = q;
  head.castShadow = q > 0;
  const scale = Math.min(
    [0.68, 1, Math.min(devicePixelRatio, 1.45)][q],
    Math.sqrt([640000, 1536000, 3040000][q] / (innerWidth * innerHeight)),
  );
  lastReflection = lastRear = -100;
  camera.far = [125, 189, 245][q];
  dust.visible = q > 0;
  puddleTarget.setSize(
    Math.round(Math.min(innerWidth, 1920) * (q === 2 ? 0.5 : 0.36)),
    Math.round(Math.min(innerHeight, 1080) * (q === 2 ? 0.5 : 0.36)),
  );
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  csm.updateFrustums();
  baseScale = scale;
  sampleSeconds = samples = 0;
  pixelScale = 1;
  setResolution(scale);
  renderer.shadowMap.enabled = q > 0;
  bloom.enabled = q > 0;
  grade.uniforms.advanced.value = q;
  if (q > 0) {
    for (const t of [composer.renderTarget1, composer.renderTarget2])
      if (!t.depthTexture) {
        t.dispose();
        t.depthTexture = new T.DepthTexture(t.width, t.height);
      }
  }
  seen.forEach((m) => (m.needsUpdate = true));
}
window.onresize = () => resize();
let stormTime = 0,
  nextThunder = 7;
export function draw(dt: number, hour: number, storm: boolean, speed: number) {
  adapt(dt);
  time.value += dt;
  wet.value = T.MathUtils.damp(wet.value, +storm, 2, dt);
  const angle = ((hour - 6) * Math.PI) / 12,
    day = T.MathUtils.smoothstep(Math.sin(angle), -0.15, 0.26);
  sun.value
    .set(Math.cos(angle), Math.sin(angle), -0.45 * Math.cos(angle))
    .normalize();
  if (!storm) {
    stormTime = 0;
    nextThunder = 7;
  } else stormTime += dt;
  const gust =
    0.5 +
    0.32 * Math.sin(time.value * 0.72) +
    0.18 * Math.cos(time.value * 1.82);
  lightning.value *= Math.exp(-dt * 4.5);
  if (stormTime >= nextThunder) {
    nextThunder = stormTime + 14 + Math.random() * 23;
    lightning.value = 0.63;
    thunder();
  }
  spray(speed, quality);
  bloom.strength = 0.17 + (1 - day) * 0.16;
  bloom.threshold = 0.94 + day * 0.41;
  sky(camera, hour);
  ambient.intensity = 0.41 + day * 1.06 + lightning.value * 0.87;
  ambient.color.set(0x9eb7ff).lerp(new T.Color(0xfff9ee), day);
  scene.environmentIntensity = 0.16 + day * 0.55;
  fog.color
    .set(0x142038)
    .lerp(new T.Color(0xf8ae74), day)
    .lerp(new T.Color(0xccdfea), Math.max(0, sun.value.y))
    .lerp(new T.Color(0x8594a0), wet.value * day)
    .lerp(new T.Color(0x9ab3d7), lightning.value * 0.27);
  fog.density =
    ([0.008, 0.0048, 0.0036][quality] + wet.value * (0.005 + 0.004 * gust)) *
    Math.exp(-camera.position.y * 0.025) *
    (1 - 0.32 * T.MathUtils.smoothstep(camera.position.z, 380, 440));
  csm.lightDirection.copy(sun.value).negate();
  csm.lightDirection.y = Math.min(-0.1, csm.lightDirection.y);
  csm.lights.forEach((l) => {
    l.intensity = day * (3.1 - 2.6 * wet.value);
    l.color.set(0xffb465).lerp(new T.Color(0xffebd8), Math.max(0, sun.value.y));
  });
  camera.updateMatrixWorld();
  frame++;
  // Interleave auxiliary views with shadow updates. Always refresh on camera cuts.
  const cut =
    lastFov !== camera.fov ||
    lastEye.distanceToSquared(camera.position) > 4 ||
    Math.abs(lastOrientation.dot(camera.quaternion)) < 0.996;
  const redrawShadow =
    frame === 1 ||
    cut ||
    (dt > 0 && !historyReady) ||
    (day > 0.001 && dt > 0 && frame % (quality === 2 ? 2 : 3) === 1);
  if (redrawShadow) csm.update();
  const headPass =
    head.castShadow &&
    head.intensity > 1 &&
    (cut ||
      !head.shadow.map ||
      frame % (quality === 2 ? 2 : 3) === 0 ||
      lastEye.distanceToSquared(camera.position) > 1);
  head.shadow.needsUpdate = headPass || frame === 1;
  for (const light of csm.lights) {
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = redrawShadow;
  }
  rain.visible = storm;
  rain.position.copy(camera.position);
  if (storm) {
    for (let i = 0; i < drops.length; i += 6) {
      drops[i + 1] = (drops[i + 1] + 22 - dt * 17) % 22;
      drops[i + 3] = drops[i] + 0.04 + 0.19 * gust;
      drops[i + 4] = drops[i + 1] - 0.64;
      drops[i + 5] = drops[i + 2] + 0.068 * gust;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  renderer.toneMappingExposure = T.MathUtils.damp(
    renderer.toneMappingExposure,
    quality === 2 ? exposure : 1.55 - 0.63 * day + 0.18 * wet.value,
    1.4,
    dt,
  );
  grade.uniforms.cockpitView.value = Number(camera.fov === 84);
  grade.uniforms.water.value = camera.fov === 84 ? wet.value : 0;
  grade.uniforms.aspect.value = camera.aspect;
  vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  inverseVP.copy(vp).invert();
  const continuous =
    historyReady &&
    dt > 0 &&
    lastFov === camera.fov &&
    lastEye.distanceToSquared(camera.position) < 9 &&
    Math.abs(lastOrientation.dot(camera.quaternion)) > 0.987;
  grade.uniforms.shutter.value = continuous
    ? Math.min(6, exposureTime / dt) *
      T.MathUtils.smoothstep(Math.abs(speed), 0.75, 6)
    : 0;
  auto.updateWorldMatrix(true, false);
  grade.uniforms.worldToAuto.value.copy(auto.matrixWorld).invert();
  grade.uniforms.farRatio.value = camera.near / camera.far;
  lastFov = camera.fov;
  lastOrientation.copy(camera.quaternion);
  historyReady = dt > 0;
  const u = grade.uniforms;
  const near = csm.lights[0].shadow,
    far = csm.lights[1].shadow;
  u.nearSun.value = near.map?.texture ?? null;
  u.farSun.value = far.map?.texture ?? null;
  u.solarPower.value = near.map && far.map ? day * (1 - wet.value * 0.96) : 0;
  u.headDepth.value = head.shadow.map?.texture ?? null;
  u.headShadow.value = head.castShadow && head.shadow.map ? 1 : 0;
  u.headPower.value = head.intensity / 175;
  head.getWorldPosition(u.beamOrigin.value);
  head.target
    .getWorldPosition(u.beamAxis.value)
    .sub(u.beamOrigin.value)
    .normalize();
  streetLights.forEach((lamp, i) => {
    u.lampFlux.value[i]
      .copy(lamp.color)
      .multiplyScalar(Math.sqrt(lamp.intensity / 134));
  });
  lastEye.copy(camera.position);
  grade.uniforms.aoFocal.value = camera.projectionMatrix.elements[5] * 0.5;
  // Bloom composites in place, preserving depth for ambient occlusion.
  grade.uniforms.depthTex.value = composer.readBuffer.depthTexture;
  const hdr = composer.writeBuffer.texture;
  updateMirrors();
  renderPuddles();
  renderer.shadowMap.autoUpdate = redrawShadow || headPass;
  composer.render(dt);
  renderer.shadowMap.autoUpdate = true;
  previousVP.copy(vp);
  if (quality === 2 && !adapting && time.value >= nextSample) {
    nextSample = time.value + 0.65;
    void sampleLight(hdr);
  }
}
