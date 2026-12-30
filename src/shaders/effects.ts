import { roadWear, pavementGLSL } from "../engine/asphalt";
import * as T from "three";
import { noiseGLSL } from "./noise";
export const reflection = { value: null as T.Texture | null },
  mirrorVP = { value: new T.Matrix4() },
  reflectivity = { value: 0 };
export const time = { value: 0 },
  wet = { value: 0 },
  sun = { value: new T.Vector3() };
export function surface(m: T.MeshStandardMaterial, tree = false) {
  const original = m.onBeforeCompile.bind(m);
  m.customProgramCacheKey = () => (tree ? "wind" : "rain");
  m.onBeforeCompile = (s, r) => {
    original(s, r);
    Object.assign(s.uniforms, {
      clockT: time,
      rain: wet,
      solar: sun,
      reflection,
      mirrorVP,
      reflectivity,
      roadWear,
    });
    const pre =
      "uniform float clockT,rain,reflectivity;uniform mat4 mirrorVP;uniform sampler2D reflection,roadWear;uniform vec3 solar; varying vec3 wPos;\n";
    s.vertexShader =
      pre +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec4 wp=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 wp=instanceMatrix*wp;
 #endif
 wPos=(modelMatrix*wp).xyz;
 ${tree ? "transformed.x+=sin(clockT*1.6+wPos.z*.6+wPos.x*.43)*.036;" : ""}
 #include <project_vertex>`,
      );
    s.fragmentShader =
      (tree ? "" : noiseGLSL) +
      pre +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          tree
            ? "#include <map_fragment>"
            : "#include <map_fragment>\n" + pavementGLSL,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          tree
            ? "#include <roughnessmap_fragment>"
            : "#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor-rut*.115+(1.-wear)*.32,.08,1.);",
        )
        .replace(
          "#include <opaque_fragment>",
          tree
            ? `
 outgoingLight+=diffuseColor.rgb*.68*pow(max(dot(normalize(wPos-cameraPosition),solar),0.),3.);
 #include <opaque_fragment>`
            : `
 vec2 uvR=wPos.xz;
 float pools=smoothstep(.48,.72,fbm(uvR*vec2(.35,.63))+.1*rut)*rain;
 float depthRoad=sin(uvR.x*1.31+sin(uvR.y*.37)*.9)+cos(uvR.y*1.93+sin(uvR.x*.83))+.46*sin(dot(uvR,vec2(3.3,2.6)));
 pools=max(pools,rain*smoothstep(.87,1.33,depthRoad));
 vec2 cell=floor(uvR*1.9);
 float age=fract(clockT*1.32+hash21(cell));
 vec2 center=.24+.52*vec2(hash21(cell+12.),hash21(cell+21.));
 float ring=length(fract(uvR*1.9)-center);
 float ripple=sin(64.*(ring-age*.35))*(1.-smoothstep(.0,.12,abs(ring-age*.35)))*(1.-age);
 float fr=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
 float daylight=smoothstep(-.16,.31,solar.y);
 vec3 sheen=mix(vec3(.019,.032,.054),vec3(.34,.44,.52),daylight);
 outgoingLight=outgoingLight*(1.-pools*.19)+sheen*(1.+ripple*.28)*pools*(.1+.53*fr);
 if(reflectivity>.001){
 vec4 projected=mirrorVP*vec4(wPos.x,.0,wPos.z,1.);
 vec2 uvMirror=projected.xy/projected.w*.5+.5;
 vec2 warp=vec2(noise2(uvR*19.)-.5,noise2(uvR*vec2(15.,47.))-.5+ripple*.42);
 uvMirror+=warp*vec2(.004,.022)*(1.-.69*pools);
 vec3 reflected=texture2D(reflection,uvMirror).rgb*.44;
 for(int j=1;j<=2;j++){
 vec2 off=vec2(.00042,.0046)*float(j)*(1.-pools*.65);
 reflected+=.14*(texture2D(reflection,uvMirror+off).rgb+texture2D(reflection,uvMirror-off).rgb);
 }
 float mask=smoothstep(0.,.04,min(min(uvMirror.x,1.-uvMirror.x),min(uvMirror.y,1.-uvMirror.y)));
 outgoingLight=mix(outgoingLight,reflected,reflectivity*mask*(.085+.27*pools+.41*fr)*(1.-.29*daylight));
 }
 #include <opaque_fragment>`,
        );
  };
}
export const vertexShader =
  "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
import { colorGradeGLSL } from "./colorGrade";
import { motionGLSL } from "./motion";
import { volumeGLSL } from "./volumes";
import { occlusionGLSL } from "./occlusion";
import { windshieldGLSL } from "./windshield";
export const fragmentShader = `

 uniform sampler2D tDiffuse,depthTex;
 uniform mat4 inverseVP,previousVP;
 uniform vec3 eye,lampPos[4],solar;
 uniform float advanced,shutter;
 varying vec2 vUv;

 ${occlusionGLSL}
 ${windshieldGLSL}
 ${volumeGLSL}
 ${motionGLSL}
 ${colorGradeGLSL}
 void main(){
 vec2 q=vUv-.5;
 vec3 c=texture2D(tDiffuse,vUv).rgb;
 if(advanced>.5){
 float z=texture2D(depthTex,vUv).r;
 vec4 world=inverseVP*vec4(vUv*2.-1.,z*2.-1.,1.);
 world/=world.w;
 vec3 ray=world.xyz-eye;
 float dist=length(ray);
 c=motionFilter(c,world,z,dist);
 if(aoEnabled>.5)c*=contactAO(world.xyz,z,c);
 c+=volumeLight(ray/max(dist,.001),dist);
 }
 if(water>.01 || (advanced>1.5 && cockpitView>.5))c=onGlass(vUv,c);
 c=gradeScene(c,q,solar.y,moisture);
 gl_FragColor=vec4(c,1.);
 }`;
export function beam() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader:
      "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 u;void main(){gl_FragColor=vec4(1.,.87,.56,.09*u.y*u.y);}",
  });
}

