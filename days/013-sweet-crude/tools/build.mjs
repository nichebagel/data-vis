// Builds data.js from raw/ (see README.md for where each file comes from): node days/013-sweet-crude/tools/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
const at = (f) => new URL("../" + f, import.meta.url), FROM = 1866;
function csv(name, pick) {
  const [head, ...rows] = readFileSync(at(`raw/${name}.csv`), "utf8").trim().split("\n").map((l) => l.split(","));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))).filter((r) => +r.year >= FROM).map((r) => [+r.year, pick(r)]).filter((d) => Number.isFinite(d[1]));
}
const wb = (id) => JSON.parse(readFileSync(at(`raw/wb-${id}.json`)))[1].filter((d) => d.value != null).map((d) => [+d.date, d.value]).sort((a, b) => a[0] - b[0]);
const n = (s) => (s === "" || s == null ? NaN : +s), z = (s) => +s || 0, round = (a, k) => a.map(([y, v]) => [y, +v.toFixed(k)]);

// Income: Maddison to 2022, carried on by World Bank growth per person to 2024, then by ECLAC's growth figures for
// 2025 and 2026 (December 2026 edition) with the population shrinking as fast as in the UN's 2025 figure.
const income = csv("gdp-per-capita-maddison-project-database", (r) => n(r.gdp_per_capita));
const real = new Map(wb("NY.GDP.PCAP.KN")), pop = new Map(wb("SP.POP.TOTL"));
for (const y of [2023, 2024]) income.push([y, income.at(-1)[1] * real.get(y) / real.get(y - 1)]);
const people = pop.get(2025) / pop.get(2024);
for (const [y, g] of [[2025, -0.038], [2026, -0.115]]) income.push([y, income.at(-1)[1] * (1 + g) / people]);

const fossil = (r) => (z(r.emissions_from_coal) + z(r.emissions_from_oil) + z(r.emissions_from_gas)) / 1e6;
const D = {
  income: round(income, 0),
  coal: round(csv("co2-by-source", (r) => n(r.emissions_from_coal) / 1e6).filter((d) => d[0] < 1950), 2),
  fossil: round(csv("co2-by-source", fossil).filter((d) => d[0] >= 1950), 2),
  energy: round(csv("per-capita-energy-use", (r) => n(r.total_energy_supply_per_capita_kwh)), 0),
  power: round(wb("EG.USE.ELEC.KH.PC"), 0),
  // 1958 to 1979 as given by the Inter-American Commission on Human Rights (1983), then the ILO's modelled series
  jobless: [[1958, 12], [1960, 20], [1970, 1.3], [1974, 3.9], [1979, 5.4], ...round(wb("SL.UEM.TOTL.ZS"), 1)],
  vote: round(csv("electoral-democracy-index", (r) => n(r.electdem_vdem__estimate_best)), 3),
  rights: round(csv("human-rights-index-vdem", (r) => n(r.civ_libs_vdem__estimate_best)), 3),
};
writeFileSync(at("data.js"), "// Built by tools/build.mjs. Each series is [year, value].\nwindow.SERIES = " + JSON.stringify(D).replace(/,"/g, ',\n"') + ";\n");
for (const k in D) console.log(k, D[k].length, D[k][0], D[k].at(-1));
