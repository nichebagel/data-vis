(() => {
  const D = window.SERIES, NOTES = window.NOTES, $ = (id) => document.getElementById(id);
  const plate = $("plate"), stage = $("stage"), Y0 = 1866, Y1 = 2027;
  const when = (s) => { const [y, m, d] = s.split("-").map(Number); return y + (m - 1) / 12 + (d - 1) / 365; };
  const nice = (s) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const comma = (v) => Math.round(v).toLocaleString("en-US");
  NOTES.forEach((n) => (n.t = when(n.at)));

  // Rows, each on its own scale from zero. gap: the longest hole (in years) to bridge with dots.
  const ROWS = [
    { name: "Income", unit: ["GDP per person, per year,", "in 2011 dollars"], short: "GDP per person a year, 2011 dollars", src: [["Maddison Project", "https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database?country=~CUB"], ["World Bank", "https://data.worldbank.org/indicator/NY.GDP.PCAP.KN?locations=CU"]], top: 9000, tick: [[4000, "$4,000"], [8000, "$8,000"]], gap: 11, weight: 1.25,
      lines: [{ k: "income", say: (v) => "$" + comma(v) + " a year", est: 2025 }] },
    { name: "Fuel burned", unit: ["million tonnes of CO₂", "given off per year"], short: "million tonnes of CO₂ a year", src: [["Global Carbon Budget", "https://ourworldindata.org/grapher/co2-by-source?country=~CUB"]], top: 36, tick: [[30, "30"]], weight: 1,
      lines: [{ k: "coal", say: (v) => v.toFixed(1) + " million t", tag: ["coal only", 1884, 9] }, { k: "fossil", say: (v) => v.toFixed(1) + " million t", tag: ["coal, oil and gas", 1949.5, 7, "end"] }] },
    { name: "Energy", unit: ["kilowatt-hours per person,", "per year"], short: "kWh per person a year", src: [["Energy Institute", "https://ourworldindata.org/grapher/per-capita-energy-use?country=~CUB"], ["IEA", "https://data.worldbank.org/indicator/EG.USE.ELEC.KH.PC?locations=CU"]], top: 15500, tick: [[15000, "15,000"]], weight: 0.9,
      lines: [{ k: "energy", say: (v) => comma(v) + " kWh", tag: ["all energy", 1978.5, 13500, "end"] }, { k: "power", say: (v) => comma(v) + " kWh", thin: 1, tag: ["electricity", 1988.5, 1000, "end"] }] },
    { name: "Unemployment", unit: ["percent of the workforce,", "yearly average"], short: "percent of the workforce", src: [["ILO", "https://data.worldbank.org/indicator/SL.UEM.TOTL.ZS?locations=CU"], ["OAS before 1991", "https://cidh.oas.org/countryrep/Cuba83eng/chap.10.htm"]], top: 21, tick: [[20, "20%"]], gap: 13, weight: 0.9,
      lines: [{ k: "jobless", say: (v) => v + "%", dots: 1980 }] },
    { name: "Freedoms", unit: ["yearly score by scholars,", "0 is none, 1 is full"], short: "yearly score, 0 none to 1 full", src: [["V-Dem Institute", "https://ourworldindata.org/grapher/electoral-democracy-index?country=~CUB"]], top: 1, tick: [[1, "1"]], weight: 1.25,
      lines: [{ k: "rights", say: (v) => v.toFixed(2), tag: ["civil liberties", 1910, 0.73] }, { k: "vote", say: (v) => v.toFixed(2), thin: 1, tag: ["democracy", 1910, 0.12] }] },
  ];
  for (const r of ROWS) for (const l of r.lines) l.map = new Map(D[l.k]);

  // The strip of light: one sample every quarter year. Brightness is income as a share of the best year so far,
  // stretched so that half is nearly dark; it holds level before 1881, where there is no figure.
  const STEP = 4, N = (Y1 - Y0) * STEP, raw = [];
  { const inc = D.income; let peak = 0; const share = inc.map(([y, v]) => { peak = Math.max(peak, v); return [y + 0.5, v / peak]; });
    const at = (t) => { if (t <= share[0][0]) return 1; for (let i = 1; i < share.length; i++) if (t <= share[i][0]) { const [a, p] = share[i - 1], [b, q] = share[i]; return p + (q - p) * (t - a) / (b - a); } return share.at(-1)[1]; };
    for (let i = 0; i < N; i++) { const t = Y0 + (i + 0.5) / STEP; raw.push([...window.PATRONS.find((p) => t < p.to).ink, 255 * Math.min(1, Math.max(0.04, (at(t) - 0.48) / 0.5))]); }
    window.__share = share; }
  const strip = new Uint8Array(N * 4), SIG = [9, 9, 9, 4.5];
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { let sum = 0, w = 0; // colours melt into each other over years; brightness keeps its dates
    for (let j = -27; j <= 27; j++) { const g = Math.exp(-j * j / (2 * SIG[k] ** 2)); w += g; sum += g * raw[Math.min(N - 1, Math.max(0, i + j))][k]; }
    strip[i * 4 + k] = sum / w; }
  const light = window.Light($("light"), strip);

  let G = null, sel = -1, now = null;
  // Names go in the first row where they fit, reading right of their line or, failing that, left of it.
  const wide = document.createElement("canvas").getContext("2d");
  function seat(X, R, LIFTS) {
    wide.font = '12px "Spectral SC"'; const rows = Array.from({ length: LIFTS }, () => []);
    // the ones the story hangs on choose first, so they are never the ones left out
    const key = (n) => +/^(Embargo|Fuel blockade|Soviet collapse|Quota cut)$/.test(n.name), out = [];
    for (const n of [...NOTES].sort((a, b) => key(b) - key(a) || a.t - b.t)) out[NOTES.indexOf(n)] = (() => { const x = X(n.t), w = wide.measureText(n.name.toLowerCase()).width + n.name.length * 0.5 + 6;
      for (const side of ["start", "end"]) for (let k = 0; k < LIFTS; k++) { const a = side === "start" ? x : x - w, b = a + w;
        if (b > R + 30 || rows[k].some(([c, d]) => a < d + 8 && c < b + 8)) continue; rows[k].push([a, b]); return [k, side]; }
      return null; })();
    return out;
  }
  const el = (t, a, kids = "") => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}>${kids}</${t}>`;
  function layout() {
    const W = plate.clientWidth, H = plate.clientHeight, slim = W < 760;
    const L = slim ? 18 : 216, R = W - (slim ? 18 : 48), bot = H - (slim ? 66 : 50), pad = slim ? 48 : 20;
    const X = (t) => L + (t - Y0) / (Y1 - Y0) * (R - L);
    let lifts = 4, seats = []; if (!slim) do seats = seat(X, R, lifts); while (seats.some((q) => !q) && ++lifts < 11);
    const top = slim ? 26 : 30 + lifts * 17, sum = ROWS.reduce((a, r) => a + r.weight, 0), unit = (bot - top - pad * ROWS.length) / sum;
    let y = top, s = "";
    // notes: a hairline each, down through every row

    NOTES.forEach((n, i) => { const x = X(n.t), [row, anchor] = seats[i] || [0, null], ly = 14 + row * 17;
      s += `<g class="note ${n.from}" data-i="${i}">` + el("line", { class: "nl", x1: x, x2: x, y1: slim ? top : ly - 9, y2: bot })
        + (!anchor ? "" : el("text", { x: x + (anchor === "end" ? -5 : 5), y: ly, "text-anchor": anchor }, n.name)) + "</g>"; });
    for (const r of ROWS) {
      y += pad; const h = unit * r.weight, base = y + h, V = (v) => base - v / r.top * h; r.V = V; r.y = y; r.base = base;
      s += el("line", { class: "base", x1: L, x2: R, y1: base, y2: base });
      for (const [v, t] of r.tick) s += el("line", { class: "tick", x1: L, x2: R, y1: V(v), y2: V(v) }) + el("text", { class: "tk", x: R + (slim ? 0 : 6), y: V(v) + (slim ? -3 : 4), "text-anchor": slim ? "end" : "start" }, t);
      const src = r.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(", ");
      s += slim ? el("text", { class: "rn", x: L, y: y - 24 }, r.name) + el("text", { class: "un", x: L, y: y - 9 }, `${r.short}. <tspan class="src">${src}</tspan>`)
        : el("text", { class: "rn", x: 32, y: y + 8 }, r.name) + r.unit.map((u, i) => el("text", { class: "un", x: 32, y: y + 23 + i * 14 }, u)).join("") + el("text", { class: "un src", x: 32, y: y + 52 }, src);
      for (const l of r.lines) {
        let d = "", dots = "", est = "", marks = "";
        D[l.k].forEach(([yr, v], i, a) => { const p = `${X(yr + 0.5).toFixed(1)},${V(v).toFixed(1)}`, b = a[i - 1], from = b && `${X(b[0] + 0.5).toFixed(1)},${V(b[1]).toFixed(1)}`;
          if (l.est && yr >= l.est) est += `M${from}L${p}`;
          else if (b && yr - b[0] === 1) d += "L" + p;
          else { if (b && r.gap && yr - b[0] <= r.gap) dots += `M${from}L${p}`; d += "M" + p; }
          if ((l.dots && yr < l.dots) || (l.k === "income" && yr < 1902)) marks += el("circle", { cx: X(yr + 0.5), cy: V(v), r: 1.9, class: "pt" }); });
        s += el("path", { class: "ln" + (l.thin ? " thin" : ""), d }) + (dots ? el("path", { class: "gap", d: dots }) : "") + (est ? el("path", { class: "est", d: est }) : "") + marks;
        if (l.tag) s += el("text", { class: "tag", x: X(l.tag[1]), y: V(l.tag[2]), "text-anchor": l.tag[3] || "start" }, l.tag[0]);
      }
      y = base;
    }
    // years, and who Cuba leaned on
    s += el("line", { class: "axis", x1: L, x2: R, y1: bot, y2: bot }) + el("line", { class: "axis", x1: L, x2: R, y1: top, y2: top });
    for (let t = 1870; t <= 2020; t += slim ? 30 : 10) for (const [ly, a, b] of [[bot + 18, bot, bot + 5], [top - 8, top - 5, top]]) s += el("text", { class: "yr", x: X(t), y: ly, "text-anchor": "middle" }, t) + el("line", { class: "axis", x1: X(t), x2: X(t), y1: a, y2: b });
    s += slim ? el("text", { class: "un", x: L, y: bot + 58 }, "Colored line: Cuba’s main partner in those years")
      : [["Notes", 14], ["Year", top - 8], ["Year", bot + 18], ["Main partner", bot + 43]].map(([t, ly]) => el("text", { class: "rn", x: 32, y: ly }, t)).join("")
        + ["solid line: trade, from outside", "dotted line: Cuba’s own turn"].map((t, i) => el("text", { class: "un", x: 32, y: 29 + i * 14 }, t)).join("");
    let from = Y0; for (const p of window.PATRONS) { const a = X(from), b = X(p.to); from = p.to; if (!p.name) continue;
      s += el("line", { class: "pl", x1: a + 2, x2: b - 2, y1: bot + 27, y2: bot + 27, stroke: `rgb(${p.ink.map((c) => Math.round(c + (255 - c) * 0.3))})` });
      s += el("text", { class: "pn", x: (a + b) / 2, y: bot + 42, "text-anchor": "middle" }, slim ? { "United States": "US", "Soviet Union": "USSR", "No one": "–", Venezuela: "Ven." }[p.name] || p.name : p.name); }
    s += `<g id="cur"><line id="cl" y1="${top}" y2="${bot}"/><g id="cv"></g><g id="cy"><rect width="42" height="18" rx="2"/><text text-anchor="middle"></text></g></g>`;
    plate.setAttribute("viewBox", `0 0 ${W} ${H}`); plate.innerHTML = s;
    G = { W, H, L, R, X, top, bot, slim }; if (sel < 0 && now !== null) roam(now); else aim(sel);
  }
  const at = (l, y) => l.map.get(y);
  // Reads every row in one year and moves the flare there.
  function year(t) {
    const y = Math.min(2026, Math.max(Y0, Math.floor(t))), x = G.X(Math.min(t, 2026.99)); let s = "";
    for (const r of ROWS) { let used = [];
      for (const l of r.lines) { const v = at(l, y); if (v === undefined) continue; let ty = r.V(v) - 7; while (used.some((u) => Math.abs(u - ty) < 14)) ty += 15; used.push(ty);
        const left = x > G.R - 90; s += el("circle", { cx: G.X(y + 0.5), cy: r.V(v), r: 2.6 }) + el("text", { x: x + (left ? -8 : 8), y: ty, "text-anchor": left ? "end" : "start" }, l.say(v)); } }
    $("cl").setAttribute("x1", x); $("cl").setAttribute("x2", x); $("cv").innerHTML = s;
    for (const [tag, dx, dy] of [["rect", -21, 5], ["text", 0, 18]]) { const e = $("cy").querySelector(tag), cx = Math.min(G.W - 22, Math.max(22, x)); e.setAttribute("x", cx + dx); e.setAttribute("y", G.bot + dy); if (tag === "text") e.textContent = y; }
    const inc = ROWS[0], v = at(inc.lines[0], y), c = $("light").getBoundingClientRect(), p = plate.getBoundingClientRect();
    light.set({ x0: (p.left - c.left + G.L) / c.width, x1: (p.left - c.left + G.R) / c.width, s: (p.left - c.left + x) / c.width, f: (p.top - c.top + (v ? inc.V(v) : inc.base)) / c.height });
    return y;
  }
  function aim(i, t) {
    sel = i; plate.querySelectorAll(".note").forEach((g) => g.classList.toggle("sel", +g.dataset.i === i));
    const n = NOTES[i]; year(t ?? (n ? n.t : 1959.5));
    $("read").innerHTML = n ? `<p><b class="sc">${n.name}</b> <i>${n.say || nice(n.at)}.</i> ${n.text}</p><p class="also"><span class="sc">Meanwhile</span> ${n.also}</p>`
      : `<p>Move across the years to read them, or step through the notes. Solid hairlines are trade and energy opening or closing from outside; dotted ones are Cuba’s own turns.</p><p class="also">Two things that happen together may share a cause, or none. Every note comes with what else was going on.</p>`;
  }
  // Between notes: say how bright this year is, and whose light it is.
  function roam(t) {
    sel = -1; plate.querySelectorAll(".note.sel").forEach((g) => g.classList.remove("sel"));
    const y = year(t), inc = D.income, v = at(ROWS[0].lines[0], y), best = Math.max(...inc.filter((d) => d[0] <= y).map((d) => d[1])), p = window.PATRONS.find((q) => t < q.to).name;
    $("read").innerHTML = `<p><b class="sc">${y}</b> ${{ "": "No large partner is left to lean on.", "No one": "The Soviet Union is gone and no one has taken its place." }[p] || `Cuba leans on ${p === "Spain" || p === "Venezuela" ? p : "the " + p}.`} ${v === undefined ? "There is no income figure for this year." : v >= best ? "Income is at its best yet." : `Income is ${Math.min(99, Math.round(v / best * 100))} percent of its best year so far.`}</p>`;
    now = t;
  }
  const near = (t, px) => { let best = -1, d = px; NOTES.forEach((n, i) => { const k = Math.abs(G.X(n.t) - G.X(t)); if (k < d) { d = k; best = i; } }); return best; };
  function point(e) {
    const x = e.clientX - plate.getBoundingClientRect().left, g = e.target.closest?.("text")?.closest(".note"); if (e.target.closest?.("a")) return; if (g) return aim(+g.dataset.i);
    if (x < G.L - 4 || x > G.R + 4) return; const t = Y0 + (x - G.L) / (G.R - G.L) * (Y1 - Y0), i = near(t, 6);
    if (i >= 0) aim(i); else roam(t);
  }
  plate.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) point(e); });
  plate.addEventListener("pointerdown", point);
  function step(k) {
    let i = sel < 0 ? (k > 0 ? 0 : NOTES.length - 1) : (sel + k + NOTES.length) % NOTES.length;
    if (sel < 0 && now !== null) { const next = NOTES.findIndex((n) => n.t > now); i = k > 0 ? Math.max(0, next) : next < 0 ? NOTES.length - 1 : (next - 1 + NOTES.length) % NOTES.length; }
    aim(i);
  }
  $("prev").onclick = () => step(-1); $("next").onclick = () => step(1);
  addEventListener("keydown", (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "ArrowRight") { step(1); e.preventDefault(); } if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); } });
  new ResizeObserver(layout).observe(plate); layout(); document.fonts.ready.then(layout);
  window.__crude = { aim, step, year, get sel() { return sel; }, NOTES, light };
})();
