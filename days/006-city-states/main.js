// Day 006 — City States: every U.S. House district as a hexagonal tower, every state as a city.
// Not real 3D: a ground plane seen at a fixed tilt. Each tower is a flat hexagon roof plus the three
// side faces that point towards the viewer, drawn back to front. That keeps it crisp, light and clickable.
(() => {
  const C = window.CITIES, NS = "http://www.w3.org/2000/svg", $ = (id) => document.getElementById(id);
  const SQ3 = Math.sqrt(3), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The three ways to colour the towers. Generations are ordered, so they run dark to light.
  const GEN = [["S", "Silent", "before 1946", "#1d3f44", -1], ["B", "Boomer", "1946\u201364", "#237a68", 1945], ["X", "Gen X", "1965\u201380", "#78a843", 1964], ["L", "Millennial", "1981\u201396", "#e9c52f", 1980], ["Z", "Gen Z", "1997 on", "#f07f2e", 1996]];
  const VIEWS = {
    party: { of: (t) => t.won, keys: [["D", "Democrats", "", "#3a6cb3"], ["R", "Republicans", "", "#cb4a35"]] },
    gender: { of: (t) => t.sex, keys: [["W", "Women", "", "#7d3f8c"], ["M", "Men", "", "#e0a63a"]] },
    generation: { of: (t) => t.gen, keys: GEN },
  };
  const NONE = ["U", "Undecided", "", "#b3a78f"];
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- projection ----------
  const WORLD = { w: 1760, h: 830 };
  const TILT = 0.62;      // how much the ground is foreshortened
  const S = 10.5;         // hexagon size, centre to corner
  const ROOF = 0.86;      // towers fill 86% of their lot; the rest is street
  const rad = (d) => (d * Math.PI) / 180;
  const n0 = (Math.sin(rad(29.5)) + Math.sin(rad(45.5))) / 2, cc = Math.cos(rad(29.5)) ** 2 + 2 * n0 * Math.sin(rad(29.5));
  const rho = (lat) => Math.sqrt(cc - 2 * n0 * Math.sin(rad(lat))) / n0;
  const MAP = 2060;       // Albers equal-area, scaled to the world; stretched a little north to south to make room
  const albers = ([lon, lat]) => { const t = n0 * rad(lon + 96), r = rho(lat); return [WORLD.w * 0.485 + MAP * r * Math.sin(t), 398 + MAP * 0.74 * (r * Math.cos(t) * -1 + rho(38.4)) * -1]; };

  // A hand-simplified outline of the lower 48, cut like model board. For orientation only.
  const LAND = [[-124.7, 48.4], [-123, 48.3], [-122.8, 49], [-116, 49], [-109, 49], [-102, 49], [-95.2, 49], [-94.6, 48.7], [-92, 48.3], [-89.6, 48], [-88.4, 48.2], [-84.8, 46.8], [-84.1, 46], [-83.4, 45.2], [-82.5, 43], [-83.1, 42.1], [-82.7, 41.6], [-81.2, 41.8], [-79, 42.7], [-79.1, 43.3], [-76.6, 43.6], [-75, 45], [-71.5, 45], [-70.3, 45.9], [-70, 46.7], [-69.2, 47.4], [-68.3, 47.3], [-67.8, 45.7], [-67, 44.8], [-69, 44], [-70.6, 43.1], [-70.8, 42.3], [-70, 41.7], [-71.4, 41.4], [-73.6, 41], [-72, 41], [-73.9, 40.5], [-74.2, 39.5], [-75, 38.8], [-75.9, 37.1], [-75.7, 35.3], [-77.8, 34], [-79.2, 33.2], [-81.1, 31.9], [-81.4, 30.5], [-80.6, 28.4], [-80.1, 26.7], [-80.4, 25.2], [-81.7, 25.9], [-82.8, 27.8], [-82.8, 29], [-84, 30], [-85.4, 29.7], [-87.5, 30.3], [-89.4, 30.3], [-89.2, 29.2], [-91, 29.2], [-93.8, 29.7], [-95.2, 29], [-97.2, 27.7], [-97.2, 26], [-99.1, 26.4], [-100.3, 28.3], [-101.4, 29.8], [-103.1, 29], [-104.6, 29.8], [-106.5, 31.8], [-108.2, 31.8], [-108.2, 31.3], [-111, 31.3], [-114.8, 32.5], [-117.1, 32.5], [-118.4, 33.8], [-120.6, 34.6], [-122, 36.7], [-123.7, 38.9], [-124.4, 40.4], [-124.1, 42], [-124.5, 42.9], [-124, 46.2]];
  const LAKE = [[-87.6, 41.7], [-87.8, 43], [-87.6, 44.6], [-86.9, 45.6], [-85.2, 45.9], [-85.6, 44.8], [-86.4, 43.8], [-86.4, 42.3]];

  // ---------- model ----------
  // Lots on a hexagonal grid, filled outward from the centre; the tallest tower takes the middle lot.
  const grid = [];
  for (let q = -6; q <= 6; q++) for (let r = -6; r <= 6; r++) grid.push([1.5 * q, SQ3 * (r + q / 2)]);
  function lots(n) {
    let best = null;
    for (const c of [[0, 0], [0.75, SQ3 / 4], [0, SQ3 / 2], [0.5, SQ3 / 2]]) { // middle of a lot, an edge, or a corner
      const L = grid.map(([x, y]) => [x - c[0], y - c[1]]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || a[1] - b[1]).slice(0, n);
      const spread = L.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2, 0);
      if (!best || spread < best.spread - 1e-6) best = { spread, L };
    }
    return best.L;
  }
  const HMAX = 104;
  const cities = C.states.map((s) => {
    const towers = s.d.map(([num, D, R, O, won, who, flags, sex, born, born2]) => ({ num, D, R, O, T: D + R + O, won: won || "U", who, flags, sex: sex || "U", born, born2, gen: born ? GEN.findLast((g) => born > g[4])[0] : "U" }))
      .sort((a, b) => b.T - a.T);
    const L = lots(towers.length);
    towers.forEach((t, i) => { t.gx = L[i][0] * S; t.gy = L[i][1] * S * TILT; t.rank = i; });
    return { ...s, n: towers.length, towers };
  });
  const all = cities.flatMap((c) => c.towers.map((t) => Object.assign(t, { c })));
  // Two things a tower's height can mean. Each has its own scale, shown by the outlined key block.
  // Residents are the state's population shared equally among its districts, not a count for each one.
  const SIZE = {
    votes: { of: (t) => t.T, key: 300000, unit: "votes", how: "Each tower is one House district. The taller it is, the more people voted there." },
    residents: { of: (t) => t.c.pop / t.c.n, key: 750000, unit: "residents", how: "Districts are drawn to equal population, so each skyline goes flat (state averages)." },
  };
  for (const m of Object.values(SIZE)) m.top = Math.max(...all.map(m.of));
  let size = "votes";
  const height = (v, m = size) => Math.max(2, (v / SIZE[m].top) * HMAX), target = (t, m = size) => height(SIZE[m].of(t), m);

  // ---------- placing the cities ----------
  // Start each city at its state's real position, then push overlapping ones apart (like a cartogram).
  // Boxes include the towers' height and the name, so no city hides its neighbour.
  const NAMEH = 24; // includes slack for snapping to the hexagons
  for (const c of cities) {
    const xs = c.towers.map((t) => t.gx), ys = c.towers.map((t) => t.gy);
    c.foot = Math.max(...ys) + (S * SQ3 * TILT) / 2;
    c.half = Math.max(Math.max(...xs) + S, -Math.min(...xs) + S, c.name.length * 3.5 + 2) + 3;
    c.up = Math.max(...c.towers.map((t) => Math.max(target(t, "votes"), target(t, "residents")) - t.gy)) + (S * SQ3 * TILT) / 2 + 2;
    c.down = c.foot + NAMEH;
    c.home = c.at ? albers(c.at) : c.st === "AK" ? [112, 738] : [226, 738];
    c.x = c.home[0]; c.y = c.home[1] + (c.up - c.down) / 2 * 0.5;
    c.hx = c.x; c.hy = c.y;
  }
  for (let it = 0; it < 1800; it++) {
    const pull = it < 900 ? 0.02 : 0;
    for (const c of cities) { c.x += (c.hx - c.x) * pull; c.y += (c.hy - c.y) * pull; }
    for (let i = 0; i < cities.length; i++) for (let j = i + 1; j < cities.length; j++) {
      const a = cities[i], b = cities[j];
      const ox = a.half + b.half - Math.abs(a.x - b.x);
      const ma = a.y + (a.down - a.up) / 2, mb = b.y + (b.down - b.up) / 2;
      const oy = (a.up + a.down + b.up + b.down) / 2 - Math.abs(ma - mb);
      if (ox <= 0 || oy <= 0) continue;
      // separate them in the direction their real states lie, unless that takes much further
      const dx = Math.abs(a.hx - b.hx), dy = Math.abs(a.hy - b.hy), l = Math.hypot(dx, dy) || 1;
      if (ox / (0.25 + dx / l) < oy / (0.25 + dy / l)) { const d = (ox / 2) * (a.hx < b.hx ? -1 : 1) * 0.5; a.x += d; b.x -= d; }
      else { const d = (oy / 2) * (a.hy < b.hy ? -1 : 1) * 0.5; a.y += d; b.y -= d; }
    }
    for (const c of cities) {
      c.x = Math.min(WORLD.w - c.half - 4, Math.max(c.half + 4, c.x));
      c.y = Math.min(WORLD.h - c.down - 4, Math.max(c.up + 4, c.y));
    }
  }

  // Snap every city to the printed hexagons, so each tower stands exactly on a space.
  const HH = SQ3 * S * TILT;
  for (const c of cities) {
    const t = c.towers[0], q = Math.round((c.x + t.gx) / (1.5 * S)), k = Math.round((c.y + t.gy) / HH - q / 2);
    c.x = 1.5 * S * q - t.gx; c.y = HH * (k + q / 2) - t.gy;
  }

  // ---------- drawing ----------
  const svg = $("map");
  const el = (tag, at, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; parent.appendChild(e); return e; };
  const poly = (pts) => "M" + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L") + "Z";
  const corner = (a, r = S * ROOF) => [r * Math.cos(rad(a)), r * Math.sin(rad(a)) * TILT];
  const HEX = [0, 60, 120, 180, 240, 300].map((a) => corner(a)), LOT = [0, 60, 120, 180, 240, 300].map((a) => corner(a, S * 1.16));
  const shift = (P, x, y) => P.map((p) => [p[0] + x, p[1] + y]);

  const defs = el("defs", {}, svg);
  const pattern = (id, w, h) => el("pattern", { id, width: w, height: h, patternUnits: "userSpaceOnUse" }, defs);
  // paper.webp is a scanned sheet turned into a transparent overlay. Mirroring it hides the joins.
  const PW = 640, PH = Math.round((PW * 1352) / 1737), sheet = pattern("paper", PW * 2, PH * 2);
  for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]])
    el("image", { href: "paper.webp", width: PW, height: PH, transform: `translate(${x < 0 ? PW * 2 : 0} ${y < 0 ? PH * 2 : 0}) scale(${x} ${y})` }, sheet);
  el("path", { d: `M${0.5 * S} ${HH / 2}L${S} 0H${2 * S}L${2.5 * S} ${HH / 2}L${2 * S} ${HH}H${S}ZM0 ${HH / 2}H${0.5 * S}M${2.5 * S} ${HH / 2}H${3 * S}`, class: "hexline" }, pattern("hexes", 3 * S, HH));

  const gMap = el("g", {}, svg), coast = poly(LAND.map(albers)), lake = poly(LAKE.map(albers));
  el("path", { d: coast + lake, class: "landtop", "fill-rule": "evenodd" }, gMap);
  el("path", { d: coast + lake, fill: "url(#hexes)", "fill-rule": "evenodd", class: "grid" }, gMap);
  const gKey = el("g", { class: "keypiece", transform: `translate(${WORLD.w - 150} ${WORLD.h - 48})` }, gMap);
  function drawKey() {
    gKey.textContent = "";
    const n = SIZE[size].key, kh = height(n), top = shift(HEX, 0, -kh);
    el("path", { d: poly([HEX[0], HEX[1], HEX[2], HEX[3], top[3], top[2], top[1], top[0]]) + `M${top[1]}L${HEX[1]}M${top[2]}L${HEX[2]}` }, gKey);
    el("path", { d: poly(top), class: "roof" }, gKey);
    el("text", { x: 16, y: -kh / 2 - 3 }, gKey, fmt(n)); el("text", { x: 16, y: -kh / 2 + 12 }, gKey, SIZE[size].unit);
  }
  const gShade = el("g", { class: "shade" }, svg), gCity = el("g", {}, svg);
  cities.sort((a, b) => a.y - b.y); // back to front
  for (const c of cities) {
    c.g = el("g", { class: "city", "data-st": c.st, tabindex: 0, role: "button", "aria-label": `${c.name}, ${c.n} ${c.n === 1 ? "district" : "districts"}`, transform: `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})` }, gCity);
    c.lot = el("path", { d: c.towers.map((t) => poly(shift(LOT, t.gx, t.gy))).join(""), class: "lot" }, c.g);
    c.shade = el("path", { transform: `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`, class: "cast" }, gShade);
    for (const t of [...c.towers].sort((a, b) => a.gy - b.gy || a.gx - b.gx)) {
      t.g = el("g", { class: "tower", "data-n": t.num }, c.g);
      t.f = ["sw", "s", "se", "roof"].map((k) => el("path", { class: k }, t.g));
      t.lab = el("text", { class: "num" }, t.g, c.n === 1 ? "" : +t.num);
      t.h = still ? target(t) : 2;
    }
    c.label = el("text", { class: "name", y: (c.foot + 13).toFixed(1) }, c.g, c.name);
  }
  el("rect", { x: -2000, y: -2000, width: 5760, height: 4830, fill: "url(#paper)", class: "paper" }, svg); // one sheet of paper over map and towers alike
  // shadows fall to the lower right, as long as the tower is tall
  function raise(c) {
    let sh = "";
    for (const t of c.towers) {
      const base = shift(HEX, t.gx, t.gy), top = shift(HEX, t.gx, t.gy - t.h), side = (i) => poly([base[i], base[i + 1], top[i + 1], top[i]]);
      t.f[2].setAttribute("d", side(0)); t.f[1].setAttribute("d", side(1)); t.f[0].setAttribute("d", side(2));
      t.f[3].setAttribute("d", poly(top));
      t.lab.setAttribute("x", t.gx.toFixed(1)); t.lab.setAttribute("y", (t.gy - t.h).toFixed(1));
      const far = shift(base, t.h * 0.34, t.h * 0.1);
      sh += poly([base[2], base[3], base[4], base[5], far[5], far[0], far[1], far[2]]);
    }
    c.shade.setAttribute("d", sh);
  }
  let run = 0, view = "party", only = null; // only: the one group picked in the legend
  function build(ms) {
    const id = ++run, t0 = performance.now();
    for (const t of all) t.from = t.h;
    const ease = (u) => 1 - (1 - u) ** 3;
    const step = (now) => {
      if (id !== run) return;
      let busy = false;
      for (const c of cities) {
        for (const t of c.towers) {
          const u = ms ? Math.min(1, Math.max(0, (now - t0 - t.rank * 9) / ms)) : 1;
          if (u < 1) busy = true;
          t.h = t.from + ((only && t.k !== only ? 3 : target(t)) - t.from) * ease(u);
        }
        raise(c);
      }
      if (busy) requestAnimationFrame(step);
    };
    if (still || !ms || document.hidden) { ms = 0; step(t0); } else requestAnimationFrame(step);
  }

  // ---------- colour ----------
  // Each group gets a light roof and three darker sides, all mixed from one colour.
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (h, to, k) => `rgb(${rgb(h).map((v, i) => Math.round(v + (to[i] - v) * k))})`;
  const white = [255, 252, 240], dark = [22, 20, 34];
  const count = (k, p) => all.filter((t) => VIEWS[view].of(t) === k && (!p || t.won === p)).length;
  const split = (k) => `${count(k, "D")} Democrats and ${count(k, "R")} Republicans`;
  const few = (n) => ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"][n] || n;
  const FINDING = {
    party: () => `Democrats won ${count("D")} of 435 House seats in 2026, past the 218 needed for a majority.`,
    gender: () => `Women won ${count("W")} of 435 House seats in 2026: ${split("W")}.`,
    generation: () => { const top = GEN.reduce((a, g) => (count(g[0]) > count(a[0]) ? g : a)); return `${top[1]} won the most House seats in 2026, ${count(top[0])} of 435. ${few(count("Z"))} winners are Gen Z.`; },
  };
  const groups = () => [...VIEWS[view].keys, NONE].map((k) => [...k.slice(0, 4), count(k[0])]).filter((k) => k[4]);
  function setView(v) {
    const was = only;
    view = v; only = null;
    document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v));
    const G = groups();
    $("paint").textContent = G.map(([k, , , c]) => `.k-${k} .roof{fill:${mix(c, white, 0.36)};stroke:${mix(c, white, 0.66)}}.k-${k} .sw{fill:${c};stroke:${c}}.k-${k} .s{fill:${mix(c, dark, 0.2)};stroke:${mix(c, dark, 0.2)}}.k-${k} .se{fill:${mix(c, dark, 0.42)};stroke:${mix(c, dark, 0.42)}}`).join("");
    for (const t of all) { t.k = VIEWS[v].of(t); t.g.setAttribute("class", `tower k-${t.k}`); }
    $("finding").textContent = FINDING[v]();
    $("legend").innerHTML = G.map(([k, name, range, c, n]) => `<button data-k="${k}" aria-pressed="false"><i style="background:${c}"></i>${name} <b>${n}</b>${range ? ` <small>${range}</small>` : ""}</button>`).join("");
    $("bar").innerHTML = G.map(([k, , , c, n]) => `<i data-k="${k}" style="flex:${n};background:${c}"></i>`).join("");
    show(null);
    if (was) build(450);
    if (open) fill(open);
  }
  function setSize(m) {
    size = m;
    document.querySelectorAll("[data-size]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.size === m));
    $("how").textContent = SIZE[m].how;
    drawKey(); build(650);
    if (open) fill(open);
  }
  // Show one group and turn the rest into plain, unpainted blocks
  function show(k) {
    svg.classList.toggle("only", !!k);
    for (const t of all) t.g.classList.toggle("on", t.k === k);
    document.querySelectorAll("#bar i").forEach((b) => b.classList.toggle("off", !!k && b.dataset.k !== k));
    document.querySelectorAll("#legend button").forEach((b) => { b.setAttribute("aria-pressed", b.dataset.k === only); b.classList.toggle("off", !!k && b.dataset.k !== k); });
  }
  // Picking a group also sinks the others to the ground, so no chosen tower is hidden behind a taller one
  const pick = (k) => { only = k; show(k); build(450); };
  const keyAt = (e) => e.target.closest?.("[data-k]")?.dataset.k;
  for (const id of ["legend", "bar"]) {
    $(id).addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") show(keyAt(e) || only); });
    $(id).addEventListener("pointerleave", () => show(only));
    $(id).addEventListener("click", (e) => { const k = keyAt(e); if (k) pick(only === k ? null : k); });
  }

  // ---------- camera ----------
  let cam = null, W = 1, H = 1, flight = 0;
  const fitted = () => { const small = W < 700, k = small ? H / (WORLD.h + 20) : Math.min(W / (WORLD.w + 24), H / (WORLD.h + 20)); return { x: small ? WORLD.w * 0.8 : WORLD.w / 2, y: WORLD.h / 2, k }; };
  const scale = () => (cam ? cam.k : 1);
  function look(c) {
    cam = c;
    const close = cam.k > fitted().k * 1.15, slack = close ? 260 : 14; // how far past the map the camera may look
    const lim = (v, half, max) => (half * 2 >= max + slack * 2 ? max / 2 : Math.min(max + slack - half, Math.max(half - slack, v)));
    cam.x = lim(cam.x, W / cam.k / 2, WORLD.w); if (close) cam.y = lim(cam.y, H / cam.k / 2, WORLD.h); else cam.y = WORLD.h / 2;
    svg.setAttribute("viewBox", `${cam.x - W / cam.k / 2} ${cam.y - H / cam.k / 2} ${W / cam.k} ${H / cam.k}`);
    svg.style.setProperty("--name", Math.min(17, Math.max(12.5 / Math.max(1, cam.k * 0.75), 9 / cam.k)) + "px");
    svg.classList.toggle("close", cam.k > 0.95 && cam.k > fitted().k * 1.15);
    const brief = cam.k < 0.7; // too small for full names: use postal codes
    if (brief !== look.brief) { look.brief = brief; for (const x of cities) x.label.textContent = brief ? x.st : x.name; }
    $("back").hidden = cam.k < fitted().k * 1.15;
  }
  function fly(to) {
    const id = ++flight, a = { ...cam }, t0 = performance.now();
    if (still || document.hidden) return look(to);
    const step = (now) => {
      if (id !== flight) return;
      const u = Math.min(1, (now - t0) / 600), e = u * u * (3 - 2 * u), k = a.k * (to.k / a.k) ** e;
      const m = Math.abs(to.k - a.k) < 1e-6 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / to.k); // keeps the path straight while zooming
      look({ k, x: a.x + (to.x - a.x) * m, y: a.y + (to.y - a.y) * m });
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  let open = null;
  function fill(c) {
    const v = c.towers.filter((t) => t.T), hi = v[0], lo = v.at(-1), sum = v.reduce((s, t) => s + t.T, 0), notes = [];
    const rows = groups().map(([k, name, , col]) => [name, col, c.towers.filter((t) => t.k === k).length]).filter((x) => x[2]);
    if (c.towers.some((t) => t.flags & 4)) notes.push("District 10 had one candidate and no votes were reported, so its tower is a slab.");
    const solo = c.towers.filter((t) => t.flags & 2 && !(t.flags & 4)).length;
    if (solo) notes.push(`${solo} ${solo === 1 ? "race" : "races"} had no Democrat or no Republican, which can lower the count.`);
    if (c.towers.some((t) => t.won === "U")) notes.push("Undecided seats go to a runoff on December 12.");
    const dl = [...(c.n > 1 ? [["Most votes", `${fmt(hi.T)} (District ${+hi.num})`], ["Fewest votes", `${fmt(lo.T)} (District ${+lo.num})`]] : [["Votes", fmt(sum)]]), ...(size === "residents" ? [["Residents per district (average)", fmt(c.pop / c.n)]] : []), ["Votes per 100 residents", Math.round((sum / v.length / (c.pop / c.n)) * 100)]];
    $("card").innerHTML = `<h2>${esc(c.name)}</h2><ul>${rows.map(([n, col, k]) => `<li><i style="background:${col}"></i>${n} <b>${k}</b></li>`).join("")}</ul><dl>${dl.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>` + notes.map((n) => `<p>${n}</p>`).join("");
  }
  function visit(c) {
    open = c;
    cities.forEach((x) => x.g.classList.toggle("open", x === c));
    svg.classList.toggle("focus", !!c);
    $("card").hidden = !c;
    if (!c) return fly(fitted());
    fill(c);
    // on narrow screens the card sits below the city; frame the city in what's left
    const below = innerWidth <= 1000 ? $("card").offsetHeight + 16 : 0, room = H - below;
    const k = Math.min(6, Math.max(fitted().k, Math.min((W * 0.72) / (c.half * 2), (room * (below ? 0.86 : 0.62)) / (c.up + c.down))));
    fly({ k, x: c.x, y: c.y + (c.down - c.up) / 2 + below / 2 / k });
  }

  // ---------- pointer ----------
  const tip = $("tip");
  const at = (e) => { const g = e.target.closest?.(".city"), t = e.target.closest?.(".tower"); const c = g && cities.find((x) => x.st === g.dataset.st); return { c, t: t && c.towers.find((x) => x.num === t.dataset.n) }; };
  let lit = null;
  const light = (t) => { if (lit !== t) { lit?.g.classList.remove("lit"); t?.g.classList.add("lit"); lit = t; } };
  function hint(e) {
    const { c, t } = at(e);
    light(t || null);
    if (!c) { tip.hidden = true; return; }
    if (t) {
      const share = t.T && t.won !== "U" ? `, ${((t[t.won] / t.T) * 100).toFixed(1)}%` : "";
      tip.innerHTML = `<b>${esc(c.name)}${c.n > 1 ? " " + +t.num : ""}</b><span>${t.won !== "U" ? `${esc(t.who)} (${t.won})${share}` : "Undecided: runoff December 12"}</span><span>${t.T ? fmt(t.T) + " votes" : "No votes reported"}</span>${size === "residents" ? `<span>About ${fmt(Math.round(c.pop / c.n / 1000) * 1000)} residents (state average)</span>` : ""}${t.born ? `<span>${t.sex === "W" ? "Woman" : "Man"}, ${GEN.find((g) => g[0] === t.gen)[1]}, born ${t.born}${t.born2 ? " or " + t.born2 : ""}</span>` : ""}`;
    } else tip.innerHTML = `<b>${esc(c.name)}</b><span>${c.n} ${c.n === 1 ? "district" : "districts"}</span>`;
    tip.hidden = false;
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 16)) + "px";
    tip.style.top = (e.clientY + 20 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 14 : e.clientY + 20) + "px";
  }
  const ptr = new Map(); let moved = false, pinch = 0;
  svg.addEventListener("pointerdown", (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = false; pinch = 0; });
  svg.addEventListener("pointermove", (e) => {
    const p = ptr.get(e.pointerId);
    if (!p) { if (e.pointerType === "mouse") hint(e); return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) { moved = true; svg.setPointerCapture(e.pointerId); tip.hidden = true; light(null); }
    flight++;
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch = d;
    } else look({ k: cam.k, x: cam.x - dx / cam.k, y: cam.y - dy / cam.k });
  });
  const lift = (e) => { ptr.delete(e.pointerId); pinch = 0; };
  svg.addEventListener("pointerup", lift); svg.addEventListener("pointercancel", lift);
  svg.addEventListener("pointerleave", () => { tip.hidden = true; light(null); });
  svg.addEventListener("click", (e) => {
    if (moved) { moved = false; return; }
    const { c } = at(e);
    if (c && c === open) hint(e); else { visit(c || null); tip.hidden = true; }
  });
  function zoom(f, cx, cy) {
    const r = svg.getBoundingClientRect(), k = Math.min(7, Math.max(fitted().k, cam.k * f));
    const px = (cx - r.left - W / 2), py = (cy - r.top - H / 2);
    look({ k, x: cam.x + px / cam.k - px / k, y: cam.y + py / cam.k - py / k });
  }
  svg.addEventListener("wheel", (e) => { e.preventDefault(); flight++; zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY); }, { passive: false });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") { visit(null); if (only) pick(null); }
    const c = (e.key === "Enter" || e.key === " ") && at(e).c;
    if (c) { e.preventDefault(); visit(c); }
  });

  // ---------- controls ----------
  document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => setView(b.dataset.view)));
  document.querySelectorAll("[data-size]").forEach((b) => (b.onclick = () => setSize(b.dataset.size)));
  $("back").onclick = () => visit(null);
  $("asof").textContent = new Date(C.updated).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const fit = () => {
    const r = $("stage").getBoundingClientRect();
    if (!r.width || !r.height || (r.width === W && r.height === H)) return;
    W = r.width; H = r.height;
    look(fitted()); if (open) visit(open);
  };
  fit();
  new ResizeObserver(fit).observe($("stage"));
  for (const c of cities) raise(c);
  setView("party");
  setSize("votes");
  window.__city = { cities, setView, setSize, visit: (st) => visit(cities.find((c) => c.st === st) || null), finish: () => build(0), cam: () => cam };
})();
