// Reconstruct nearby surfaces from the main pass, including alpha-tested foliage.
// World-space falloff prevents distant background pixels from outlining the auto.
export const occlusionGLSL = `
uniform float aoEnabled, aoFocal;
float contactAO(vec3 center, float depth, vec3 rgb){
  vec3 dx=dFdx(center),dy=dFdy(center);
  vec3 n=cross(dx,dy);
  float d=length(center-eye);
  if(depth>=.999999 || d>62. || dot(n,n)<1.e-14) return 1.;
  n=normalize(n);
  vec2 size=vec2(textureSize(depthTex,0));
  float radius=clamp(.16+d*.046,.19,1.35);
  float pixels=clamp(radius*aoFocal*size.y/max(.1,d),2.,48.);
  float bias=.003+d*.00072;
  int count=advanced>1.5?16:8;
  // Interleaved directions keep the kernel fixed between frames.
  float phase=mod(gl_FragCoord.x,2.)+2.*mod(gl_FragCoord.y,2.);
  vec2 axis=vec2(cos(phase*1.571),sin(phase*1.571));
  float sum=0.;
  for(int i=0;i<16;i++){
    if(i>=count) break;
    float r=(float(i)+.65)/float(count);
    vec2 offset=round(axis*max(1.,pixels*r));
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
    vec2 uv=vUv+offset/size;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))continue;
    float z=textureLod(depthTex,uv,0.).r;
    vec4 samplePoint=inverseVP*vec4(uv*2.-1.,z*2.-1.,1.);
    vec3 delta=samplePoint.xyz/samplePoint.w-center;
    float len=length(delta);
    float facing=max(0.,(dot(n,delta)-bias)/max(.0001,len)-.045);
    sum+=facing*(1.-smoothstep(radius*.35,radius,len));
  }
  float fade=(1.-smoothstep(32.,62.,d))*(1.-smoothstep(.65,1.6,max(rgb.r,max(rgb.g,rgb.b))));
  return 1.-fade*min(.52,2.25*sum/float(count));
}
`;
