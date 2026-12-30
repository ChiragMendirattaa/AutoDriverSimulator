import { splashes } from "./splashes";
import * as T from "three";
import { time, wet } from "./effects";
import { trafficLights } from "../world/traffic";
import { auto } from "../vehicle/model";
// Emit in local wheel space. An instanced cloud follows each moving vehicle.
export function tyreSpray(scene: T.Scene) {
  const kick = splashes(scene);
  const geo = new T.InstancedBufferGeometry();
  const seeds = new Float32Array(3 * 96);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const origins = new T.InstancedBufferAttribute(new Float32Array(4 * 45), 4);
  const motion = new T.InstancedBufferAttribute(new Float32Array(4 * 45), 4);
  geo.setAttribute("origin", origins);
  geo.setAttribute("motion", motion);
  const mat = new T.ShaderMaterial({
    uniforms: { clockT: time, rain: wet },
    transparent: true,
    depthWrite: false,
    vertexShader: `
 uniform float clockT,rain;
 attribute vec4 origin,motion;
 varying float alpha;
 void main(){
 float age=fract(position.x+clockT*1.63);
 float side=position.y>.5?1.:-1.;
 vec2 rear=motion.xy;
 float r=origin.w+age*motion.z*.57;
 vec2 pointXZ=origin.xz+rear*r+vec2(rear.y,-rear.x)*side*(motion.w+age*position.z*.63);
 vec4 v=modelViewMatrix*vec4(pointXZ.x,origin.y+.13+sin(age*3.14)*position.y*.51,pointXZ.y,1.);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp((65.+age*290.)/max(1.,-v.z),1.,54.);
 alpha=rain*(1.-age)*.17*smoothstep(1.,9.,motion.z);
 }`,
    fragmentShader: `varying float alpha;
 void main(){float f=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
 gl_FragColor=vec4(.58,.68,.78,alpha*f*f);}`,
  });
  const mist = new T.Points(geo, mat);
  mist.frustumCulled = false;
  scene.add(mist);
  return (speed: number, quality: number) => {
    kick(speed, auto);
    mist.visible = quality > 0 && wet.value > 0.03;
    if (!mist.visible) return;
    let n = 0;
    function emit(o: T.Object3D, v: number, d: number, w: number) {
      if (v < 1 || n >= 45) return;
      const q = o.quaternion;
      origins.setXYZW(n, o.position.x, 0, o.position.z, d);
      motion.setXYZW(
        n++,
        2 * (q.x * q.z + q.w * q.y),
        1 - 2 * (q.x * q.x + q.y * q.y),
        v,
        w,
      );
    }
    emit(auto, speed, 1, 0.56);
    for (const c of trafficLights)
      if (c.o.position.distanceToSquared(auto.position) < 50 * 50)
        emit(c.o, c.pace, c.d * 0.37, c.d > 3 ? 0.77 : 0.42);
    geo.instanceCount = n;
    origins.needsUpdate = motion.needsUpdate = true;
  };
}
