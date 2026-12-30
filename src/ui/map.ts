import { P, Point, edges, nodes, pumps, nearestRoad } from "../world/roads";
import { pos, people, path, target, navigate, active } from "../gameplay/game";
import { forward } from "../vehicle/physics";
export function drawMap(canvas: HTMLCanvasElement, full: boolean) {
  const c = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height,
    scale = full ? w / 1030 : 1.65;
  const center = full ? P(0, 0) : pos,
    X = (x: number) => (x - center.x) * scale + w / 2,
    Y = (z: number) => (z - center.z) * scale + h / 2;
  c.fillStyle = "#192c39";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#244542";
  c.fillRect(X(-100), Y(-100), 200 * scale, 200 * scale);
  c.fillStyle = "#10576b";
  c.fillRect(0, Y(458), w, h);
  c.fillStyle = "#57b8c1";
  c.fillRect(0, Y(457), w, 2);
  c.lineCap = "round";
  c.lineJoin = "round";
  function stroke(points: Point[], color: string, width: number) {
    c.beginPath();
    points.forEach((p) => c.lineTo(X(p.x), Y(p.z)));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  for (const [color, width] of [
    ["#101f2b", 21],
    ["#526471", 16],
    ["#89959f", 1],
  ] as const)
    nodes.forEach((p, i) =>
      edges[i].forEach((j) => stroke([p, nodes[j]], color, width * scale)),
    );
  for (const x of [110, 330])
    stroke([P(x, -440), P(x, -220)], "#677984", 9 * scale);
  stroke(path, "#25f5bf", 6);
  function dot(p: Point, color: string, r: number) {
    c.beginPath();
    c.arc(X(p.x), Y(p.z), r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = "#13232a";
    c.lineWidth = 3;
    c.stroke();
  }
  c.font = "bold 17px Arial";
  c.textAlign = "center";
  for (const { name, p } of people) {
    dot(p, "#ffd048", 8);
    if (full) {
      const x = Math.min(w - 90, Math.max(90, X(p.x)));
      c.strokeStyle = "#13232a";
      c.lineWidth = 5;
      c.strokeText(name, x, Y(p.z) - 15);
      c.fillStyle = "white";
      c.fillText(name, x, Y(p.z) - 15);
    }
  }
  pumps.forEach((p) => {
    dot(p, "#4bebb2", full ? 15 : 10);
    if (full) {
      c.fillStyle = "#08332c";
      c.fillText("G", X(p.x), Y(p.z) + 6);
    }
  });
  if (target) dot(target, "#23fbb0", 12);
  c.save();
  c.translate(X(pos.x), Y(pos.z));
  c.rotate(Math.atan2(forward.x, -forward.z));
  c.beginPath();
  c.moveTo(0, -20);
  c.lineTo(15, 16);
  c.lineTo(0, 10);
  c.lineTo(-15, 16);
  c.closePath();
  c.fillStyle = "#ffcd38";
  c.strokeStyle = "#11202a";
  c.lineWidth = 5;
  c.stroke();
  c.fill();
  c.restore();
}
export function waypoint(e: MouseEvent, canvas: HTMLCanvasElement) {
  if (active >= 0) return;
  const r = canvas.getBoundingClientRect(),
    p = P(
      ((e.clientX - r.x) / r.width - 0.5) * 1030,
      ((e.clientY - r.y) / r.height - 0.5) * 1030,
    );
  navigate(
    [...pumps, ...people.map((i) => i.p)].find((q) => q.distanceTo(p) < 27) ||
      nearestRoad(p).q,
  );
}
