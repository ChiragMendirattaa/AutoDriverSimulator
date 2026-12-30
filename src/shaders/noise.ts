export const noiseGLSL = `
float hash21(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 float v=0.,a=.52;
 for(int k=0;k<5;k++){v+=a*noise2(p);p=mat2(1.66,1.18,-1.18,1.66)*p+4.3;a*=.5;}
 return v;
}`;
