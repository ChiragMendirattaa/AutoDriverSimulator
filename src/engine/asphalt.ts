import * as T from "three";
// A separate world-scale wear layer keeps the coarse repairs independent of
// the centimetre-scale aggregate, roughness and normal maps.
function pavement() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  let seed = 1114;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = "#c6c6c6";
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 11; i++) {
    c.save();
    c.translate(70 + r() * 880, 115 + r() * 794);
    c.rotate((r() - 0.5) * 0.23);
    const w = 18 + r() * 76,
      h = 48 + r() * 165;
    c.fillStyle = i % 4 ? "#989898" : "#dadada";
    c.strokeStyle = "#747474";
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-w / 2, -h / 2);
    for (let j = 0; j <= 8; j++)
      c.lineTo(-w / 2 + r() * 2, -h / 2 + (j * h) / 8);
    for (let j = 8; j >= 0; j--)
      c.lineTo(w / 2 + r() * 3, -h / 2 + (j * h) / 8);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  function crack(x: number, y: number, a: number, n: number, w: number) {
    const path = new Path2D();
    path.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      a += r() * 0.97 - 0.485;
      x += Math.cos(a) * 6;
      y += Math.sin(a) * 6;
      if (x < 3 || y < 3 || x > 1021 || y > 1021) break;
      path.lineTo(x + r() * 2, y + r() * 2);
      if (w > 1 && r() < 0.093)
        crack(
          x,
          y,
          a + (r() > 0.5 ? 0.94 : -0.94),
          Math.floor(r() * 14 + 5),
          w * 0.57,
        );
    }
    c.lineWidth = w * 3;
    c.strokeStyle = "#56565645";
    c.stroke(path);
    c.lineWidth = w;
    c.strokeStyle = "#414141";
    c.stroke(path);
  }
  for (let i = 0; i < 25; i++)
    crack(
      60 + r() * 904,
      60 + r() * 904,
      r() * 6.28,
      16 + r() * 60,
      1 + r() * 1.54,
    );
  const pixels = c.getImageData(0, 0, 1024, 1024);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const g = (r() - 0.5) * 29 + (r() < 0.014 ? r() * 98 - 47 : 0);
    pixels.data[i] += g;
  }
  c.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
export const roadWear = { value: pavement() };
export const pavementGLSL = `
 vec2 gridRoad=abs(mod(wPos.xz+110.,220.)-110.);
 bool vertical=gridRoad.x<gridRoad.y;
 float across=min(gridRoad.x,gridRoad.y);
 float along=vertical?wPos.z:wPos.x;
 float fadeRoad=1.-smoothstep(34.,90.,length(cameraPosition-wPos));
 float wearTex=texture2D(roadWear,wPos.xz/27.7).r;
 float tread=abs(mod(across+1.75-2.35,3.5)-1.75);
 float rut=(1.-smoothstep(.06,.42,abs(tread-.68)))*(1.-smoothstep(7.,10.,across));
 float shoulder=smoothstep(8.2,10.6,across);
 float dustR=noise2(wPos.xz*.27);
 float streak=noise2(vec2(across*23.,along*.24));
 float wear=mix(1.,wearTex*1.27,fadeRoad)*(1.-rut*(.065+.19*streak));
 vec2 canopyUV = wPos.xz*vec2(.55,.88);
 float canopy = .51*noise2(canopyUV)+.27*noise2(canopyUV*3.3)+.22*noise2(canopyUV*13.);
 float shade = smoothstep(.31,.63,canopy+.16*smoothstep(2.,9.,across));
 // Band-limit subpixel grain so the road stays stable in motion.
 float grainWeight=1.-smoothstep(.45,2.4,length(fwidth(wPos.xz))*115.);
 float grit = fract(52.982*fract(dot(floor(wPos.xz*115.),vec2(.06711,.005837))));
 diffuseColor.rgb*=wear*(.87+.35*dustR+grainWeight*.39*(grit-.5));
 diffuseColor.rgb*=mix(vec3(1.16,1.08,1.),vec3(.74,.75,.81),shade);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.45,1.17,.95),shoulder*dustR);
`;
