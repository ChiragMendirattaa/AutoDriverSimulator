export const colorGrades = ["Neutral", "Cinematic", "Golden", "Cool"] as const;

// Scene-linear grading before ACES. Keep emissive highlights outside the
// midtone contrast curve and preserve the distinction between traffic signals.
export const colorGradeGLSL = `
uniform float lookIndex;
vec3 gradeScene(vec3 rgb,vec2 screen,float sunHeight,float rain){
  rgb=max(rgb,vec3(0.));
  if(lookIndex<.5)return rgb;
  float lum=dot(rgb,vec3(.2126,.7152,.0722));
  float daylight=smoothstep(-.15,.35,sunHeight);
  float dusk=1.-smoothstep(.0,.38,abs(sunHeight));
  float highlights=smoothstep(.13,1.15,lum);
  float shadows=1.-smoothstep(.015,.24,lum);
  float mid=1.-highlights-shadows;
  float chroma=(max(rgb.r,max(rgb.g,rgb.b))-min(rgb.r,min(rgb.g,rgb.b)))/max(.03,lum);
  vec3 low=vec3(.85,1.025,1.16);
  vec3 high=vec3(1.13,1.025,.895);
  float contrast=.105,saturation=1.06,vignette=.37;
  if(lookIndex<1.5){
    high+=vec3(.09,.013,-.085)*dusk;
    high=mix(high,vec3(.93,1.02,1.09),rain*.72);
    saturation-=rain*.12;
  }else if(lookIndex<2.5){
    low=vec3(1.06,.97,.89);
    high=vec3(1.33,1.025,.70);
    saturation=1.11;
    contrast=.07;
    vignette=.31;
  }else{
    low=vec3(.72,1.03,1.31);
    high=vec3(.86,1.01,1.17);
    saturation=.89;
    contrast=.125;
    vignette=.4;
  }
  // Lift shaded areas slightly at night, keeping pure black at zero.
  float lift=(1.-daylight)*shadows*.18;
  float slope=(lum-.18)/(lum+.18);
  vec3 balance=mix(low,high,smoothstep(.015,.52,lum));
  balance=mix(balance,vec3(1.),smoothstep(.8,3.,lum));
  float vibrance=(saturation-1.)*(1.-.8*smoothstep(.65,1.95,chroma));
  vec3 result=mix(vec3(lum),rgb,1.+vibrance)*balance;
  result*=1.+lift+contrast*slope*(1.-highlights)+mid*.035;
  return max(vec3(0.),result*(1.-vignette*dot(screen,screen)));
}
`;
