// Day 005 — Votes to Seats: how each state's mix of House votes becomes a fixed number of seats.
// Outer arc: states, each as long as its number of seats, split by how its people voted.
// Inner arc: the 435 seats, drawn one by one, grouped by the party that won them.
// Because both arcs are measured in seats, a band that narrows on the way in won fewer seats
// than its share of the vote, and one that widens won more.
(() => {
  const H = window.HOUSE, NS = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  const K = ["D", "O", "R"]; // left to right
  const NAME = { D: "Democrats", R: "Republicans", O: "Others" };
  const pct = (x) => (x * 100).toFixed(1) + "%";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- model ----------
  const lean = (d) => (d.D + d.R ? d.D / (d.D + d.R) : d.won === "D" ? 1 : 0);
  const states = H.states.map((s) => {
    const d = s.d.map(([num, D, R, O, won, who, flags]) => ({ num, D, R, O, T: D + R + O, won, who, flags }));
    d.sort((a, b) => lean(b) - lean(a));
    const seats = { D: 0, R: 0, O: 0, "": 0 };
    for (const x of d) seats[x.won]++;
    return { ...s, d, n: d.length, T: s.D + s.R + s.O, seats };
  });
  const byId = new Map(states.map((s) => [s.st, s]));
  const V = H.total.D + H.total.R + H.total.O;
  const N = states.reduce((n, s) => n + s.n, 0);

  // Positions run 0 (west) to 1 (east). The seat arc has a smaller radius, so one seat covers fewer
  // pixels per degree there. To keep band widths comparable end to end, a seat takes the same number
  // of pixels on both arcs; the outer arc's spare length becomes white space between states.
  const MID = 0.5; // radius of the seat arc, as a share of the outer one
  const unit = MID / N, GAP = (1 - MID) / (states.length - 1);
  let a = 0;
  const bands = [];
  for (const s of states) {
    s.a0 = a;
    for (const k of K) {
      const w = (s[k] / s.T) * s.n * unit;
      if (w) bands.push({ s, k, a0: a, a1: a + w, seats: s.seats[k] });
      a += w;
    }
    s.a1 = a; a += GAP;
  }
  // seats: Democratic, undecided, Republican; inside each party, states keep the outer arc's order
  const seats = [];
  for (const k of ["D", "O", "", "R"]) for (const s of states) {
    const b0 = seats.length / N;
    for (const d of s.d) if (d.won === k) seats.push({ s, d, k });
    const b = k && bands.find((x) => x.s === s && x.k === k);
    if (b) { b.b0 = b0; b.b1 = seats.length / N; }
  }
  bands.sort((x, y) => (y.a1 - y.a0) - (x.a1 - x.a0)); // widest first, so narrow ones stay visible

  // ---------- drawing ----------
  const svg = $("chart");
  const el = (tag, at, parent = svg, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in at) e.setAttribute(k, at[k]);
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  let hub;
  function draw() {
    const { width: W, height: Hh } = $("plot").getBoundingClientRect();
    const small = W < 600;
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    svg.textContent = "";
    const mx = small ? 30 : 116, foot = small ? 6 : 14;
    const R = Math.min(W / 2 - mx, Hh - mx - foot), cx = W / 2, cy = Math.min(Hh - foot, R + mx + (Hh - R - mx - foot) / 2);
    const ring = small ? 8 : 18;
    const ROWS = 5, COLS = N / ROWS;
    const mid = R * MID, pitch = (Math.PI * mid) / COLS;
    const ro = R - 2, ri = mid + pitch * (ROWS / 2) + (small ? 1 : 3);
    const pt = (t, r) => [cx - r * Math.cos(Math.PI * t), cy - r * Math.sin(Math.PI * t)];
    const p = (t, r) => pt(t, r).map((x) => x.toFixed(2)).join(" ");
    const arc = (t0, t1, r0, r1) => `M${p(t0, r0)}A${r0} ${r0} 0 0 1 ${p(t1, r0)}L${p(t1, r1)}A${r1} ${r1} 0 0 0 ${p(t0, r1)}Z`;

    const gB = el("g", {}), gR = el("g", {}), gS = el("g", {}), gL = el("g", {});
    // A band follows a centre line that turns while it falls inward, so it never crosses the chamber.
    // Its width is measured across that line, from votes (outer) to seats (inner).
    const px = Math.PI * R;
    const ribbon = (t0, t1, w0, w1, r1) => {
      const n = 48, L = [], Q = [], c = [];
      for (let i = 0; i <= n; i++) { const u = i / n, e = u * u * (3 - 2 * u); c.push(pt(t0 + (t1 - t0) * e, ro - (ro - r1) * u)); }
      for (let i = 0; i <= n; i++) {
        const u = i / n, e = u * u * (3 - 2 * u), w = (w1 ? w0 + (w1 - w0) * e : w0 * (1 - u * u)) / 2;
        // at the ends, square up to the arcs
        const t = i === 0 ? t0 : t1, end = i === 0 || i === n;
        let nx, ny;
        if (end) { nx = -Math.sin(Math.PI * t); ny = Math.cos(Math.PI * t); }
        else { const [x0, y0] = c[i - 1], [x1, y1] = c[i + 1], l = Math.hypot(x1 - x0, y1 - y0); nx = -(y1 - y0) / l; ny = (x1 - x0) / l; }
        L.push([c[i][0] + nx * w, c[i][1] + ny * w]); Q.push([c[i][0] - nx * w, c[i][1] - ny * w]);
      }
      return "M" + [...L, ...Q.reverse()].map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join("L") + "Z";
    };
    for (const b of bands) {
      const c = (b.a0 + b.a1) / 2, w0 = (b.a1 - b.a0) * px;
      const d = b.seats ? ribbon(c, (b.b0 + b.b1) / 2, w0, (b.b1 - b.b0) * MID * px, ri)
        : ribbon(c, c, w0, 0, ro - (ro - ri) * 0.42); // votes that won no seat run out before the chamber
      const wide = Math.min(w0, b.seats ? (b.b1 - b.b0) * MID * px : w0) > 3;
      el("path", { d, class: `m b ${b.k}${wide ? " edge" : ""}`, "data-st": b.s.st }, gB);
      el("path", { d: arc(b.a0, b.a1, R, R + ring), class: `m ${b.k}`, "data-st": b.s.st }, gR);
    }
    // seats fill column by column, so each state's seats sit where its band lands
    seats.forEach((x, i) => {
      const t = (Math.floor(i / ROWS) + 0.5) / COLS, r = mid + (2 - (i % ROWS)) * pitch;
      const [x0, y0] = pt(t, r);
      el("circle", { cx: x0.toFixed(2), cy: y0.toFixed(2), r: (pitch * 0.4).toFixed(2), class: `m seat ${x.k || "U"}`, "data-st": x.s.st, "data-d": x.d.num }, gS);
    });

    // state names: nudged apart along the arc until none overlap, with a short leader to their state
    const fs = small ? 8.5 : 11.5, lr = R + ring + (small ? 5 : 14), need = (fs * (small ? 1.35 : 1.12)) / (Math.PI * lr);
    const named = states.filter((s) => !small || s.n >= 3);
    const pos = named.map((s) => (s.a0 + s.a1) / 2);
    for (let it = 0; it < 400; it++) for (let i = 1; i < pos.length; i++) {
      const over = need - (pos[i] - pos[i - 1]);
      if (over > 0) { pos[i - 1] -= over / 2; pos[i] += over / 2; }
    }
    states.forEach((s) => el("path", { d: arc(Math.max(0, s.a0 - GAP / 2), Math.min(1, s.a1 + GAP / 2), R, R + mx), class: "hit", "data-st": s.st }, gL));
    named.forEach((s, i) => {
      const t = pos[i], flip = t > 0.5, [x, y] = pt(t, lr);
      if (!small) el("path", { d: `M${p((s.a0 + s.a1) / 2, R + ring + 2)}L${p(t, lr - 3)}`, class: "m lead", "data-st": s.st }, gL);
      el("text", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t * 180 + (flip ? 180 : 0)).toFixed(2)})`, "text-anchor": flip ? "start" : "end", dy: "0.35em", "font-size": fs, class: "m name", "data-st": s.st }, gL, small ? s.st : s.name);
    });

    const h = mid - pitch * 3;
    hub = { g: el("g", { class: "hub" }), cx, cy, h, small };
    drawHub();
  }
  function drawHub() {
    const { g, cx, cy, h, small } = hub, s = byId.get(hover || pinned);
    g.textContent = "";
    const t = (x, y, size, cls, text, anchor = "middle") => el("text", { x: cx + x * h, y: cy + y * h, "font-size": size, class: cls, "text-anchor": anchor }, g, text);
    const c = s ? s.seats : H.seats;
    t(0, -0.74, Math.max(9, h * 0.1), "htitle", s ? s.name : "The House");
    t(-0.42, -0.18, h * 0.34, "num tD", c.D);
    t(0.42, -0.18, h * 0.34, "num tR", c.R);
    t(-0.42, -0.04, Math.max(8, h * 0.068), "hlab", small ? "Dem." : "Democrats");
    t(0.42, -0.04, Math.max(8, h * 0.068), "hlab", small ? "Rep." : "Republicans");
    if (c[""]) t(0, -0.63, Math.max(8, h * 0.068), "hlab", `${c[""]} undecided`);
  }

  // ---------- the district strip ----------
  const sentence = (s) => {
    if (s.n === 1) { const w = s.d[0].won; return `One seat for the whole state. ${NAME[w]} won it with ${pct(s[w] / s.T)} of the vote.`; }
    const c = (k, of) => (s.seats[k] ? `${s.seats[k]} ${of}` : "no seats");
    const [x, y] = s.D >= s.R ? ["D", "R"] : ["R", "D"];
    const open = s.seats[""] ? ` ${s.seats[""]} seats are undecided.` : "";
    return `${NAME[x]} got ${pct(s[x] / s.T)} of the votes and ${c(x, `of ${s.n} seats`)}. ${NAME[y]} got ${pct(s[y] / s.T)} and ${c(y, s.seats[y] === 1 ? "seat" : "seats")}.${open}`;
  };
  function drawStrip() {
    const s = byId.get(hover || pinned || "TX");
    $("sname").textContent = s.name;
    $("ssay").textContent = sentence(s);
    $("pick").value = pinned || "";
    $("clear").hidden = !pinned;
    const one = s.d.some((d) => d.flags & 2), open = s.d.some((d) => d.flags & 1), none = s.d.some((d) => d.flags & 4);
    $("snote").textContent = [
      one && "Hatched districts had no Democrat or no Republican on the ballot, which skews the state's totals.",
      none && "Blank: one candidate ran unopposed, and no votes were reported.",
      open && "Grey seats go to a December 12 runoff.",
    ].filter(Boolean).join(" ");
    $("bars").style.setProperty("--n", s.n);
    $("bars").classList.toggle("many", s.n > 20);
    $("bars").innerHTML = s.d.map((d, i) => {
      const seg = K.filter((k) => d[k]).reverse().map((k) => `<i class="${k}" style="height:${(d[k] / d.T) * 100}%"></i>`).join("");
      return `<div class="dist" data-i="${i}" data-d="${d.num}"><div class="col${d.flags & 2 ? " one" : ""}">${seg}</div><b class="${d.won || "U"}"></b><span>${s.n === 1 ? "At large" : +d.num}</span></div>`;
    }).join("");
  }

  // ---------- focus ----------
  let hover = null, pinned = null;
  function paint() {
    const f = hover || pinned;
    svg.classList.toggle("focus", !!f);
    svg.querySelectorAll(".on").forEach((e) => e.classList.remove("on"));
    if (f) svg.querySelectorAll(`.m[data-st="${f}"]`).forEach((e) => e.classList.add("on"));
    drawHub(); drawStrip();
  }
  const setHover = (st) => { if (st !== hover) { hover = st; paint(); } };
  const pin = (st) => { pinned = st && st === pinned ? null : st; hover = null; paint(); };

  const tip = $("tip");
  function showTip(e, html) {
    tip.innerHTML = html; tip.hidden = false;
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + "px";
    tip.style.top = (e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 18) + "px";
  }
  const hideTip = () => { tip.hidden = true; };
  function tipFor(s, d) {
    const name = s.n === 1 ? `${s.name}, at large` : `${s.name} ${+d.num}`;
    const votes = d.T ? K.filter((k) => d[k]).map((k) => `<span><i class="${k}"></i>${NAME[k]} ${pct(d[k] / d.T)}</span>`).join("") : "<span>No votes reported</span>";
    return `<b>${esc(name)}</b>${votes}<em>${d.won ? `Seat: ${esc(d.who)} (${d.won})` : "Undecided: runoff December 12"}</em>`;
  }
  svg.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const t = e.target, st = t.dataset?.st || null;
    svg.style.cursor = st ? "pointer" : "";
    setHover(st);
    if (t.dataset?.d) { const s = byId.get(st); showTip(e, tipFor(s, s.d.find((d) => d.num === t.dataset.d))); } else hideTip();
  });
  svg.addEventListener("pointerleave", () => { setHover(null); hideTip(); });
  svg.addEventListener("click", (e) => pin(e.target.dataset?.st || null));
  const overBar = (e) => {
    const b = e.target.closest(".dist");
    if (!b) return hideTip();
    const s = byId.get(hover || pinned || "TX");
    showTip(e, tipFor(s, s.d[+b.dataset.i]));
  };
  $("bars").addEventListener("pointermove", overBar);
  $("bars").addEventListener("pointerdown", overBar);
  $("bars").addEventListener("pointerleave", hideTip);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && pinned) pin(null); });
  $("clear").onclick = () => pin(null);
  $("pick").innerHTML = `<option value="">All states</option>` + [...states].sort((x, y) => x.name.localeCompare(y.name)).map((s) => `<option value="${s.st}">${s.name}</option>`).join("");
  $("pick").onchange = (e) => { pinned = e.target.value || null; hover = null; paint(); };

  // ---------- national comparison: the same two parties, counted two ways ----------
  const row = (label, o, T, f) => `<div class="lbl">${label}</div><div class="bar">${["D", "O", "", "R"].filter((k) => o[k]).map((k) =>
    `<span class="${k || "U"}" style="flex:${o[k] / T}">${k === "D" || k === "R" ? f(o[k]) : ""}</span>`).join("")}</div>`;
  $("topline").innerHTML = row("Share of votes", H.total, V, (x) => pct(x / V)) + row("Share of seats", H.seats, N, (x) => pct(x / N));
  const multi = states.filter((s) => s.n > 1);
  $("swept").textContent = `${multi.filter((s) => s.seats.D === s.n || s.seats.R === s.n).length} of the ${multi.length}`;
  document.querySelectorAll(".asof").forEach((e) => (e.textContent = `Counts as of ${new Date(H.updated).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.`));

  // Redraw whenever the plot's own box changes: the strip below it fills in after load and can wrap.
  let rt, size = "";
  const fit = () => {
    const { width, height } = $("plot").getBoundingClientRect(), now = `${Math.round(width)}x${Math.round(height)}`;
    if (now !== size && width && height) { size = now; draw(); paint(); }
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    drawStrip(); fit();
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(fit, 60); }).observe($("plot"));
  });
  window.__house = { pin, states, bands, seats };
})();
