// Looks up each 2026 House winner's birth year and gender, and writes tools/people.json for build.mjs.
//   birth years: Wikipedia's lists of current House members and of new members of the 120th Congress (CC BY-SA 4.0)
//   gender:      each person's Wikidata record, "sex or gender" (CC0). Never inferred from a name.
// Run: node days/006-city-states/tools/people.mjs      (needs puppeteer-core, see tools/package.json)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const puppeteer = createRequire(path.resolve(HERE, "../../../tools/") + "/")("puppeteer-core");
const win = {}; new Function("window", fs.readFileSync(path.join(HERE, "../../005-votes-to-seats/data.js"), "utf8"))(win);

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage();
await page.goto("https://en.wikipedia.org/wiki/List_of_new_members_of_the_120th_United_States_Congress", { waitUntil: "domcontentloaded" });
const people = await page.evaluate(async () => {
  const title = (a) => decodeURIComponent(a.getAttribute("href").split("/").pop()).split("#")[0].replace(/_/g, " ");
  const year = (s) => (s.match(/\b(1[89]\d\d|20\d\d)(?:\/(\d{4}))?/) || []).slice(1).filter(Boolean).map(Number);
  const list = [];
  const tables = [...document.querySelectorAll("table.wikitable")];
  const reps = tables.find((t) => /Representative/.test(t.rows[0].textContent) && /Birth year/.test(t.rows[0].textContent));
  for (const r of [...reps.rows].slice(1)) {
    const cell = [...r.cells].find((c, i) => i && /\((D|R|DFL|I)\)\s*$/.test(c.textContent.trim()) && !/replacing|Defeated/.test(c.textContent));
    const a = cell?.querySelector("a"); if (!a) continue;
    list.push({ name: a.textContent.trim(), title: title(a), at: r.cells[0].textContent.trim(), born: year([...r.cells].at(-2).textContent), isNew: 1 });
  }
  const html = await (await fetch("/wiki/List_of_current_members_of_the_United_States_House_of_Representatives")).text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const r of [...doc.querySelector("#votingmembers").rows].slice(1)) {
    const born = [...r.cells].find((c) => /\(\d{4}-\d\d-\d\d\)|age/.test(c.textContent)); if (!born) continue;
    const a = [...r.querySelectorAll("a")].find((a) => !a.querySelector("img") && a.textContent.trim() && !/congressional district/i.test(a.getAttribute("title") || a.getAttribute("href").replace(/_/g, " ")));
    list.push({ name: a.textContent.trim(), title: title(a), at: r.cells[0].textContent.trim() || r.querySelector("th")?.textContent.trim(), born: year(born.textContent) });
  }
  const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  const qid = {};
  for (const c of chunks(list.map((p) => p.title), 50)) {
    const j = await (await fetch("/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=" + encodeURIComponent(c.join("|")))).json();
    const back = {}; for (const r of [...(j.query.normalized || []), ...(j.query.redirects || [])]) back[r.from] = r.to;
    const items = Object.fromEntries(j.query.pages.map((p) => [p.title, p.pageprops?.wikibase_item]));
    for (const t of c) { let u = t; for (let k = 0; k < 4 && back[u]; k++) u = back[u]; qid[t] = items[u]; }
  }
  const sex = {}, dob = {};
  for (const c of chunks([...new Set(Object.values(qid).filter(Boolean))], 50)) {
    const j = await (await fetch("https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=claims&ids=" + c.join("|"))).json();
    for (const [id, e] of Object.entries(j.entities)) {
      sex[id] = (e.claims?.P21 || []).filter((x) => x.rank !== "deprecated").map((x) => x.mainsnak.datavalue?.value.id);
      dob[id] = (e.claims?.P569 || []).filter((x) => x.rank !== "deprecated").map((x) => +(x.mainsnak.datavalue?.value.time || "").slice(1, 5)).filter(Boolean);
    }
  }
  for (const p of list) { p.q = qid[p.title] || null; p.sex = sex[p.q] || []; p.dob = dob[p.q] || []; }
  return list;
});
await browser.close();

const SEX = { Q6581072: "W", Q1052281: "W", Q6581097: "M", Q2449503: "M", Q48270: "N", Q15145779: "W", Q15145778: "M" }; // women and trans women; men and trans men; nonbinary
const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[“"][^”"]*[”"]|\([^)]*\)/g, " ").replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, " ").replace(/[^a-z\s-]/g, "").replace(/\s+/g, " ").trim();
const last = (s) => plain(s).split(/[\s-]/).at(-1), out = {}, loose = [], none = [];
for (const s of win.HOUSE.states) for (const d of s.d) {
  const num = d[0], who = d[5], key = s.st + num; if (!who) continue;
  const spot = `${s.name} ${num === "AL" ? "at-large" : +num}`, same = people.filter((p) => last(p.name) === last(who));
  const here = same.filter((p) => p.at.replace(/\s+/g, " ") === spot).sort((a, b) => (b.isNew || 0) - (a.isNew || 0));
  const full = same.filter((p) => plain(p.name).split(" ")[0] === plain(who).split(" ")[0] && p.at.startsWith(s.name));
  const p = here[0] || full[0];
  if (!p) { none.push(`${key} ${who} (same surname: ${same.map((x) => x.name + " " + x.at).join("; ")})`); continue; }
  if (plain(p.name) !== plain(who) || !here[0]) loose.push(`${key} ${who} = ${p.name}, ${p.at}`);
  out[key] = { who: p.name, page: p.title, born: p.born.length ? p.born : [...new Set(p.dob)], sex: SEX[p.sex[0]] || "", q: p.q };
  if (p.sex.length !== 1 || !SEX[p.sex[0]]) console.log("gender?", key, who, p.q, p.sex);
  if (!p.born.length) console.log("no birth year", key, who, p.dob);
  if (p.born.length && p.dob.length && !p.dob.some((y) => p.born.includes(y))) console.log("birth years disagree", key, who, p.born, p.dob);
}
console.log("people", people.length, "matched", Object.keys(out).length, "\nUNMATCHED\n" + none.join("\n") + "\nLOOSE\n" + loose.join("\n"));
fs.writeFileSync(path.join(HERE, "people.json"), "{\n" + Object.entries(out).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(",\n") + "\n}\n");
