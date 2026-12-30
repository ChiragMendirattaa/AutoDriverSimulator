import * as T from "three";
import { time, wet } from "./effects";
import { wheels } from "../vehicle/model";
import { trafficLights } from "../world/traffic";
// The road shader samples this same periodic basin profile in metres.

export function depthAt(x: number, z: number) {
  return (
    Math.sin(x * 1.31 + Math.sin(z * 0.37) * 0.9) +
    Math.cos(z * 1.93 + Math.sin(x * 0.83)) +
    0.46 * Math.sin(x * 3.3 + z * 2.6)
  );
}
export function splashes(scene: T.Scene) {
  const size = 1920,
    geo = new T.BufferGeometry();
  const births = new T.BufferAttribute(
    new Float32Array(size * 3).fill(-100),
    3,
  );
  const impulses = new T.BufferAttribute(new Float32Array(size * 3), 3);
  let cursor = 0,
    last = -1;
  geo.setAttribute("position", births);
  geo.setAttribute("impulse", impulses);
  const splash = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { clockT: time },
      depthWrite: false,
      transparent: true,
      vertexShader: `
 attribute vec3 impulse;uniform float clockT;varying float opacity;
 void main(){
 float t=max(0.,clockT-position.y);
 float height=.064+t*(impulse.y-4.905*t);
 vec3 p=vec3(position.x,height,position.z);
 p.xz+=impulse.xz*t*(1.-.27*t);
 opacity=smoothstep(.01,.105,height)*(.66-.55*t);
 vec4 view=modelViewMatrix*vec4(p,1.);
 gl_Position=height>0.?projectionMatrix*view:vec4(2.,2.,2.,1.);
 gl_PointSize=clamp((16.+8.*impulse.y)/max(1.,-view.z),1.,18.);
 }`,
      fragmentShader: `varying float opacity;
 void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float r=length(p*vec2(1.36,1.));
 float shine=1.-smoothstep(.0,.58,length(p-vec2(-.2,.32)));
 gl_FragColor=vec4(vec3(.44,.58,.67)+.65*shine,opacity*(1.-smoothstep(.18,1.,r)));
 }`,
    }),
  );
  splash.frustumCulled = false;
  scene.add(splash);
  function burst(
    x: number,
    z: number,
    dx: number,
    dz: number,
    s: number,
    v: number,
  ) {
    const d = T.MathUtils.smoothstep(depthAt(x, z), 0.84, 1.44) * wet.value;
    if (d < 0.04 || v < 1.6) return;
    const force = Math.min(1.1, v * 0.079) * Math.sqrt(d);
    for (let i = 0; i < Math.ceil(force * 37); i++) {
      const launch = Math.random(),
        side = s * (0.4 + Math.random() * 3) * force,
        forward = (0.06 + 0.24 * Math.random()) * v;
      births.setXYZ(
        cursor,
        x + (Math.random() - 0.5) * 0.23,
        time.value,
        z + (Math.random() - 0.5) * 0.23,
      );
      impulses.setXYZ(
        cursor,
        dz * side - dx * forward,
        0.45 + launch * force * 3.72,
        -dx * side - dz * forward,
      );
      cursor = (cursor + 1) % size;
    }
  }
  return (speed: number, auto: T.Group) => {
    splash.visible = wet.value > 0.03;
    if (!splash.visible || time.value - last < 0.031) return;
    last = time.value;
    const apply = (o: T.Group, v: number, w: number, offset: number) => {
      const q = o.quaternion,
        dx = 2 * (q.x * q.z + q.w * q.y),
        dz = 1 - 2 * (q.x * q.x + q.y * q.y);
      for (const s of [-1, 1]) {
        if (o === auto) {
          for (const wheel of [wheels[0], wheels[s < 0 ? 1 : 2]]) {
            const p = wheel.position;
            if (p.y < 0.65) burst(p.x, p.z, dx, dz, s, Math.abs(v));
          }
        } else
          burst(
            o.position.x + dx * offset + dz * s * w,
            o.position.z + dz * offset - dx * s * w,
            dx,
            dz,
            s,
            v,
          );
      }
    };
    apply(auto, speed, 0, 0);
    for (const car of trafficLights)
      if (
        car.o.position.distanceToSquared(auto.position) < 24 * 24 &&
        car.pace > 2
      )
        apply(car.o, car.pace, car.d > 3 ? 0.77 : 0.39, car.d * 0.36);
    births.needsUpdate = impulses.needsUpdate = true;
  };
}
