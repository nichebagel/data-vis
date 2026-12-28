// Builds ../data.js from ../raw (run fetch.sh first; needs pdftotext).
// Pay is BLS QCEW average annual pay per job, all industries and owners, counted where the job is.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const DAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), raw = (f) => path.join(DAY, "raw", f), read = (f) => fs.readFileSync(raw(f), "utf8").replace(/^\uFEFF/, "");
const YEARS = Array.from({ length: 12 }, (_, i) => 2014 + i), DOT = 10000, TOP = 20;
const csv = (t) => t.trim().split(/\r?\n/).map((l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]));
const key = (s) => s.toUpperCase().replace(/[^A-Z]/g, "");

const name = {}, byKey = {};
for (const [id, t] of csv(read("areas.csv"))) if (/^48\d{3}$/.test(id) && /County, Texas/.test(t)) { name[id] = t.split(" County")[0]; byKey[key(name[id])] = id; }
const ids = Object.keys(name).sort();

// crude plus condensate, barrels in September 2026, as a daily rate
const oil = {};
for (const l of execFileSync("pdftotext", ["-layout", raw("oil.pdf"), "-"], { encoding: "utf8" }).split("\n")) {
  const m = l.match(/^\s*([A-Z][A-Z .'-]+?)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$/), n = (s) => +s.replace(/,/g, "");
  if (m && byKey[key(m[1])]) oil[byKey[key(m[1])]] = (n(m[3]) + n(m[4])) / 30;
}

const pay = {}, jobs = {}, wages = {}, state = [], hidden = [];
for (const y of YEARS) {
  const [h, ...rows] = csv(read(`qcew-${y}-a.csv`)), c = (k) => h.indexOf(k);
  for (const r of rows) {
    if (r[c("own_code")] !== "0") continue;
    const id = r[0], p = +r[c("avg_annual_pay")];
    if (id === "48000") state.push(p);
    if (!name[id]) continue;
    if (r[c("disclosure_code")] || !p) { hidden.push(`${name[id]} ${y}`); continue; }
    (pay[id] ??= {})[y] = p; (jobs[id] ??= {})[y] = +r[c("annual_avg_emplvl")]; (wages[id] ??= {})[y] = +r[c("total_annual_wages")];
  }
}
const income = {};
for (let b = 0; b < 22; b++) { const [h, ...rows] = csv(read(`income-${b}.csv`)), last = rows.find((r) => r[0].startsWith("2025")); h.forEach((k, i) => { if (i) income[k.slice(4)] = +last[i]; }); }
const wti = csv(read("wti.csv")).slice(1).filter((r) => r[1]).map((r) => +(+r[1]).toFixed(2));

const top = new Set([...ids].sort((a, b) => (oil[b] || 0) - (oil[a] || 0)).slice(0, TOP));
const avg = (test, y) => { const s = ids.filter((i) => test(i) && pay[i]?.[y]); return Math.round(s.reduce((a, i) => a + wages[i][y], 0) / s.reduce((a, i) => a + jobs[i][y], 0)); };
const total = (test, y) => ids.filter((i) => test(i) && jobs[i]?.[y]).reduce((a, i) => a + jobs[i][y], 0);

// shapes: TopoJSON to Albers equal-area, scaled to 1000 wide
const topo = JSON.parse(read("counties.json")), { scale: S, translate: T } = topo.transform, R = Math.PI / 180;
const arcs = topo.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * S[0] + T[0], (y += dy) * S[1] + T[1]]); });
const n = (Math.sin(27.5 * R) + Math.sin(35 * R)) / 2, C = Math.cos(27.5 * R) ** 2 + 2 * n * Math.sin(27.5 * R), rho = (la) => Math.sqrt(C - 2 * n * Math.sin(la * R)) / n;
const albers = ([lo, la]) => { const th = n * (lo + 99.5) * R; return [rho(la) * Math.sin(th), rho(la) * Math.cos(th)]; };
const ring = (as) => as.flatMap((a, i) => { const p = a < 0 ? [...arcs[~a]].reverse() : arcs[a]; return i ? p.slice(1) : p; });
const geo = {};
for (const g of topo.objects.counties.geometries) if (name[g.id]) geo[g.id] = (g.type === "Polygon" ? [g.arcs] : g.arcs).flatMap((p) => p.map((r) => ring(r).map(albers)));
const all = Object.values(geo).flat(2), x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1])), k = 1000 / (x1 - x0);
for (const id in geo) geo[id] = geo[id].map((r) => r.map(([x, y]) => [+((x - x0) * k).toFixed(1), +((y - y0) * k).toFixed(1)]));

// one dot per 10,000 barrels a day, spread evenly inside the county (best of many random tries, seeded)
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const inside = (rs, x, y) => { let c = false; for (const r of rs) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const edge = (rs, x, y) => { let m = 1e9; for (const r of rs) for (let i = 1; i < r.length; i++) { const [a, b] = r[i - 1], [c, d] = r[i], L = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / L)); m = Math.min(m, Math.hypot(x - a - t * (c - a), y - b - t * (d - b))); } return m; };
const dots = (rs, count) => {
  const ps = rs.flat(), bx = [Math.min(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))], out = [];
  while (out.length < count) {
    let best = null, bd = -1;
    for (let t = 0; t < 400; t++) { const x = bx[0] + rnd() * (bx[2] - bx[0]), y = bx[1] + rnd() * (bx[3] - bx[1]); if (!inside(rs, x, y)) continue; const d = Math.min(edge(rs, x, y) * 1.6, ...out.map((o) => Math.hypot(o[0] - x, o[1] - y))); if (d > bd) { bd = d; best = [+x.toFixed(1), +y.toFixed(1)]; } }
    out.push(best);
  }
  return out;
};
const counties = ids.map((id) => ({ id, name: name[id], oil: Math.round(oil[id] || 0), top: top.has(id) ? 1 : 0, income: income[id], jobs: jobs[id]?.[2025] ?? null, pay: YEARS.map((y) => pay[id]?.[y] ?? null),
  d: geo[id].map((r) => "M" + r.slice(0, -1).map((p) => p.join(" ")).join("L") + "z").join(""), dots: dots(geo[id], Math.round((oil[id] || 0) / DOT)) }));
const out = { years: YEARS, h: Math.ceil((y1 - y0) * k), dot: DOT, wti, state, topPay: YEARS.map((y) => avg((i) => top.has(i), y)), restPay: YEARS.map((y) => avg((i) => !top.has(i), y)), topJobs: YEARS.map((y) => total((i) => top.has(i), y)), restJobs: YEARS.map((y) => total((i) => !top.has(i), y)), counties };
fs.writeFileSync(path.join(DAY, "data.js"), `// Built by tools/build.mjs from BLS, Railroad Commission of Texas, BEA (via FRED) and Census data.\nwindow.PAY = ${JSON.stringify(out)};\n`);
console.log(counties.length, "counties;", hidden.length, "hidden:", hidden.slice(0, 8).join(", "), "| dots", counties.reduce((a, c) => a + c.dots.length, 0), "| top 20 share of oil", (100 * counties.filter((c) => c.top).reduce((a, c) => a + c.oil, 0) / counties.reduce((a, c) => a + c.oil, 0)).toFixed(0) + "%");
const gap = out.topPay.map((v, i) => v / out.restPay[i] - 1); console.log("gap %", gap.map((g) => (g * 100).toFixed(1)).join(" ")); console.log("state", state.join(" "), "h", out.h);
const q = (y) => counties.map((c) => c.pay[y] / state[y]).sort((a, b) => a - b); for (const y of [0, 2, 11]) console.log(YEARS[y], "pay vs state, quantiles", [0, .1, .25, .5, .75, .9, .95, 1].map((p) => q(y)[Math.round(p * 253)].toFixed(2)).join(" "));
const m = (a) => a.reduce((x, y) => x + y) / a.length, mw = m(wti), mg = m(gap); console.log("corr price/gap", (wti.reduce((s, w, i) => s + (w - mw) * (gap[i] - mg), 0) / Math.sqrt(wti.reduce((s, w) => s + (w - mw) ** 2, 0) * gap.reduce((s, g) => s + (g - mg) ** 2, 0))).toFixed(2));
