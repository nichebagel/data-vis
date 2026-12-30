// Builds ../coast.js: Cuba, Florida and their neighbours as one small outline, from Natural Earth 1:10m (public domain).
//   raw/ne_10m_countries.geojson   ne_10m_admin_0_countries_lakes.geojson from github.com/nvkelso/natural-earth-vector
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const DAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = JSON.parse(fs.readFileSync(path.join(DAY, "raw/ne_10m_countries.geojson")));
const BOX = [-85.3, 19.6, -73.9, 28], KX = Math.cos((23.5 * Math.PI) / 180), STEP = 0.035;
const rings = [];
for (const f of src.features) {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const [r] of polys) if (r.some(([x, y]) => x > BOX[0] && x < BOX[2] && y > BOX[1] && y < BOX[3])) rings.push([f.properties.ADM0_A3, r]);
}
// Great-circle miles from Key West to the nearest point of Cuba's coast
const rad = Math.PI / 180, miles = ([a, b], [c, d]) => 3958.8 * 2 * Math.asin(Math.sqrt(Math.sin(((d - b) * rad) / 2) ** 2 + Math.cos(b * rad) * Math.cos(d * rad) * Math.sin(((c - a) * rad) / 2) ** 2));
const KEY = [-81.78, 24.545], near = rings.filter((r) => r[0] === "CUB").flatMap((r) => r[1]).map((p) => [miles(KEY, p), p]).sort((a, b) => a[0] - b[0])[0];
console.log("Key West to Cuba:", near);
const px = ([x, y]) => [(x - BOX[0]) * KX * 20, (BOX[3] - y) * 20], fmt = (p) => px(p).map((v) => v.toFixed(1)).join(" ");
let d = "";
for (const [, r] of rings) {
  let pen = false, last = null;
  for (const p of r) {
    const inside = p[0] > BOX[0] && p[0] < BOX[2] && p[1] > BOX[1] && p[1] < BOX[3];
    if (!inside) { pen = false; last = null; continue; }
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < STEP) continue;
    d += (pen ? "L" : "M") + fmt(p); pen = true; last = p;
  }
}
const out = { w: +((BOX[2] - BOX[0]) * KX * 20).toFixed(1), h: (BOX[3] - BOX[1]) * 20, key: px(KEY), cuba: px(near[1]), gtmo: px([-75.14, 19.93]), miles: Math.round(near[0]), d };
fs.writeFileSync(path.join(DAY, "coast.js"), `// Built by tools/coast.mjs from Natural Earth 1:10m (public domain).\nwindow.COAST = ${JSON.stringify(out)};\n`);
console.log(d.length, "bytes");
