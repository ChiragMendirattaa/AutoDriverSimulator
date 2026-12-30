import * as T from "three";

// Sample material swatches once. Neutral fabric retains the garage paint tint.
const source = new Image();
source.src = import.meta.env.BASE_URL + "delhi-morning.png";
export function swatch(
  x: number,
  y: number,
  w: number,
  h: number,
  cloth = false,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = cloth ? "white" : "#bc9169";
  ctx.fillRect(0, 0, w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  function sample() {
    if (cloth) ctx.filter = "grayscale(1) contrast(155%) brightness(103%)";
    ctx.drawImage(source, x, y, w, h, 0, 0, w, h);
    map.needsUpdate = true;
  }
  if (source.complete && source.naturalWidth) sample();
  else source.addEventListener("load", sample, { once: true });
  return map;
}
