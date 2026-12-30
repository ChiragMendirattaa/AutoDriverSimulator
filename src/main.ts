import { staff } from "./world/staff";
import { animateFaces } from "./world/expression";
import { dialogue, speaker, toggleVoice } from "./gameplay/dialogue";
import * as T from "three";
import {
  scene,
  camera,
  resize,
  draw,
  prepare,
  setOcclusion,
  setMotionBlur,
  setColorGrade,
} from "./engine/render";
import { keys, hum, horn } from "./engine/input";
import { city, environment } from "./world/city";
import { traffic, move } from "./world/traffic";
import { auto, wheels, model, sync } from "./vehicle/model";
import { tide } from "./world/marine";
import { body, drive, speed, steer, forward, reset } from "./vehicle/physics";
import { cameraEye, focus, foot } from "./gameplay/boarding";
import * as game from "./gameplay/game";
import { state as s } from "./gameplay/game";
import { colorGrades } from "./shaders/colorGrade";
import { hud, modal, dialog, chooseGrade } from "./ui/hud";
import { cycleWipers, sweep } from "./vehicle/wipers";
import { streetParticles } from "./shaders/streetParticles";
import { wet } from "./shaders/effects";
city(scene);
const streetLife = staff(scene);
let inspect = 0;
traffic(scene);
model();
const seatedDriver = auto.getObjectByName("seatedDriver")!;
scene.add(auto, ...wheels);
game.initGame(scene);
const updateParticles = streetParticles(scene);
prepare(scene);
resize(s.quality);
setOcclusion(s.occlusion);
setMotionBlur(s.motionBlur);
setColorGrade(s.colorGrade);
let hour = 8.301,
  storm = false,
  cam = 0,
  honk = false,
  t = 0,
  az = 0,
  el = 0.38,
  zoom = 6,
  previous = 0;
const aim = new T.Vector3(),
  eye = new T.Vector3();
function action(code: string) {
  if (code === "Escape") {
    dialog("");
    return;
  }
  if (code === "KeyM" || code === "KeyG" || code === "KeyQ") {
    const name =
      code === "KeyM" ? "map" : code === "KeyG" ? "garage" : "settings";
    if (name === "garage" && Math.abs(speed) > 0.55)
      return game.tell("Park to open the garage");
    dialog(modal === name ? "" : name);
    prepare(scene);
    return;
  }
  if (code === "KeyN") {
    dialog("");
    if (game.active >= 0 || Math.abs(speed) > 0.55)
      return game.tell("Park between fares to visit Chandni Chowk");
    game.navigate(null);
    reset(new T.Vector3(216, 0, -304));
    forward.set(0, 0, -1);
    cam = 0;
    hour = 20.25;
    game.tell("Chandni Chowk  •  Night market", 2);
    return;
  }
  if (code === "KeyB") {
    dialog("");
    if (game.active >= 0 || Math.abs(speed) > 0.55)
      return game.tell("Park between fares to visit Marine Drive");
    game.navigate(null);
    reset(new T.Vector3(143, 0, 448));
    body.quaternion.setFromEuler(0, Math.PI / 2, 0);
    forward.set(-1, 0, 0);
    cam = 0;
    hour = 17.55;
    storm = false;
    game.tell("Marine Drive  •  Sunset promenade", 1.2);
    return;
  }
  if (code === "KeyK") {
    chooseGrade((s.colorGrade + 1) % colorGrades.length);
    if (modal === "settings") dialog("settings");
    else game.tell("Color grade  •  " + colorGrades[s.colorGrade], 1.2);
    return;
  }
  if (code === "KeyT") hour = (hour + 4) % 24;
  if (code === "KeyR") storm = !storm;
  if (code === "KeyL") {
    dialog("");
    toggleVoice();
    return;
  }
  if (code === "KeyJ") {
    dialog("");
    game.tell("Wipers  •  " + cycleWipers(), 1.6);
    return;
  }
  if (modal) return;
  if (code === "KeyP") {
    if (Math.abs(speed) > 0.45 || game.transfer)
      return game.tell("Park for street view");
    inspect = (inspect + 1) % 3;
    game.tell(
      ["Driving view", "Roadside vendor", "Traffic police"][inspect],
      1.4,
    );
    return;
  }
  if (code === "KeyC") cam = (cam + 1) % 3;
  if (code === "KeyH") {
    horn(s.style[4]);
    honk = true;
  }
  if (code === "KeyF") game.refuel();
  if (code === "KeyE") game.accept();
  if (code === "KeyX") game.skip();
  if (code === "KeyV" && !game.transfer) game.recover();
}
window.addEventListener("keydown", (e) => {
  if (!e.repeat) action(e.code);
});
document.addEventListener("click", (e) => {
  const code = (e.target as Element).closest<HTMLElement>("[data-code]")
    ?.dataset.code;
  if (code) action(code);
  prepare(scene);
});
window.onpointermove = (e) => {
  if (cam === 2 && e.buttons && !modal) {
    az -= e.movementX * 0.008;
    el = T.MathUtils.clamp(el + e.movementY * 0.006, 0.03, 1.45);
  }
};
window.onwheel = (e) => {
  if (!modal) zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.01, 3, 14);
};
function tick(now: number) {
  // Start from the animation clock, even when scene construction took several frames.
  const dt = modal
    ? 0
    : previous === 0
      ? 1 / 60
      : T.MathUtils.clamp((now - previous) / 1000, 0, 0.09);
  previous = now;
  t += dt;
  hour = (hour + dt / 90) % 24;
  const night = hour < 6.3 || hour > 17.35;
  tide(
    (scene.fog as T.FogExp2).color,
    night,
    Math.sin(((hour - 6) * Math.PI) / 12),
  );
  if (dt) {
    move(
      dt,
      t,
      game.pos,
      honk,
      game.transfer ? foot : undefined,
      hour,
      wet.value,
      s.quality === 1 && camera.far < 120 ? 0 : s.quality,
    );
    honk = false;
    drive(
      dt,
      keys,
      s.tiers,
      s.model,
      s.health > 0 && s.fuel > 0,
      !!game.transfer,
    );
    game.updateGame(dt, t);
  }
  hum(speed, s.model, wet.value, !!modal);
  if (dt) dialogue(t, storm, night);
  const passenger = game.people[game.active];
  if (passenger && !game.transfer)
    passenger.ride(t, dt, speed, steer, speaker === game.active);
  const driverTalk = speaker === -2;
  seatedDriver.rotation.z = T.MathUtils.damp(
    seatedDriver.rotation.z,
    -steer * speed * 0.023,
    6,
    dt,
  );
  seatedDriver.rotation.y = T.MathUtils.damp(
    seatedDriver.rotation.y,
    driverTalk && Math.abs(speed) < 0.6 ? 0.32 : -0.28 * steer,
    4,
    dt,
  );
  animateFaces(
    t,
    driverTalk
      ? seatedDriver.getObjectByName("driverFace")
      : game.people[speaker]?.head,
  );
  sweep(t, dt, storm);
  sync(night, game.fare, s.quality);
  updateParticles(dt, s.quality, s.model, s.health > 0 && s.fuel > 0);
  environment(t, night, wet.value, game.pos);
  const p = auto.position;
  seatedDriver.visible = cam !== 1 || !!game.transfer || !!inspect;
  if (game.transfer) {
    camera.position.copy(cameraEye);
    camera.lookAt(focus);
    camera.fov = 50;
  } else if (cam === 1) {
    camera.position.set(0, 0.94, -0.04).applyQuaternion(auto.quaternion).add(p);
    camera.quaternion.copy(auto.quaternion);
    camera.rotateX(-0.22);
    camera.fov = 84;
  } else {
    camera.fov = 57;
    if (cam === 0)
      eye
        .copy(p)
        .addScaledVector(forward, -6.7)
        .setY(p.y + 2.29);
    else eye.setFromSphericalCoords(zoom, Math.PI / 2 - el, az).add(p);
    if (camera.position.distanceTo(eye) > 9 || cam === 2 || t < 0.18)
      camera.position.copy(eye);
    else camera.position.lerp(eye, 1 - Math.exp(-dt * 10));
    aim
      .copy(p)
      .addScaledVector(forward, cam === 0 ? 3.6 : 0)
      .setY(p.y + 1.62);
    if (cam === 0 && p.z > 425) {
      const coast = T.MathUtils.smoothstep(p.z, 425, 443) * Math.abs(forward.x);
      aim.z += coast * 2.05;
      aim.y += coast * 0.24;
    }
    camera.lookAt(aim);
  }
  if (
    game.transfer ||
    Math.abs(speed) > 0.5 ||
    keys.has("KeyW") ||
    keys.has("KeyS") ||
    keys.has("ArrowUp") ||
    keys.has("ArrowDown")
  )
    inspect = 0;
  if (!streetLife(game.pos, t, inspect, camera) && inspect) {
    inspect = 0;
    game.tell("No street view nearby");
  }
  camera.updateProjectionMatrix();
  draw(dt, hour, storm, speed);
  hud(hour, storm, cam);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
