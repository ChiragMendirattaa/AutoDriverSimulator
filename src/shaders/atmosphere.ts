import * as T from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { time, wet, sun } from "./effects";
import { noiseGLSL } from "./noise";
export const lightning = { value: 0 };
export function atmosphere(renderer: T.WebGLRenderer, scene: T.Scene) {
  const sky = new Sky();
  const m = sky.material;
  m.uniforms.panorama = { value: null };
  m.uniforms.hdrBlend = { value: 0 };
  let ready = false;
  new HDRLoader().load(
    import.meta.env.BASE_URL + "daylight.hdr",
    (map) => {
      map.wrapS = T.RepeatWrapping;
      map.generateMipmaps = true;
      map.minFilter = T.LinearMipmapLinearFilter;
      m.uniforms.panorama.value = map;
      ready = true;
    },
    undefined,
    () =>
      console.warn("HDR panorama unavailable, using atmospheric scattering"),
  );
  m.uniforms.flash = lightning;
  m.uniforms.rain = wet;
  m.uniforms.clockT = time;
  m.uniforms.rayleigh.value = 2.4;
  m.uniforms.mieCoefficient.value = 0.005;
  m.fragmentShader =
    noiseGLSL +
    "uniform sampler2D panorama; uniform float clockT,rain,flash,hdrBlend;\n" +
    m.fragmentShader.replace(
      "gl_FragColor = vec4( retColor, 1.0 );",
      `
 float h=max(direction.y,0.);
 vec2 p=direction.xz/(.16+h)*vec2(1.25,2.4)+vec2(clockT*.008,0.);
 float f=fbm(p);
 float shelf=fbm(p*2.13-vec2(clockT*.062,clockT*.021));
 f=mix(f,.67*f+.42*shelf,rain);
 float clouds=smoothstep(.47-.22*rain,.74-.13*rain,f)*smoothstep(.0,.115,h);
 float elev=vSunDirection.y;
 float daylight=smoothstep(-.19,.19,elev);
 float dusk=1.-smoothstep(.01,.35,abs(elev));
 float forwardGlow=pow(max(cosTheta,0.),8.);
 vec3 cloudColor=mix(vec3(.92,1.02,1.12),vec3(1.6,.57,.22),dusk)*(.7+forwardGlow*.75+.35*f);
 vec3 skyBase=mix(vec3(.008,.015,.045),retColor*.79,daylight);
 // Sky.js provides longitude and polar angle. HDRLoader flips the vertical axis.
 vec2 panoUV=vec2(uv.x+.154+clockT*.00029,1.-uv.y);
 vec3 photo=texture2D(panorama,panoUV).rgb;
 // Suppress the photographed solar disk so the directional light owns the sun.
 photo*=min(1.,2.8/max(.001,max(photo.r,max(photo.g,photo.b))));
 float horizon=exp(-h*10.);
 vec3 litSky=photo*vec3(1.42,1.48,1.5);
 litSky=mix(litSky,vec3(1.48,1.24,1.05),horizon*.77);
 litSky*=mix(vec3(1.),vec3(1.22,.57,.34),dusk);
 vec3 nightSky=vec3(.005,.01,.033)+photo*vec3(.021,.038,.074);
 skyBase=mix(skyBase,mix(nightSky,litSky,daylight),hdrBlend);
 skyBase+=vec3(1.9,.44,.08)*dusk*exp(-h*4.)*(.16+forwardGlow);
 skyBase+=vec3(12.,6.,2.)*smoothstep(.99968,.99977,cosTheta)*smoothstep(-.04,.015,elev);
 skyBase=mix(skyBase,cloudColor*(.035+daylight*.95),clouds*.92*mix(1.,rain,hdrBlend));
 skyBase=mix(skyBase,vec3(.34,.42,.53)*(.08+daylight)*(.8+f*.6),rain*.82);
 skyBase*=1.-rain*.63*smoothstep(.36,.74,shelf);
 skyBase+=flash*vec3(.49,.63,.9)*(.26+shelf)*(.37+max(0.,direction.z*.5-direction.x*.6));
 skyBase=mix(vec3(.09,.084,.075)*(.13+daylight),skyBase,smoothstep(-.2,.0,direction.y));
 gl_FragColor=vec4(min(skyBase,vec3(35.)),1.);`,
    );
  scene.add(sky);
  // Capture the sky in linear HDR. Three prefilters the cubemap for rough reflections.
  const capture = new T.Scene(),
    dome = new T.Mesh(sky.geometry, m);
  dome.scale.setScalar(12);
  capture.add(dome);
  const hdr = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType });
  const probe = new T.CubeCamera(0.1, 50, hdr);
  scene.environment = hdr.texture;
  let last = -100;
  return (camera: T.PerspectiveCamera, hour: number) => {
    sky.scale.setScalar(camera.far * 0.7);
    sky.position.copy(camera.position);
    m.uniforms.sunPosition.value.copy(sun.value);
    m.uniforms.turbidity.value = 4 + wet.value * 12;
    m.uniforms.hdrBlend.value = ready ? 1 : 0;
    const stamp =
      (ready ? 1000 : 0) +
      Math.floor(hour * 6) +
      Math.round(wet.value * 3) * 200;
    if (stamp !== last) {
      probe.update(renderer, capture);
      last = stamp;
    }
  };
}

export function particles(scene: T.Scene) {
  const geo = new T.BufferGeometry(),
    positions = new Float32Array(900 * 3);
  for (let i = 0; i < positions.length; i++) positions[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  const mat = new T.ShaderMaterial({
    uniforms: { clockT: time, solar: sun, rain: wet },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
 uniform float clockT,rain;
 varying float alpha;
 void main(){
 vec3 extent=vec3(40.,12.,40.);
 vec3 drift=vec3(.4*clockT,sin(position.z*500.+clockT*.7)*.4-clockT*.035,clockT*.13);
 vec3 local=mod(position*extent+drift-cameraPosition,extent)-extent*.5;
 vec4 view=viewMatrix*vec4(cameraPosition+local,1.);
 gl_Position=projectionMatrix*view;
 gl_PointSize=clamp(23./max(-view.z,1.),1.,4.);
 alpha=(1.-smoothstep(9.,19.,length(local)))*smoothstep(.5,3.,-view.z)*(.32-.26*rain);
 }`,
    fragmentShader: `
 uniform vec3 solar;varying float alpha;
 void main(){
 float falloff=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
 gl_FragColor=vec4(mix(vec3(.34,.53,.8),vec3(1.4,1.12,.69),smoothstep(-.1,.24,solar.y)),alpha*falloff);
 }`,
  });
  const dust = new T.Points(geo, mat);
  dust.frustumCulled = false;
  scene.add(dust);
  return dust;
}
