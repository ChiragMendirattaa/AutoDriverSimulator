import * as T from "three";
import type { ContactEquation } from "cannon-es";
import { body, braking, speed, steer } from "../vehicle/physics";
import { auto, wheels } from "../vehicle/model";
import { wet, sun } from "./effects";

import { treeCrowns } from "../world/streetscape";
enum Kind {
  Dust,
  Exhaust,
  Leaf,
  Spark,
}

// Recycle world-space emitters in one draw. The shader advances independent
// trajectories, so particles stay behind after the vehicle changes course.
export function streetParticles(scene: T.Scene) {
  const count = 512;
  const geo = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry();
  geo.index = quad.index;
  geo.setAttribute("position", quad.attributes.position);
  const channel = () =>
    new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(
      T.DynamicDrawUsage,
    );
  const origin = channel(),
    motion = channel(),
    style = channel();
  geo.setAttribute("origin", origin);
  geo.setAttribute("motion", motion);
  geo.setAttribute("style", style);
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { clock, solar: sun },
    transparent: true,
    depthWrite: false,
    vertexShader: `
  attribute vec4 origin,motion,style;
  uniform float clock;
  uniform vec3 solar;
  varying vec4 color;
  varying vec2 coord;
  varying float kind;
  void main(){
   float t=clock-origin.w;
   if(t<0.||t>=motion.w){gl_Position=vec4(2.,2.,2.,1.);return;}
   float a=t/motion.w;
   kind=style.x;
   float size=style.y,alpha=style.z,seed=style.w;
   float day=smoothstep(-.14,.25,solar.y);
   vec3 p=origin.xyz+motion.xyz*t;
   vec3 tint;
   vec2 scale=vec2(size);
   float angle=seed+t;
   if(kind<1.5){
     bool smoke=kind>.5;
     p.x+=t*(.42+.2*sin(seed+t*4.));
     p.z+=t*.22*sin(seed+t*2.);
     scale*=.25+1.45*a;
     tint=smoke?vec3(.44,.49,.56):vec3(.69,.46,.25);
     tint*=.15+.85*day;
     alpha*=smoothstep(0.,.09,a)*(1.-a)*(1.-a*.75);
   }else if(kind<2.5){
     p.x+=sin(seed+t*3.)*.5;
     p.z+=cos(seed+t*2.3)*.62;
     p.y=max(.055,p.y+.13*sin(t*5.+seed));
     angle=seed+t*3.2;
     scale.y*=.22+.42*abs(sin(seed+t*4.));
     tint=mix(vec3(.34,.47,.08),vec3(.95,.48,.065),.5+.5*cos(seed));
     tint*=(.10+day)*(.66+.34*abs(cos(angle)));
     alpha*=smoothstep(0.,.07,a)*(1.-smoothstep(.78,1.,a));
   }else{
     p.y-=4.9*t*t;
     if(p.y<.03)alpha=0.;
     vec3 velocity=mat3(viewMatrix)*(motion.xyz-vec3(0.,9.8*t,0.));
     angle=atan(velocity.y,velocity.x);
     scale.x*=1.+length(velocity.xy)*.95;
     tint=mix(vec3(10.,4.,.65),vec3(3.,.2,.01),a);
     alpha*=1.-a*a;
   }
   vec4 v=viewMatrix*vec4(p,1.);
   float c=cos(angle),s=sin(angle);
   coord=position.xy*2.;
   v.xy+=mat2(c,s,-s,c)*(position.xy*scale);
   gl_Position=projectionMatrix*v;
   color=vec4(tint,alpha*smoothstep(.2,1.,-v.z)*(1.-smoothstep(31.,48.,-v.z)));
  }`,
    fragmentShader: `
  varying vec4 color;
  varying vec2 coord;
  varying float kind;
  void main(){
    float r=dot(coord,coord);
    vec4 col=color;
    if(kind<1.5){
      float w=sin(7.*coord.x+sin(6.*coord.y))*cos(9.*coord.y);
      col.a*=pow(max(0.,1.-r),2.)*(.88+.12*w);
    }else if(kind<2.5){
      float edge=abs(coord.y)+pow(abs(coord.x),1.6);
      col.a*=1.-smoothstep(.76,1.,edge);
      col.rgb*=.82+.28*smoothstep(-.08,.05,coord.y);
    }else col.a*=1.-smoothstep(.05,1.,r);
    gl_FragColor=col;
  }`,
  });
  const cloud = new T.Mesh(geo, material);
  cloud.frustumCulled = false;
  scene.add(cloud);
  const nearby: T.Vector3[] = [];
  let next = 0,
    dirty = false,
    quality = 1,
    smoke = 0,
    dust = 0,
    leaves = 0,
    scan = 0,
    lastHit = -1;
  const point = new T.Vector3();
  const rand = Math.random;
  function emit(
    k: Kind,
    p: T.Vector3,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    opacity: number,
  ) {
    origin.setXYZW(next, p.x, p.y, p.z, clock.value);
    motion.setXYZW(next, vx, vy, vz, life);
    style.setXYZW(next, k, size, opacity, rand() * 6.28);
    next = (next + 1) % count;
    dirty = true;
  }
  body.addEventListener(
    "collide",
    ({ contact }: { contact: ContactEquation }) => {
      const force = Math.abs(contact.getImpactVelocityAlongNormal());
      if (force < 4.5 || clock.value - lastHit < 0.22) return;
      lastHit = clock.value;
      const offset = contact.bi === body ? contact.ri : contact.rj;
      point.copy(body.position).add(offset);
      const n = Math.min(42, Math.ceil(force * (quality + 1)));
      for (let i = 0; i < n; i++)
        emit(
          Kind.Spark,
          point,
          (rand() - 0.5) * 8,
          rand() * 3.5,
          (rand() - 0.5) * 8,
          0.17 + rand() * 0.42,
          0.012 + rand() * 0.015,
          1,
        );
    },
  );
  return (dt: number, q: number, model: number, running: boolean) => {
    if (!dt) return;
    quality = q;
    clock.value += dt;
    auto.updateMatrix();
    const rate = [0.35, 0.77, 1][q],
      v = Math.abs(speed),
      dry = 1 - wet.value;
    const slip = braking ? 1 : Math.min(1, Math.abs(steer) * v * 0.28);
    dust +=
      dt * rate * dry * T.MathUtils.smoothstep(v, 1, 7) * (35 + 65 * slip);
    while (dust >= 1) {
      dust--;
      const side = rand() < 0.5 ? -1 : 1;
      point.copy(wheels[side < 0 ? 1 : 2].position);
      point.y -= 0.166;
      const outward = side * (0.3 + rand() * 0.5);
      emit(
        Kind.Dust,
        point,
        outward * auto.matrix.elements[0] + body.velocity.x * 0.12,
        0.12 + rand() * 0.46,
        outward * auto.matrix.elements[2] +
          body.velocity.z * 0.12 +
          (rand() - 0.5) * 0.8,
        0.52 + rand() * 0.58,
        0.55 + rand() * 0.6,
        (0.14 + 0.25 * slip) * dry,
      );
    }
    if (running && model !== 2) {
      smoke += dt * rate * (model === 0 ? 16 : 5);
      while (smoke >= 1) {
        smoke--;
        point
          .set(-0.43, -0.24, 1.4)
          .applyQuaternion(auto.quaternion)
          .add(auto.position);
        emit(
          Kind.Exhaust,
          point,
          (rand() - 0.5) * 0.35 + auto.matrix.elements[8] * 0.6,
          0.22 + rand() * 0.16,
          auto.matrix.elements[10] * 0.75,
          0.74 + rand() * 0.48,
          0.53 + rand() * 0.31,
          model === 0 ? 0.19 : 0.055,
        );
      }
    }
    scan -= dt;
    if (scan <= 0) {
      scan = 0.6;
      nearby.length = 0;
      for (const p of treeCrowns)
        if (p.distanceToSquared(auto.position) < 35 * 35) nearby.push(p);
    }
    if (nearby.length) leaves += dt * rate * (5 + wet.value * 4);
    while (leaves >= 1) {
      leaves--;
      point.copy(nearby[Math.floor(rand() * nearby.length)]);
      point.x += (rand() - 0.5) * 5;
      point.z += (rand() - 0.5) * 5;
      const life = 4 + rand() * 3;
      emit(
        Kind.Leaf,
        point,
        (0.5 + rand() * 1.25) * (1 + wet.value),
        -point.y / life,
        -0.75 + rand() * 0.5,
        life,
        0.11 + rand() * 0.11,
        0.95,
      );
    }
    if (dirty) {
      origin.needsUpdate = motion.needsUpdate = style.needsUpdate = true;
      dirty = false;
    }
  };
}
