// Project screen rays onto the actual pane, in metres. Each bead records
// whether the wiper crossed its location after it appeared.
export const windshieldGLSL = `
uniform sampler2D wipeHistory;uniform float water,elapsed,aspect,cockpitView;
float randomDrop(vec2 p){
 vec3 a=fract(p.xyx*vec3(.131,.105,.147));
 a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);
}
vec3 beads(vec2 p,float scale,float sinceWipe){
 vec2 id=floor(p*scale);
 float r=randomDrop(id);
 float rate=.17+.43*r;
 float age=fract(elapsed*rate+randomDrop(id+3.2));
 float life=smoothstep(.0,.09,age)*(1.-smoothstep(.74,1.,age));
 float slide=smoothstep(.3,.96,age)*.38*step(.73,r);
 vec2 center=.22+.56*vec2(randomDrop(id+2.6),randomDrop(id+7.8));
 center.y+=.28*step(.73,r)-slide;
 vec2 delta=fract(p*scale)-center;
 float radius=(.087+.183*r)*life*water;
 if(age>sinceWipe*rate*2.2||radius<.006||r<.27)return vec3(0.);
 vec2 normal=delta/vec2(radius,radius*(1.+slide));
 normal.x+=.12*normal.y*normal.y;
 float l=length(normal);
 float mask=1.-smoothstep(.83,1.1,l);
 return vec3(normal*mask,mask);
}
vec3 onGlass(vec2 uv,vec3 background){
 vec2 image=(uv*2.-1.)*vec2(aspect,1.)*.900404;
 vec3 ray=vec3(image.x,.975897*image.y-.21823,-.21823*image.y-.975897);
 float distanceToGlass=-1.0503/dot(ray,vec3(0.,-.228,.974));
 vec2 p=vec2(.0,.94)+ray.xy*distanceToGlass;
 if(advanced>.5&&texture2D(depthTex,uv).r<1.-.06/distanceToGlass)return background;
 if(abs(p.x)>.64||p.y<.589||p.y>1.145)return background;
 if(advanced>1.5){
   vec2 bend=vec2(p.x,p.y-.85)*.002;
   background+=.3*(textureLod(tDiffuse,uv+bend,0.).rgb-textureLod(tDiffuse,uv,0.).rgb);
 }
 if(water<.01)return background;
 vec2 w=(p-vec2(.05,.596))*vec2(1.,1.027);
 float angle=atan(-w.x,w.y);
 float elapsedWipe=8.;
 if(length(w)>.239&&length(w)<.547&&abs(angle)<1.31){
 elapsedWipe=max(0.,elapsed-texture2D(wipeHistory,vec2(angle/2.62+.5,.5)).r);
 }
 vec3 drop=beads(p,24.,elapsedWipe)+beads(p+vec2(.234,.343),49.,elapsedWipe);
 if(drop.z<.001)return background;
 vec2 n=drop.xy;
 vec3 refractColor=textureLod(tDiffuse,uv-n*vec2(.009,.016),0.).rgb;
 float edge=dot(n,n);
 float sparkle=pow(max(0.,1.-length(n-vec2(-.28,.48))),9.);
 vec3 tint=refractColor*(.96-.78*edge)+vec3(.85,.92,1.)*(sparkle*1.55+.24*max(0.,-n.y)+.04*edge);
 return mix(background,tint,min(drop.z,1.));
}
`;
