// Builds ../data.js for day 007: the world's 185 One Earth bioregions on a grid of equal-area squares.
// Sources:
//   RESOLVE Ecoregions 2017 (Dinerstein et al. 2017, CC BY 4.0), as the coarse interaction-grid tiles
//   behind ecoregions.appspot.com: each grid cell names the ecoregion under it (zoom 3, 512 cells around
//   the world in Web Mercator). Each ecoregion record carries its biome.
//   One Earth Bioregions 2023 (CC BY-NC 4.0): each bioregion's public page lists its ecoregions by ID.
// The Mercator cells are resampled onto squares of equal area (Equal Earth projection), so every square
// stands for the same amount of land.
// Run: node days/007-bioregions/tools/build.mjs   (re-download: rm -rf days/007-bioregions/raw)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(DIR, "raw");
fs.mkdirSync(path.join(RAW, "oe"), { recursive: true });
const UA = { "User-Agent": "data-vis-day7/0.1 (static chart build)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, file, pause = 0) {
  const f = path.join(RAW, file);
  if (!fs.existsSync(f)) {
    if (pause) await sleep(pause);
    const r = await fetch(url, { headers: UA });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    fs.writeFileSync(f, await r.text());
  }
  return fs.readFileSync(f, "utf8");
}

// ---------- ecoregion grid (UTFGrid tiles) ----------
const Z = 3, N = 2 ** Z, G = 64; // tiles across, grid cells per tile
const eco = new Map(); // ECO_ID -> record
const tiles = [];
for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
  const t = JSON.parse(await get(`https://storage.googleapis.com/teow2016/Ecoregions2017/${Z}/${tx}/${ty}.json`, `z${Z}-${tx}-${ty}.json`));
  const ICE = 9999; // "Rock and Ice" (ice sheets) has ECO_ID 0 in the source; its squares join the nearest bioregion below
  const ids = t.keys.map((k) => (k && t.data[k] ? t.data[k].ECO_ID || ICE : 0));
  for (const k of t.keys) if (k && t.data[k]) { const d = t.data[k]; eco.set(d.ECO_ID || ICE, { name: d.ECO_NAME, biome: d.BIOME_NUM, biomeName: d.BIOME_NAME, realm: d.REALM }); }
  tiles[ty * N + tx] = t.grid.map((row) => [...row].map((ch) => { let c = ch.charCodeAt(0); if (c >= 93) c--; if (c >= 35) c--; return ids[c - 32] || 0; }));
}
const W0 = N * G; // 512
const ecoAt = (lon, lat) => {
  const phi = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  const px = Math.min(W0 - 1, Math.floor(((lon + 180) / 360) * W0));
  const py = Math.min(W0 - 1, Math.max(0, Math.floor(((1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2) * W0)));
  return tiles[Math.floor(py / G) * N + Math.floor(px / G)][py % G][px % G];
};

// ---------- One Earth bioregions ----------
const list = await get("https://www.oneearth.org/bioregion-list/", "oe/list.html");
const pages = [...new Set([...list.matchAll(/href="(\/bioregions\/[a-z0-9-]+-([a-z]{2}\d+)\/)"/g)].map((m) => m[1]))];
if (pages.length !== 185) throw new Error(`${pages.length} bioregion pages, expected 185`);
const text = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " | ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const words = (x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z\ufffd]+/).filter((w) => w.length > 3 && !["forests", "forest", "and", "with"].includes(w) || w === "dry");
const compact = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\ufffd]/g, "");
const bios = [];
const home = new Map(); // ECO_ID -> [bioregion index]
for (const p of pages) {
  const code = p.match(/-([a-z]{2}\d+)\/$/)[1].toUpperCase();
  const t = text(await get("https://www.oneearth.org" + p, `oe/${code}.html`, 400));
  const name = t.match(/\| ([^|]+?) \(([A-Z]{2}\d+)\) \| One Earth/)?.[1]?.trim() || t.match(/^\s*([^|]+?) \(/)[1].trim();
  const sub = t.match(/part of the ([^|.]+?) subrealm/)?.[1]?.trim() || "";
  const n = +(t.match(/([\d,]+)[\s|]+Number of Ecoregions/)?.[1].replace(/,/g, "") || 0);
  // The lists are hand-typed: "(358)", "[53]", "245)", digits broken by invisible spaces, and [1], [2] used
  // as list numbers. A number counts only if the words just before it match that ecoregion's name
  // (all of them for IDs up to 25, which collide with list numbers; two otherwise).
  const clean = t.replace(/[\u200b\u200c\u200d\ufeff]/g, "").replace(/(\d) (?=\d)/g, "$1");
  const ids = [...new Set([...clean.matchAll(/(\d{1,3})\s*[)\]]/g)].filter((m) => {
    const e = eco.get(+m[1]); if (!e) return false;
    const before = words(clean.slice(Math.max(0, m.index - 90), m.index));
    const need = words(e.name).filter((w) => !w.includes("\ufffd"));
    const hit = need.filter((w) => before.includes(w)).length;
    return +m[1] <= 25 ? need.length > 0 && hit === need.length : need.length > 0 && hit >= Math.min(2, need.length); // low IDs collide with list numbers
  }).map((m) => +m[1]))];
  const i = bios.length;
  bios.push({ code, name, sub, n, ids, text: clean, flat: compact(clean) });
  for (const id of ids) home.set(id, [...(home.get(id) || []), i]);
}

// Second pass, for pages that list names without IDs: find each still-unplaced ecoregion's name in a page
// that is short of ecoregions, ignoring spaces, case and accents. The tiles lost their accents (stored as
// U+FFFD), so that character matches any one or two letters, and the page supplies the true spelling.
for (const [id, e] of eco) {
  if (home.has(id)) continue;
  const re = new RegExp(compact(e.name).replace(/\ufffd/g, ".{1,2}"));
  for (const [i, b] of bios.entries()) {
    if (b.ids.length >= b.n || !re.test(b.flat)) continue;
    b.ids.push(id); home.set(id, [...(home.get(id) || []), i]);
  }
  if (e.name.includes("\ufffd")) {
    const raw = bios.map((b) => b.text.match(new RegExp(e.name.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&").replace(/\ufffd/g, "[^\\sa-z]").replace(/\s+/g, "[\\s-]+"), "i"))).find(Boolean);
    e.name = raw ? raw[0] : e.name.replace(/\ufffd/g, "?");
  }
}
if (process.env.DEBUG) for (const c of process.env.DEBUG.split(",")) { const b = bios.find((x) => x.code === c); console.log(c, b.n, b.ids.map((id) => id + " " + eco.get(id)?.name).join("; ")); }
for (const b of bios) delete b.text, delete b.flat;

// ---------- equal-area squares ----------
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
const XMAX = (2 * Math.sqrt(3) * Math.PI) / (3 * A1), YMAX = (() => { const t = Math.PI / 3; return A4 * t ** 9 + A3 * t ** 7 + A2 * t ** 3 + A1 * t; })();
function inverse(x, y) { // Equal Earth, back to longitude and latitude
  let t = y / A1;
  for (let k = 0; k < 20; k++) { const f = A4 * t ** 9 + A3 * t ** 7 + A2 * t ** 3 + A1 * t - y, d = 9 * A4 * t ** 8 + 7 * A3 * t ** 6 + 3 * A2 * t ** 2 + A1; t -= f / d; }
  const lam = (3 * x * (9 * A4 * t ** 8 + 7 * A3 * t ** 6 + 3 * A2 * t ** 2 + A1)) / (2 * Math.sqrt(3) * Math.cos(t));
  if (Math.abs(lam) > Math.PI) return null;
  return [(lam * 180) / Math.PI, (Math.asin(Math.sin(t) / M) * 180) / Math.PI];
}
const W = 400, H = Math.round((W * YMAX) / XMAX), D = (2 * XMAX) / W;
const cells = new Int32Array(W * H).fill(0);
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const ll = inverse(-XMAX + (c + 0.5) * D, YMAX - (r + 0.5) * D);
  if (ll) cells[r * W + c] = ecoAt(...ll);
}
// Bioregion of each cell. Mangroves can belong to several; they take the bioregion most common around them.
const bioOf = new Int32Array(W * H).fill(-1);
const missing = new Map();
for (let i = 0; i < cells.length; i++) { const h = home.get(cells[i]); if (cells[i] && h?.length === 1) bioOf[i] = h[0]; else if (cells[i] && !h && cells[i] !== 9999) missing.set(cells[i], (missing.get(cells[i]) || 0) + 1); }
for (let pass = 0; pass < 6; pass++) for (let i = 0; i < cells.length; i++) {
  if (!cells[i] || bioOf[i] >= 0 || cells[i] === 9999) continue;
  const h = home.get(cells[i]), r = Math.floor(i / W), c = i % W, votes = new Map();
  for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const j = (r + dr) * W + c + dc; if (r + dr >= 0 && r + dr < H && bioOf[j] >= 0 && (!h || h.includes(bioOf[j]))) votes.set(bioOf[j], (votes.get(bioOf[j]) || 0) + 1); }
  if (votes.size) bioOf[i] = [...votes].sort((a, b) => b[1] - a[1])[0][0];
  else if (h && pass === 5) bioOf[i] = h[0];
}
// Ice sheets ("Rock and Ice") have no ecoregion, but One Earth's bioregions still cover them: Continental
// Antarctica is "the entirety of the Antarctic continent" bar the Peninsula, and Greenland is the whole island.
// Each ice square joins the nearest bioregion, spreading inward from the ice-free edges (breadth-first).
{
  let front = [];
  for (let i = 0; i < cells.length; i++) if (cells[i] === 9999 && bioOf[i] < 0) {
    const r = Math.floor(i / W), c = i % W;
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const j = (r + dr) * W + c + dc; if (r + dr >= 0 && r + dr < H && c + dc >= 0 && c + dc < W && cells[j] && cells[j] !== 9999 && bioOf[j] >= 0) { front.push(j); break; } }
  }
  front = [...new Set(front)];
  while (front.length) {
    const next = [];
    for (const i of front) {
      const r = Math.floor(i / W), c = i % W;
      for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const j = (r + dr) * W + c + dc; if (r + dr >= 0 && r + dr < H && c + dc >= 0 && c + dc < W && cells[j] === 9999 && bioOf[j] < 0) { bioOf[j] = bioOf[i]; next.push(j); } }
    }
    front = next;
  }
  // ice islands that touch no other land: nearest bioregion square within 10 squares
  for (let i = 0; i < cells.length; i++) if (cells[i] === 9999 && bioOf[i] < 0) {
    const r = Math.floor(i / W), c = i % W; let best = -1, bd = Infinity;
    for (let dr = -10; dr <= 10; dr++) for (let dc = -10; dc <= 10; dc++) { const j = (r + dr) * W + c + dc, d = dr * dr + dc * dc; if (r + dr >= 0 && r + dr < H && c + dc >= 0 && c + dc < W && bioOf[j] >= 0 && d < bd) { bd = d; best = bioOf[j]; } }
    bioOf[i] = best;
  }
}

// ---------- report ----------
const land = cells.filter(Boolean).length, lost = [...bioOf.keys()].filter((i) => cells[i] && bioOf[i] < 0).length;
const shown = new Set(bioOf.filter((b) => b >= 0));
console.log(`${W}x${H} squares, ${land} land, ${eco.size} ecoregions in tiles, ${bios.length} bioregions, ${shown.size} drawn, ${lost} land squares without a bioregion`);
console.log("ecoregion count mismatches:", bios.filter((b) => b.n && b.n !== b.ids.length).map((b) => `${b.code} ${b.ids.length}/${b.n}`).join(" ") || "none");
console.log("ecoregions not in any bioregion:", [...missing].map(([id, n]) => `${id} ${eco.get(id)?.name} (${n})`).join("; ") || "none");
console.log("in several:", [...home].filter(([, h]) => h.length > 1).map(([id, h]) => `${id} ${eco.get(id)?.biome}:${h.length}`).join(" "));
console.log("bioregions too small to show:", bios.filter((b, i) => !shown.has(i)).map((b) => b.code + " " + b.name).join("; "));

// ---------- write ----------
const ecoIds = [...new Set(cells.filter(Boolean))].sort((a, b) => a - b), ecoIdx = new Map(ecoIds.map((id, i) => [id, i]));
const runs = []; // per row: start column, length, ecoregion index, bioregion index
for (let r = 0; r < H; r++) {
  const row = [];
  for (let c = 0; c < W; c++) { const i = r * W + c; if (!cells[i]) continue; const e = ecoIdx.get(cells[i]), b = bioOf[i]; const last = row.at(-1); if (last && last[0] + last[1] === c && last[2] === e && last[3] === b) last[1]++; else row.push([c, 1, e, b]); }
  runs.push(row.flat());
}
const out = { w: W, h: H, eco: ecoIds.map((id) => { const e = eco.get(id); return [id, e.name, id === 9999 ? 99 : e.biome, e.realm]; }), bio: bios.map((b) => [b.code, b.name, b.sub]), rows: runs };
fs.writeFileSync(path.join(DIR, "data.js"), "// generated by tools/build.mjs — RESOLVE Ecoregions 2017 (CC BY 4.0); One Earth Bioregions 2023 (CC BY-NC 4.0)\n" +
  "// eco: [ECO_ID, name, biome number, realm]; bio: [code, name, subrealm]; rows: per row of squares, runs of [first column, length, eco index, bio index (-1 none)]\n" +
  "window.BIO = " + JSON.stringify(out) + ";\n");
console.log("wrote data.js", (fs.statSync(path.join(DIR, "data.js")).size / 1024).toFixed(0) + " KB");
