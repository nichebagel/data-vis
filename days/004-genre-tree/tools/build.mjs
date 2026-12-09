// Builds ../data.js for day 004. No keys needed. Run: node days/004-genre-tree/tools/build.mjs
// Caches raw responses in ../raw/ so re-runs are fast; delete it to refresh.
//
// Sources:
//  - Wikidata (CC0): the pool of candidate artists for each genre, plus labels and start years.
//    Wikidata's own genre tags are too noisy to trust (it files Celine Dion under EDM and
//    leaves Avicii out of it), so they only decide who is considered.
//  - English Wikipedia infoboxes (CC BY-SA): each artist's genres. Infobox genre lists are
//    editor-curated, often by talk-page consensus, and list the main genre first.
//  - Wikimedia pageviews: popularity, for the artists that end up on the chart.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(DIR, "raw");
fs.mkdirSync(RAW, { recursive: true });
const UA = { "User-Agent": "data-vis-day4/0.1 (static chart build)" };
const PER_SUB = 4; // artists shown under each genre
const CANDIDATES = 40; // per genre, by Wikipedia language count
const MONTHS = ["20251201", "20261130"]; // pageview window (12 full months)

// Hand-picked genres (Wikidata IDs), grouped into families. Each family's broad genre comes
// first: the biggest stars are filed under "Pop" or "Rock", not a subgenre.
const TREE = [
  ["Rock", { Q11399: "Rock", Q11366: "Alternative rock", Q83270: "Hard rock", Q49451: "Progressive rock", Q206159: "Psychedelic rock", Q183504: "Indie rock", Q11365: "Grunge" }],
  ["Metal", { Q38848: "Heavy metal", Q483352: "Thrash metal", Q483251: "Death metal", Q132438: "Black metal", Q263734: "Nu metal", Q188539: "Glam metal", Q186170: "Doom metal" }],
  ["Punk", { Q3071: "Punk rock", Q10922: "Hardcore punk", Q487914: "Pop-punk", Q598929: "Post-punk", Q10926: "Emo" }],
  ["Pop", { Q37073: "Pop", Q211756: "Dance-pop", Q1298934: "Synth-pop", Q842324: "Indie pop", Q739138: "Teen pop", Q213665: "K-pop", Q188450: "Electropop" }],
  ["Hip-hop", { Q11401: "Hip-hop", Q753679: "Gangsta rap", Q2913982: "Trap", Q438503: "Alternative hip-hop", Q2572585: "Pop rap", Q966564: "Hardcore hip-hop" }],
  ["R&B & Soul", { Q45981: "R&B", Q131272: "Soul", Q850412: "Contemporary R&B", Q164444: "Funk", Q268253: "Neo soul", Q58339: "Disco" }],
  ["Electronic", { Q9778: "Electronic", Q20502: "House", Q170611: "Techno", Q188994: "Drum and bass", Q205560: "Trip hop", Q193207: "Ambient", Q20474: "Dubstep", Q851213: "EDM" }],
  ["Jazz", { Q8341: "Jazz", Q105513: "Bebop", Q203775: "Swing", Q327547: "Cool jazz", Q105527: "Jazz fusion", Q181010: "Hard bop", Q211781: "Free jazz" }],
  ["Blues", { Q9759: "Blues", Q1071873: "Chicago blues", Q1127539: "Delta blues", Q640097: "Electric blues", Q193355: "Blues rock" }],
  ["Country", { Q83440: "Country", Q2280497: "Country pop", Q213714: "Bluegrass", Q964658: "Outlaw country", Q438476: "Alt-country", Q1627155: "Honky-tonk" }],
  ["Folk", { Q43343: "Folk", Q186472: "Folk rock", Q1317816: "Indie folk", Q106298881: "Contemporary folk" }],
  ["Reggae & Ska", { Q9794: "Reggae", Q1299260: "Roots reggae", Q54365: "Ska", Q474027: "Dancehall", Q212688: "Dub" }],
  ["Latin", { Q18345375: "Latin", Q202930: "Reggaeton", Q208239: "Salsa", Q547137: "Latin pop", Q486263: "Bossa nova" }],
];
const GENRES = TREE.flatMap(([, s]) => Object.keys(s));
const BROAD = new Set(TREE.map(([, s]) => Object.keys(s)[0]));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function cached(name, fn) {
  const f = path.join(RAW, name + ".json");
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const v = await fn();
  fs.writeFileSync(f, JSON.stringify(v));
  return v;
}
async function getJSON(url, opts = {}, label = "request") {
  for (let i = 0; i < 8; i++) {
    const r = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) } }).catch((e) => ({ ok: false, status: e.cause?.code || "network" }));
    if (r.ok) { const j = await r.json().catch(() => null); if (j) return j; }
    console.warn(`  ${label}`, r.status, "retrying");
    await sleep(4000 * (i + 1));
  }
  throw new Error(`${label} failed; re-run later`);
}
async function sparql(query) {
  const j = await getJSON("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ query }),
  }, "sparql");
  return j.results.bindings;
}
const qid = (u) => u.value.replace("http://www.wikidata.org/entity/", "");
const wpapi = (params) => {
  const u = new URL("https://en.wikipedia.org/w/api.php");
  u.search = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  return u;
};
const norm = (t) => { t = t.replace(/_/g, " ").replace(/#.*$/, "").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

// 1. candidates per genre: performers (people or groups) with an English article, best known first
const cand = {};
for (const id of GENRES) {
  cand[id] = await cached("cand-" + id, async () => {
    process.stdout.write(`candidates ${id}\n`);
    const rows = await sparql(`SELECT ?a ?sl WHERE {
      ?a wdt:P136 wd:${id} ; wikibase:sitelinks ?sl .
      { ?a wdt:P31 wd:Q5 } UNION { ?a wdt:P31/wdt:P279* wd:Q215380 }
      ?w schema:about ?a ; schema:isPartOf <https://en.wikipedia.org/> .
    } ORDER BY DESC(?sl) LIMIT ${CANDIDATES * 2}`);
    const seen = new Set();
    return rows.filter((r) => !seen.has(qid(r.a)) && seen.add(qid(r.a))).slice(0, CANDIDATES).map((r) => [qid(r.a), +r.sl.value]);
  });
}
const fame = {}; // Wikipedia language count
for (const list of Object.values(cand)) for (const [a, sl] of list) fame[a] = sl;
const all = Object.keys(fame);

// 2. details for every candidate (one cache file, filled in as needed)
const INFO = path.join(RAW, "info.json");
const info = fs.existsSync(INFO) ? JSON.parse(fs.readFileSync(INFO, "utf8")) : {};
{
  const need = all.filter((a) => !(a in info));
  for (let i = 0; i < need.length; i += 80) {
    const chunk = need.slice(i, i + 80);
    process.stdout.write(`details ${i}/${need.length}\n`);
    const rows = await sparql(`SELECT ?a ?label ?desc ?title ?start ?human WHERE {
      VALUES ?a { ${chunk.map((a) => "wd:" + a).join(" ")} }
      ?a rdfs:label ?label FILTER(lang(?label) = "en")
      ?w schema:about ?a ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title .
      OPTIONAL { ?a schema:description ?desc FILTER(lang(?desc) = "en") }
      OPTIONAL { ?a wdt:P2031 ?start }
      OPTIONAL { ?a wdt:P571 ?start }
      BIND(EXISTS { ?a wdt:P31 wd:Q5 } AS ?human)
    }`);
    for (const a of chunk) info[a] = null;
    for (const r of rows) {
      const a = qid(r.a);
      const o = (info[a] ??= { d: r.desc?.value || "", t: r.title.value, y: null, h: r.human.value === "true" });
      if (r.start) {
        const y = parseInt(r.start.value.slice(0, 5), 10); // handles "-" years
        if (y > 1800 && (o.y === null || y < o.y)) o.y = y;
      }
    }
    fs.writeFileSync(INFO, JSON.stringify(info));
  }
}

// 3. keep performers: groups, and people whose description says they make music
const MUSIC = /sing|musician|rapper|band|group|duo|trio|composer|guitar|drummer|bassist|pianist|saxophon|trumpet|songwriter|vocalist|\bdj\b|disc jockey|record producer|producer|orchestra|ensemble|idol|music/i;
const isPerformer = (a) => info[a] && (!info[a].h || MUSIC.test(info[a].d));
const pool = all.filter(isPerformer);

// 4. each artist's infobox genres, in the order the article lists them
const WT = path.join(RAW, "infobox-genres.json");
const ibox = fs.existsSync(WT) ? JSON.parse(fs.readFileSync(WT, "utf8")) : {}; // title -> [link targets]
function infoboxGenres(wikitext) {
  const w = wikitext.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>/]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "");
  const m = w.match(/\n\s*\|\s*genres?\s*=([\s\S]*?)(?=\n\s*\|\s*[\w ]+=|\n\}\})/i);
  if (!m) return [];
  const links = [...m[1].matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map((x) => norm(x[1]));
  if (links.length) return links;
  // unlinked lists: "{{hlist|Rock|pop}}" or "Rock, pop"
  return m[1].replace(/\{\{\s*(?:h|flat|plain|ubl|unbulleted )list\s*\|/gi, "").replace(/[{}*]/g, "|").split(/[|,\n]/).map((s) => s.trim()).filter((s) => s && !/=/.test(s)).map(norm);
}
{
  const titles = [...new Set(pool.map((a) => info[a].t))].filter((t) => !(t in ibox));
  for (let i = 0; i < titles.length; i += 20) {
    const chunk = titles.slice(i, i + 20);
    if (i % 200 === 0) process.stdout.write(`infoboxes ${i}/${titles.length}\n`);
    const j = await getJSON(wpapi({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: chunk.join("|") }), {}, "wikitext");
    const back = {};
    for (const n of j.query.normalized || []) back[n.to] = n.from;
    for (const n of j.query.redirects || []) back[n.to] = back[n.from] || n.from;
    for (const t of chunk) ibox[t] = [];
    for (const p of j.query.pages || []) ibox[back[p.title] || p.title] = infoboxGenres(p.revisions?.[0]?.slots?.main?.content || "");
    fs.writeFileSync(WT, JSON.stringify(ibox));
    await sleep(600);
  }
}

// 5. match infobox links to our genres: each genre's English article, plus every page that
// redirects to it (so "Hip hop music" and "Electronic dance music" both resolve)
const gTitle = await cached("genre-titles", async () => {
  const out = {};
  for (let i = 0; i < GENRES.length; i += 50) { // the API takes 50 IDs at a time
    const ids = GENRES.slice(i, i + 50);
    const j = await getJSON(`https://www.wikidata.org/w/api.php?action=wbgetentities&props=sitelinks&sitefilter=enwiki&format=json&ids=${ids.join("|")}`, {}, "genre titles");
    for (const g of ids) out[g] = j.entities?.[g]?.sitelinks?.enwiki?.title;
  }
  return out;
});
const byTitle = Object.fromEntries(Object.entries(gTitle).filter(([, t]) => t).map(([g, t]) => [t, g]));
const RD = path.join(RAW, "redirects.json");
const redirect = fs.existsSync(RD) ? JSON.parse(fs.readFileSync(RD, "utf8")) : {}; // link target -> final title
{
  const targets = [...new Set(Object.values(ibox).flat())].filter((t) => !(t in redirect));
  for (let i = 0; i < targets.length; i += 50) {
    const chunk = targets.slice(i, i + 50);
    const j = await getJSON(wpapi({ action: "query", redirects: "1", titles: chunk.join("|") }), {}, "redirects");
    const to = {};
    for (const n of j.query.normalized || []) to[n.from] = n.to;
    const rd = Object.fromEntries((j.query.redirects || []).map((n) => [n.from, n.to]));
    for (const t of chunk) { const n = to[t] || t; redirect[t] = rd[n] || n; }
    fs.writeFileSync(RD, JSON.stringify(redirect));
    await sleep(300);
  }
}
// a few common infobox genres that aren't on the ring count as their nearest parent
const PARENT = { "Traditional pop": "Q37073", "Neotraditional country": "Q83440", "Soft rock": "Q11399" };
const famOf = Object.fromEntries(TREE.flatMap(([name, s]) => Object.keys(s).map((g) => [g, name])));
const entries = (a) => (ibox[info[a].t] || []).map((t) => { const f = redirect[t] || t; return { exact: byTitle[f], g: byTitle[f] || PARENT[f] }; });
const genresOf = (a) => [...new Set(entries(a).map((e) => e.g).filter(Boolean))];
// An artist's home: the first of their first two listed genres that is on the ring. If that is a
// family's broad genre ("Jazz") listed first, and a subgenre of the same family follows
// ("Bebop"), the subgenre is the more telling home.
function homeOf(a) {
  const top = entries(a).slice(0, 2);
  const i = top.findIndex((e) => e.g);
  if (i < 0) return null;
  const g = top[i].g, next = top[i + 1];
  if (i === 0 && BROAD.has(g) && top[0].exact === g && next?.exact && !BROAD.has(next.exact) && famOf[next.exact] === famOf[g]) return next.exact;
  return g;
}

// 6. place each artist once, at their home (above). Best-known artists are placed first; a
// genre that is already full leaves the rest off the chart (filling it from lower-listed
// genres put e.g. Barbra Streisand under Disco).
const placed = new Map(), bySub = Object.fromEntries(GENRES.map((g) => [g, []]));
const order = pool.filter((a) => homeOf(a)).sort((p, q) => fame[q] - fame[p]);
for (const a of order) {
  if (placed.has(a)) continue;
  const g = homeOf(a);
  if (bySub[g].length >= PER_SUB) continue;
  placed.set(a, g);
  bySub[g].push(a);
}

// 7. popularity, for the artists that made it onto the chart: English Wikipedia pageviews over
// twelve months. The API rate-limits bursts, so go gently; a failure is null, not 0.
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
  const ids = [...placed.keys()].filter((a) => !pv[a]);
  let k = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (k < ids.length) {
      const a = ids[k++];
      pv[a] = await views(info[a].t);
      if (k % 50 === 0) process.stdout.write(`pageviews ${k}/${ids.length}\n`);
      await sleep(150);
    }
  }));
  fs.writeFileSync(PVF, JSON.stringify(pv));
  const miss = ids.filter((a) => pv[a] == null).length;
  if (miss) console.warn(`  ${miss} pageview lookups failed; re-run to retry them`);
}

const families = TREE.map(([name, s]) => ({
  id: "fam:" + name,
  name,
  subs: Object.entries(s).map(([sid, sname]) => ({ id: sid, name: sname, artists: bySub[sid].sort((a, b) => (pv[b] || 0) - (pv[a] || 0)) })),
}));
const artists = {};
for (const [a] of placed) {
  const o = info[a];
  artists[a] = { n: o.t.replace(/ \([^)]*\)$/, ""), d: o.d, t: o.t, y: o.y, h: o.h, v: pv[a] || 0, g: genresOf(a) };
}
const out = { built: new Date().toISOString().slice(0, 10), window: MONTHS, families, artists };
fs.writeFileSync(path.join(DIR, "data.js"), "// generated by tools/build.mjs — Wikidata (CC0), Wikipedia infoboxes (CC BY-SA), Wikimedia pageviews\nwindow.GENRES = " + JSON.stringify(out) + ";\n");
const short = families.flatMap((f) => f.subs.filter((s) => s.artists.length < PER_SUB).map((s) => `${s.name} (${s.artists.length})`));
console.log(`wrote data.js: ${placed.size} artists, ${GENRES.length} genres${short.length ? "; short: " + short.join(", ") : ""}`);
