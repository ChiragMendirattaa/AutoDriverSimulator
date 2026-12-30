/** Sample along camera motion, with a smaller shutter for near-field controls.
 * The HUD is drawn in HTML after this pass.
 */
export const motionGLSL = `
uniform mat4 worldToAuto;
uniform float farRatio;
vec3 motionFilter(vec3 color, vec4 world, float depth, float dist) {
  vec4 previous = previousVP * world;
  vec2 size = vec2(textureSize(tDiffuse,0));
  vec2 travel = vec2(0.);
  if(shutter>0. && previous.w>.001) {
    vec3 local = abs((worldToAuto*world).xyz-vec3(0.,.55,0.));
    // Keep the player, wheels and mirrors sharp even on tight bends.
    float outside = max(max(local.x-1.14,local.y-1.16),local.z-1.56);
    float amount = smoothstep(0.,.15,outside)*smoothstep(1.35,2.7,dist);
    travel=(vUv-(previous.xy/previous.w*.5+.5))*size*shutter*amount;
    float limit=advanced>1.5?32.:22.;
    travel*=min(1.,limit/max(.001,length(travel)));
  }
  float defocus=advanced>1.5?smoothstep(75.,270.,dist)*.00085:0.;
  float pixels=length(travel);
  if(pixels<.65 && defocus<.0001)return color;
  int pairs=advanced>1.5?6:4;
  if(pixels<5.)pairs=3;
  float total=1.;
  vec3 sum=color;
  // Reciprocal camera depth is affine in the hardware depth buffer.
  float invDepth=1.-depth*(1.-farRatio);
  for(int i=1;i<=6;i++){
    if(i>pairs)break;
    float t=float(i)/float(pairs);
    float phi=float(i)*2.4;
    vec2 offset=.5*t*travel/size+vec2(cos(phi),sin(phi))*defocus;
    for(int side=-1;side<=1;side+=2){
      vec2 uv=vUv+offset*float(side);
      float sampleDepth=1.-textureLod(depthTex,uv,0.).r*(1.-farRatio);
      float edge=abs(sampleDepth-invDepth)/max(invDepth,.000001);
      float w=(1.-smoothstep(.07,.23,edge))*(1.-.46*t*t);
      sum+=textureLod(tDiffuse,uv,0.).rgb*w;
      total+=w;
    }
  }
  return sum/total;
}
`;
