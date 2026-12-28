// Builds ../data.js: one outline per standard UTC offset, from timezone-boundary-builder's "now" file.
//   raw/tz/combined-now.json   unzipped timezones-now.geojson.zip, release 2026f
//   MAPSHAPER=/path/to/node_modules/.bin/mapshaper node --max-old-space-size=8000 tools/build.mjs
// Each area's offset comes from this machine's tz database (offsets.py), which must be as recent as the borders.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), RAW = path.join(DAY, "raw");
const src = JSON.parse(fs.readFileSync(path.join(RAW, "tz/combined-now.json")));
const offs = JSON.parse(execFileSync("python3", [path.join(DAY, "tools/offsets.py")], { input: JSON.stringify(src.features.map((f) => f.properties.tzid)) }));
const polys = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

// Unroll the date line by the clock: hours far ahead sit east (0 to 360), hours far behind sit west, so
// Chukotka, Fiji and the Aleutians aren't cut in two at 180 degrees. Then project: a plain cylinder with x = 0.8 lon.
const KX = 0.8, parts = [];
for (const f of src.features) {
  const off = offs[f.properties.tzid][0];
  for (const p of polys(f.geometry)) {
    const cx = p[0].reduce((a, q) => a + q[0], 0) / p[0].length;
    const shift = cx < 0 && off >= 600 ? 360 : cx > 0 && off <= -540 ? -360 : 0;
    parts.push({ type: "Feature", properties: { off }, geometry: { type: "Polygon", coordinates: p.map((r) => r.map(([x, y]) => [(x + shift) * KX, y])) } });
  }
}
fs.writeFileSync(path.join(RAW, "parts.json"), JSON.stringify({ type: "FeatureCollection", features: parts }));
execFileSync("node", ["--max-old-space-size=8000", process.env.MAPSHAPER || "mapshaper", path.join(RAW, "parts.json"), "snap", "snap-interval=0.0005",
  "-clip", "bbox=-200,-60,200,84", "-dissolve", "off", "allow-overlaps", "-simplify", "planar", "interval=0.07", "keep-shapes", "-clean", "allow-overlaps", // Xinjiang keeps two clocks, so +6 and +8 overlap there
 
  "-o", path.join(RAW, "zones.json"), "precision=0.01"], { stdio: "inherit" });

// Share of each zone's surface inside its own 15-degree slice of longitude (sphere areas, coastal waters included).
const clip = (r, x, keepRight) => {
  const out = [], inside = (p) => (keepRight ? p[0] >= x : p[0] <= x);
  r.forEach((b, i) => {
    const a = r[(i + r.length - 1) % r.length];
    if (inside(a) !== inside(b)) { const t = (x - a[0]) / (b[0] - a[0]); out.push([x, a[1] + t * (b[1] - a[1])]); }
    if (inside(b)) out.push(b);
  });
  return out;
};
const area = (r) => { let s = 0; r.forEach((b, i) => { const a = r[(i + r.length - 1) % r.length]; s += (b[0] - a[0]) * (Math.sin((a[1] * Math.PI) / 180) + Math.sin((b[1] * Math.PI) / 180)); }); return Math.abs(s / 2); };
const sum = (ps, f) => ps.reduce((a, p) => a + f(p[0]) - p.slice(1).reduce((c, h) => c + f(h), 0), 0);

const out = JSON.parse(fs.readFileSync(path.join(RAW, "zones.json"))).features.map((f) => {
  const off = f.properties.off, ps = polys(f.geometry), mid = (off / 60) * 15 * KX, h = 7.5 * KX;
  const own = sum(ps, (r) => { const c = clip(clip(r, mid - h, true), mid + h, false); return c.length ? area(c) : 0; }) / sum(ps, area);
  const all = ps.flatMap((p) => p[0]), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const n = (v) => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, "$1.");
  const d = ps.flat().map((r) => { // relative line segments, y down
    let [px, py] = r[0], s = `M${n(px)} ${n(-py)}l`;
    s += r.slice(1, -1).map(([x, y]) => { const q = `${n(x - px)} ${n(py - y)}`; px += Math.round((x - px) * 100) / 100; py -= Math.round((py - y) * 100) / 100; return q; }).join(" ");
    return s + "z";
  }).join("");
  return { off, own: +own.toFixed(3), box: [Math.min(...xs), -Math.max(...ys), Math.max(...xs), -Math.min(...ys)].map((v) => +v.toFixed(2)), n: all.length, d };
}).sort((a, b) => a.off - b.off);
for (const z of out) console.log(z.off / 60, `${z.n} pts`, `own ${(z.own * 100).toFixed(0)}%`, z.box.join(" "));
console.log(out.length, "offsets,", out.reduce((a, z) => a + z.n, 0), "points");
out.forEach((z) => delete z.n);
fs.writeFileSync(path.join(DAY, "data.js"), `// Built by tools/build.mjs. Borders: timezone-boundary-builder 2026f, from OpenStreetMap (ODbL).\nwindow.ZONES = ${JSON.stringify({ kx: KX, zones: out })};\n`);
