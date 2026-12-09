// Builds ../data.js for day 004 from Wikidata (genres, artists) and Wikimedia
// pageviews (popularity). No keys needed. Run: node days/004-genre-tree/tools/build.mjs
// Caches raw responses in ../raw/ so re-runs are fast; delete it to refresh.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(DIR, "raw");
fs.mkdirSync(RAW, { recursive: true });
const UA = { "User-Agent": "data-vis-day4/0.1 (static chart build)" };
const PER_SUB = 4; // artists shown under each subgenre
const CANDIDATES = 14; // per subgenre, by Wikipedia language count
const MONTHS = ["20251201", "20261130"]; // pageview window (12 full months)

// Hand-picked tree: family -> subgenres (Wikidata IDs).
const TREE = [
  ["Q11399", "Rock", { Q11366: "Alternative rock", Q83270: "Hard rock", Q49451: "Progressive rock", Q206159: "Psychedelic rock", Q183504: "Indie rock", Q11365: "Grunge" }],
  ["Q38848", "Metal", { Q483352: "Thrash metal", Q483251: "Death metal", Q132438: "Black metal", Q263734: "Nu metal", Q188539: "Glam metal", Q186170: "Doom metal" }],
  ["Q3071", "Punk", { Q10922: "Hardcore punk", Q487914: "Pop-punk", Q598929: "Post-punk", Q10926: "Emo" }],
  ["Q37073", "Pop", { Q211756: "Dance-pop", Q1298934: "Synth-pop", Q842324: "Indie pop", Q739138: "Teen pop", Q213665: "K-pop", Q188450: "Electropop" }],
  ["Q11401", "Hip-hop", { Q753679: "Gangsta rap", Q2913982: "Trap", Q438503: "Alternative hip-hop", Q2572585: "Pop rap", Q966564: "Hardcore hip-hop" }],
  ["Q45981", "R&B & Soul", { Q131272: "Soul", Q850412: "Contemporary R&B", Q164444: "Funk", Q268253: "Neo soul", Q58339: "Disco" }],
  ["Q9778", "Electronic", { Q20502: "House", Q170611: "Techno", Q188994: "Drum and bass", Q205560: "Trip hop", Q193207: "Ambient", Q20474: "Dubstep", Q851213: "EDM" }],
  ["Q8341", "Jazz", { Q105513: "Bebop", Q203775: "Swing", Q327547: "Cool jazz", Q105527: "Jazz fusion", Q181010: "Hard bop", Q211781: "Free jazz" }],
  ["Q9759", "Blues", { Q1071873: "Chicago blues", Q1127539: "Delta blues", Q640097: "Electric blues", Q193355: "Blues rock" }],
  ["Q83440", "Country", { Q2280497: "Country pop", Q213714: "Bluegrass", Q964658: "Outlaw country", Q438476: "Alt-country", Q1627155: "Honky-tonk" }],
  ["Q43343", "Folk", { Q186472: "Folk rock", Q1317816: "Indie folk", Q106298881: "Contemporary folk" }],
  ["Q9794", "Reggae & Ska", { Q1299260: "Roots reggae", Q54365: "Ska", Q474027: "Dancehall", Q212688: "Dub" }],
  ["Q18345375", "Latin", { Q202930: "Reggaeton", Q208239: "Salsa", Q547137: "Latin pop", Q486263: "Bossa nova" }],
];
const IN_TREE = new Set(TREE.flatMap(([f, , s]) => [f, ...Object.keys(s)]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function cached(name, fn) {
  const f = path.join(RAW, name + ".json");
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const v = await fn();
  fs.writeFileSync(f, JSON.stringify(v));
  return v;
}
async function sparql(query) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch("https://query.wikidata.org/sparql", {
      method: "POST",
      headers: { ...UA, Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ query }),
    }).catch((e) => ({ ok: false, status: e.cause?.code || "network" }));
    if (r.ok) return (await r.json()).results.bindings;
    console.warn("  sparql", r.status, "retrying");
    await sleep(3000 * (i + 1));
  }
  throw new Error("sparql failed");
}
const qid = (u) => u.value.replace("http://www.wikidata.org/entity/", "");

// 1. candidates per subgenre: performers (people or groups) with an English article
const subs = TREE.flatMap(([fam, , s]) => Object.keys(s).map((id) => ({ id, fam })));
const cand = {};
for (const { id } of subs) {
  cand[id] = await cached("cand-" + id, async () => {
    process.stdout.write(`candidates ${id}\n`);
    const rows = await sparql(`SELECT ?a ?sl WHERE {
      ?a wdt:P136 wd:${id} ; wikibase:sitelinks ?sl .
      { ?a wdt:P31 wd:Q5 } UNION { ?a wdt:P31/wdt:P279* wd:Q215380 }
      ?w schema:about ?a ; schema:isPartOf <https://en.wikipedia.org/> .
    } ORDER BY DESC(?sl) LIMIT ${CANDIDATES * 2}`);
    const seen = new Set();
    return rows.map((r) => qid(r.a)).filter((a) => !seen.has(a) && seen.add(a)).slice(0, CANDIDATES);
  });
}

// 2. details for every candidate
const all = [...new Set(Object.values(cand).flat())];
const info = {};
for (let i = 0; i < all.length; i += 80) {
  const chunk = all.slice(i, i + 80);
  const rows = await cached("info-" + i, () =>
    sparql(`SELECT ?a ?label ?desc ?title ?g ?start ?human WHERE {
      VALUES ?a { ${chunk.map((a) => "wd:" + a).join(" ")} }
      ?a rdfs:label ?label FILTER(lang(?label) = "en")
      ?w schema:about ?a ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title .
      OPTIONAL { ?a schema:description ?desc FILTER(lang(?desc) = "en") }
      OPTIONAL { ?a wdt:P136 ?g }
      OPTIONAL { ?a wdt:P2031 ?start }
      OPTIONAL { ?a wdt:P571 ?start }
      BIND(EXISTS { ?a wdt:P31 wd:Q5 } AS ?human)
    }`));
  for (const r of rows) {
    const a = qid(r.a);
    const o = (info[a] ??= { n: r.label.value, d: r.desc?.value || "", t: r.title.value, g: new Set(), y: null, h: r.human.value === "true" });
    if (r.g) o.g.add(qid(r.g));
    if (r.start) {
      const y = parseInt(r.start.value.slice(0, 5), 10); // handles "-" years
      if (y > 1800 && (o.y === null || y < o.y)) o.y = y;
    }
  }
}

// 3. popularity: English Wikipedia pageviews over twelve months.
// The API rate-limits bursts, so go gently and back off on 429; a failure is null, not 0.
async function views(title) {
  const t = encodeURIComponent(title.replace(/ /g, "_"));
  const u = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/${MONTHS[0]}/${MONTHS[1]}`;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(u, { headers: UA }).catch(() => ({ ok: false }));
    if (r.status === 404) return 0;
    if (r.ok) return (await r.json()).items.reduce((s, x) => s + x.views, 0);
    await sleep(2000 * (i + 1));
  }
  return null;
}
const PVF = path.join(RAW, "pageviews.json");
const pv = fs.existsSync(PVF) ? JSON.parse(fs.readFileSync(PVF, "utf8")) : {};
{
  const ids = all.filter((a) => info[a] && !pv[a]);
  let k = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (k < ids.length) {
      const a = ids[k++];
      pv[a] = await views(info[a].t);
      if (k % 50 === 0) process.stdout.write(`pageviews ${k}/${ids.length}\n`);
      await sleep(120);
    }
  }));
  fs.writeFileSync(PVF, JSON.stringify(pv));
  const miss = ids.filter((a) => pv[a] == null).length;
  if (miss) console.warn(`  ${miss} pageview lookups failed; re-run to retry them`);
}

// 4. genre claims in Wikidata's statement order (the first listed is usually the main one)
const order = await cached("claims", async () => {
  const out = {};
  for (let i = 0; i < all.length; i += 50) {
    const u = new URL("https://www.wikidata.org/w/api.php");
    u.search = new URLSearchParams({ action: "wbgetentities", ids: all.slice(i, i + 50).join("|"), props: "claims", format: "json" });
    let j = null;
    for (let t = 0; t < 6 && !j; t++) {
      const r = await fetch(u, { headers: UA }).catch(() => null);
      j = r && r.ok ? await r.json().catch(() => null) : null;
      if (!j) await sleep(5000 * (t + 1));
    }
    if (!j) throw new Error("wbgetentities failed; re-run later");
    await sleep(1000);
    for (const [id, e] of Object.entries(j.entities || {}))
      out[id] = (e.claims?.P136 || []).filter((c) => c.rank !== "deprecated").map((c) => c.mainsnak.datavalue?.value?.id).filter(Boolean);
  }
  return out;
});

// 5. keep performers: people whose description says they make music, and groups
const MUSIC = /sing|musician|rapper|band|group|duo|trio|composer|guitar|drummer|bassist|pianist|saxophon|trumpet|songwriter|vocalist|\bdj\b|disc jockey|record producer|producer|orchestra|ensemble|idol|music/i;
const isPerformer = (a) => info[a] && (!info[a].h || MUSIC.test(info[a].d));

// 6. place each artist once. An artist goes home to the subgenre listed earliest in
// their own genre claims; within a subgenre, better-known artists (more Wikipedias) first.
const SUB_IDS = new Set(subs.map((s) => s.id));
const pairs = [];
for (const { id } of subs) cand[id].forEach((a, rank) => {
  if (!isPerformer(a)) return;
  const mine = (order[a] || []).filter((g) => SUB_IDS.has(g));
  const pos = Math.max(0, mine.indexOf(id));
  pairs.push({ sub: id, a, score: rank + 5 * pos });
});
pairs.sort((p, q) => p.score - q.score);
const placed = new Map(), bySub = Object.fromEntries(subs.map((s) => [s.id, []]));
for (const p of pairs) {
  if (placed.has(p.a) || bySub[p.sub].length >= PER_SUB) continue;
  placed.set(p.a, p.sub);
  bySub[p.sub].push(p.a);
}

const families = TREE.map(([id, name, s]) => ({
  id, name,
  subs: Object.entries(s).map(([sid, sname]) => ({ id: sid, name: sname, artists: bySub[sid].sort((a, b) => (pv[b] || 0) - (pv[a] || 0)) })),
}));
const artists = {};
for (const [a] of placed) {
  const o = info[a];
  artists[a] = { n: o.t.replace(/ \([^)]*\)$/, ""), d: o.d, t: o.t, y: o.y, h: o.h, v: pv[a] || 0, g: [...o.g].filter((g) => IN_TREE.has(g)) };
}
const out = { built: new Date().toISOString().slice(0, 10), window: MONTHS, families, artists };
fs.writeFileSync(path.join(DIR, "data.js"), "// generated by tools/build.mjs — Wikidata (CC0) + Wikimedia pageviews\nwindow.GENRES = " + JSON.stringify(out) + ";\n");
const short = families.flatMap((f) => f.subs.filter((s) => s.artists.length < PER_SUB).map((s) => `${s.name} (${s.artists.length})`));
console.log(`wrote data.js: ${placed.size} artists, ${subs.length} subgenres${short.length ? "; short: " + short.join(", ") : ""}`);
