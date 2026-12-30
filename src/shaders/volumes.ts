// March the visible segment of the camera ray in world metres. Three's PCF
// passes store packed depth. Reuse those maps instead of drawing extra views.
export const volumeGLSL = `
#include <packing>
uniform sampler2D nearSun,farSun,headDepth;
uniform mat4 nearSunVP,farSunVP,headVP;
uniform vec3 lampFlux[4],beamOrigin,beamAxis;
uniform float solarPower,headPower,headShadow,moisture;

float visibilityAt(vec3 p){
 vec3 s=(nearSunVP*vec4(p,1.)).xyz;
 if(all(lessThan(abs(s-.5),vec3(.499))))
   return step(s.z-.00012,unpackRGBAToDepth(textureLod(nearSun,s.xy,0.)));
 s=(farSunVP*vec4(p,1.)).xyz;
 if(any(greaterThan(abs(s-.5),vec3(.5))))return 1.;
 return step(s.z-.00016,unpackRGBAToDepth(textureLod(farSun,s.xy,0.)));
}
float beamAt(vec3 p){
 vec3 offset=p-beamOrigin;
 float axial=dot(offset,beamAxis);
 if(axial<.1||axial>24.)return 0.;
 float width=.14+axial*.36;
 vec3 side=offset-axial*beamAxis;
 vec3 right=normalize(cross(beamAxis,vec3(0.,1.,0.))+vec3(.00001,0.,0.));
 side-=right*sign(dot(side,right))*.46;
 float radius=dot(side,side)/(width*width);
 if(radius>1.)return 0.;
 if(headShadow>.5){
   vec4 s=headVP*vec4(p,1.);
   vec3 uv=s.xyz/s.w;
   if(uv.z>0.&&uv.z-.0004>unpackRGBAToDepth(textureLod(headDepth,uv.xy,0.)))return 0.;
 }
 return (1.-smoothstep(.04,1.,radius))*(1.-smoothstep(12.,24.,axial))/(1.+axial*axial*.065);
}
float fixture(vec3 dir,float endDist,vec3 source){
 vec3 delta=source-eye;
 float reach=clamp(source.y*1.35,2.6,10.);
 float t=dot(dir,delta);
 float chord=reach*reach-dot(delta,delta)+t*t;
 if(chord<=0.)return 0.;
 float halfSpan=sqrt(chord);
 float lo=max(0.,t-halfSpan),hi=min(endDist,t+halfSpan);
 if(hi<=lo)return 0.;
 float stepLen=(hi-lo)/8.,sum=0.;
 for(int i=0;i<8;i++){
   vec3 p=dir*(lo+(float(i)+.5)*stepLen)-delta;
   float r2=dot(p,p);
   float cone=smoothstep(.67,.94,-p.y*inversesqrt(.001+r2));
   sum+=(.046+cone)*(1.-smoothstep(.3,1.,r2/(reach*reach)))/(.64+r2);
 }
 return sum*stepLen;
}
vec3 volumeLight(vec3 dir,float endDist){
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 result=vec3(0.);
 if(solarPower>0.||headPower>0.){
   int count=advanced>1.5?20:10;
   float span=min(endDist,solarPower>0.?55.:32.);
   float stride=span/float(count);
   float sky=0.,beam=0.;
   for(int i=0;i<20;i++){
     if(i>=count)break;
     float t=(float(i)+jitter)*stride;
     vec3 p=eye+dir*t;
     if(solarPower>0.)sky+=visibilityAt(p)*exp(-max(p.y,0.)*.08-t*.025);
     if(headPower>0.)beam+=beamAt(p);
   }
   float forwardGlow=pow(max(0.,dot(dir,solar)),6.);
   vec3 tint=mix(vec3(1.,.52,.19),vec3(1.,.90,.71),smoothstep(.02,.8,solar.y));
   result+=tint*sky*stride*(.0024+.014*forwardGlow)*solarPower;
   // Scattered light is strongest looking back toward the headlights.
   float phase=1.-.84*smoothstep(.28,.95,dot(dir,beamAxis));
   result+=vec3(1.,.83,.57)*beam*stride*headPower*phase*(.044+.07*moisture);
 }
 for(int j=0;j<4;j++){
   if(lampFlux[j].r>.001)result+=lampFlux[j]*fixture(dir,endDist,lampPos[j])*(.25+.31*moisture);
 }
 return result;
}
`;
