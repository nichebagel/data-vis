// Arcs over a line of years. x is time; an arc is as wide as the thing lasted. Foreign powers rise above the years,
// Cuba's own governments and risings hang below. On narrow screens the whole plate turns: time runs down the page.
(function () {
  const $ = (s) => document.querySelector(s), NS = "http://www.w3.org/2000/svg", plate = $("#plate");
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
  const year = (s) => { const [y, m, d] = s.split("-").map(Number), a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1); return y + (Date.UTC(y, m - 1, d) - a) / (b - a); };
  const NOW = year(window.NOW), ALL = [1026, 2027], LATE = [1866, 2027], BAND = 11;
  const items = window.CUBA.map((c) => ({ ...c, a: c.from ? year(c.from) : -3000, b: c.to ? year(c.to) : NOW, going: !c.to, open: !c.from }));
  items.forEach((c) => { c.brief = c.b - c.a < 1; c.span = c.b - c.a; });

  // Coast inset
  const C = window.COAST, coast = $("#coast");
  coast.setAttribute("viewBox", `0 0 ${C.w} ${C.h}`);
  el("path", { d: C.d }, coast);
  el("line", { x1: C.key[0], y1: C.key[1], x2: C.cuba[0], y2: C.cuba[1] }, coast);
  const lab = (x, y, t, anchor) => (el("text", { x, y, "text-anchor": anchor || "start" }, coast).textContent = t);
  lab(C.key[0] - 8, (C.key[1] + C.cuba[1]) / 2 + 4, "90 miles", "end"); lab(C.key[0] - 22, 26, "florida", "end"); lab(C.gtmo[0] - 104, C.gtmo[1] + 1, "cuba", "end");

  // Lines, longest first so short ones sit on top and can be reached
  const axis = el("g", { class: "axis" }, plate), span = el("rect", { id: "span" }, plate);
  const sideUp = el("text", { class: "side" }, plate), sideDown = el("text", { class: "side" }, plate);
  sideUp.textContent = "foreign powers"; sideDown.textContent = "Cuba’s own";
  for (const c of [...items].sort((p, q) => q.span - p.span)) {
    c.g = el("g", { class: `g ${c.kind}` }, plate);
    c.lead = el("path", { class: "lead" }, c.g); c.line = el("path", { class: "l" }, c.g); c.hit = el("path", { class: "hit" }, c.g);
    c.t = el("text", {}, c.g); c.t.textContent = c.name;
    c.g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pick(c); });
    c.g.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") pick(null); });
    c.g.addEventListener("click", (e) => { e.stopPropagation(); pick(c); });
  }
  plate.addEventListener("click", () => pick(null));

  const cluster = el("text", { class: "cluster", "text-anchor": "end" }, plate); cluster.textContent = "the united states"; cluster.style.pointerEvents = "none";
  const turned = matchMedia("(max-width: 760px)"), words = () => { $(".over").textContent = turned.matches ? "Left of" : "Above"; $(".under").textContent = turned.matches ? "To the right" : "Below"; };
  turned.addEventListener("change", words); words();

  let dom = [...ALL], zoom = 0, sel = null, raf = 0; // zoom runs 0 (a thousand years) to 1 (since 1866)
  function draw() {
    const W = plate.clientWidth, H = plate.clientHeight, tall = innerWidth <= 760;
    const L = tall ? H : W, p0 = tall ? 16 : 32, p1 = tall ? 16 : 32;
    const mid = tall ? W * 0.5 : H * 0.5, room = tall ? W / 2 - BAND - 24 : Math.min(H * 0.5 - 40, 400);
    const down = tall ? room : Math.min(room, H * 0.5 - 118); // keep clear of the reading text
    const S = (t) => p0 + ((t - dom[0]) / (dom[1] - dom[0])) * (L - p0 - p1);
    const P = (s, h, side) => { const o = (side === "up" ? -1 : 1) * (BAND + h); return tall ? [mid + o, s] : [s, mid + o]; };
    const at = (s, h, side) => P(s, h, side).map((v) => v.toFixed(1)).join(" ");
    const rise = (w, side) => { const R = side === "up" ? room : down; return R * (1 - Math.exp(-w / 2 / R)); }; // long arcs flatten out instead of leaving the page

    const placed = [];
    for (const c of items) {
      const s0 = S(c.a), s1 = S(c.b), w = s1 - s0, base = tall ? 26 : 34;
      const lift = c.zoom && !tall ? c.zoom[0] : 0, h = c.brief ? base + (Math.max(lift, base) - base) * zoom : rise(w, c.side);
      let d, apex;
      if (c.brief) { d = `M${at(s0, 0, c.side)}L${at(s0, h, c.side)}`; apex = s0; }
      else {
        const pts = [], n = 72; // half an ellipse; a quarter if one end is open
        const from = c.open ? Math.PI / 2 : Math.PI, to = c.going ? Math.PI / 2 : 0, full = c.open || c.going ? w : w / 2, mids = c.open ? Math.max(s0, S(ALL[0])) : c.going ? s1 : s0 + w / 2;
        const r = c.open ? s1 - mids : full;
        const top = c.open ? rise(r * 1.6, c.side) : h;
        for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; pts.push(at(mids + r * Math.cos(a), top * Math.sin(a), c.side)); }
        d = "M" + pts.join("L"); apex = mids; c.top = top;
      }
      c.line.setAttribute("d", d); c.hit.setAttribute("d", d);
      const hh = c.brief ? h : c.top, seen = s1 > p0 - 2;
      c.g.style.display = seen ? "" : "none";

      // Labels: a few in the thousand-year view, nearly all once opened
      const wide = Math.max(0, 1 - zoom * 2.5), late = Math.max(0, zoom * 2.5 - 1.5), big = c.zoom && (!tall || (!c.brief && c.span > 20));
      const show = c === sel && !tall && !(big && zoom === 1) && !(c.wide && !zoom) ? 1 : Math.max(c.wide === 1 || (c.wide && !tall) ? wide : 0, big ? late : 0);
      c.t.style.opacity = show; c.t.style.display = show ? "" : "none";
      const z = zoom > 0.5 && c.zoom ? c.zoom : [zoom < 0.5 && c.wide > 1 ? c.wide : 0, 0], lifted = !tall && z[0] > hh ? z[0] : 0;
      let anchor = (zoom > 0.5 && z[2]) || "middle", s = apex + (tall ? 0 : z[1] || 0), off = (lifted || hh) + 6;
      if (c.open) { anchor = "start"; s = tall ? apex : p0; }
      if (c.going && !c.brief) { anchor = "end"; }
      if (c === sel && !z[2] && !c.open && apex > L - 90) anchor = "end";
      let [x, y] = P(s, off, c.side);
      if (tall) { // names stay inside the plate, over their own line
        const half = c.t.getComputedTextLength() / 2 + 6; anchor = "middle"; const lo = c.side === "up" ? half : mid + BAND + half, hi = c.side === "up" ? mid - BAND - half : W - half;
        x = Math.max(half, Math.min(W - half, Math.min(hi, Math.max(lo, x)))); y = Math.min(H - 12, Math.max(16, s + 4)) - (c.name === "Guantánamo Bay" ? 26 : 0);
      } else if (c.side === "down") y += 9;
      c.t.setAttribute("x", x.toFixed(1)); c.t.setAttribute("y", y.toFixed(1)); c.t.setAttribute("text-anchor", anchor);
      c.lead.setAttribute("d", lifted && !c.brief && show ? `M${at(apex, hh, c.side)}L${at(apex, lifted, c.side)}` : ""); c.lead.style.opacity = late;
      if (show) placed.push({ c, x, y, anchor });
    }
    // Where two names would collide, the more important one stays; the other still shows on hover
    const rank = { us: 0, own: 1, other: 2, rising: 3 }, kept = tall ? [] : [[0, 0, 392, 134]];
    for (const { c, x, y, anchor } of placed.sort((p, q) => (q.c === sel) - (p.c === sel) || rank[p.c.kind] - rank[q.c.kind] || q.c.span - p.c.span)) {
      const w = c.t.getComputedTextLength(), l = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x, box = [l - 4, y - 10, l + w + 4, y + 3];
      if (l < 4 || kept.some((k) => box[0] < k[2] && k[0] < box[2] && box[1] < k[3] && k[1] < box[3])) { c.t.style.display = "none"; if (!c.brief) c.lead.style.opacity = 0; }
      else kept.push(box);
    }
    const base0 = items.find((c) => c.name === "Guantánamo Bay"), [cx, cy] = P(L - p1, base0.top + 8, "up"); // one name for the whole crush, until it opens
    cluster.style.opacity = Math.max(0, 1 - zoom * 3) * (sel ? 0.28 : 1); cluster.setAttribute("x", tall ? mid - BAND - 6 : cx); cluster.setAttribute("y", tall ? H - 1 : cy);

    // Years
    axis.replaceChildren();
    for (const side of ["up", "down"]) { const [x1, y1] = P(p0, 0, side), [x2, y2] = P(S(NOW), 0, side); el("line", { x1, y1, x2, y2 }, axis); }
    const step = zoom > 0.75 ? (tall ? 20 : 10) : zoom > 0.35 ? 50 : tall ? 200 : 100, first = Math.ceil(dom[0] / step) * step;
    const marks = zoom < 0.02 ? [1026] : []; for (let y = first; y <= 2020; y += step) if (y - dom[0] > step * 0.45 || zoom >= 0.02) marks.push(y); if (zoom < 0.02) marks.push(2026);
    for (const y of marks) {
      if (zoom < 0.02 && y === 2000) continue;
      const s = Math.min(S(y), L - p1), [x, yy] = tall ? [mid, s + 4] : [s, mid + 4];
      el("text", { x, y: yy, "text-anchor": tall ? "middle" : y === 1026 ? "start" : y === 2026 ? "end" : "middle", "font-size": 11, style: tall ? "font-size:9.5px;letter-spacing:0" : "font-size:11px" }, axis).textContent = y;
    }
    for (const [t, side] of [[sideUp, "up"], [sideDown, "down"]]) {
      const [x, y] = tall ? [side === "up" ? 18 : W - 18, H - 8] : [zoom > 0.5 ? S(1998) : p0, side === "up" ? mid - BAND - 9 : mid + BAND + 18]; // clear of the arcs in either view
      t.style.opacity = Math.abs(zoom - 0.5) * 2;
      t.setAttribute("x", x); t.setAttribute("y", y); t.setAttribute("text-anchor", tall && side === "down" ? "end" : "start");
      t.style.display = tall ? "none" : "";
    }

    // The chosen stretch, laid along the years
    span.style.display = sel ? "" : "none";
    if (sel) {
      const a = Math.max(p0, S(sel.a)), b = Math.max(a + 1.5, S(sel.b)), [x, y] = P(a, 0, sel.side), o = sel.side === "up" ? -1 : 0;
      for (const [k, v] of Object.entries(tall ? { x: x + o * 2, y: a, width: 2, height: b - a } : { x: a, y: y + o * 2, width: b - a, height: 2 })) span.setAttribute(k, v);
    }
  }

  // Reading text
  const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const when = (c) => {
    if (c.open) return "to 1511";
    const [y, m] = c.from.split("-").map(Number);
    if (c.going) return c.brief ? `since ${M[m - 1]} ${y}` : `${y} to today`;
    const [y2, m2] = c.to.split("-").map(Number);
    if (y === y2 && m === m2) return `${M[m - 1]} ${y}`;
    return y === y2 ? `${M[m - 1]} to ${M[m2 - 1]} ${y}` : `${y} to ${y2}`;
  };
  function pick(c) {
    sel = c; plate.classList.toggle("on", !!c);
    items.forEach((i) => i.g.classList.toggle("sel", i === c));
    const r = $("#read"); r.replaceChildren();
    const p = document.createElement("p");
    if (c) { const n = document.createElement("span"); n.className = "sc"; n.textContent = c.name; const i = document.createElement("i"); i.textContent = when(c); const t = document.createElement("div"); t.textContent = c.text; p.append(n, i, t); }
    else p.textContent = "Since April 1898, at least one bright line has hung over Cuba on every single day: an army, a treaty, a base or an embargo.";
    r.append(p); draw();
  }

  // Opening the last 160 years: the window narrows by equal ratios, so the zoom feels even
  function go(open) {
    cancelAnimationFrame(raf); const z0 = zoom, z1 = open ? 1 : 0, t0 = performance.now(), ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1700 * Math.abs(z1 - z0);
    $("#open").textContent = open ? "Back to a thousand years" : "Open the last 160 years"; $("#open").setAttribute("aria-pressed", open);
    coast.classList.toggle("off", open);
    if (sel) pick(null);
    const tick = (now) => {
      const k = ms ? Math.min(1, (now - t0) / ms) : 1, e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; zoom = z0 + (z1 - z0) * e;
      const wide = ALL[1] - ALL[0], w = wide * ((LATE[1] - LATE[0]) / wide) ** zoom; dom = [ALL[1] - w, ALL[1]]; draw();
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  $("#open").addEventListener("click", () => go(zoom < 0.5));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") return pick(null);
    const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!s || e.metaKey || e.altKey || e.ctrlKey) return;
    step(s); e.preventDefault();
  });
  function step(s) {
    const order = items.filter((c) => c.b > dom[0]).sort((p, q) => p.a - q.a), i = order.indexOf(sel);
    pick(order[sel ? (i + s + order.length) % order.length : s > 0 ? 0 : order.length - 1]);
  }
  $("#prev").addEventListener("click", () => step(-1)); $("#next").addEventListener("click", () => step(1));
  new ResizeObserver(draw).observe(plate);
  document.fonts.ready.then(draw);
  pick(null);

  // Is the claim in the reading text true? Every day since the war began must sit under a US line.
  let reach = year("1898-04-21"); const us = items.filter((c) => c.kind === "us").sort((p, q) => p.a - q.a);
  for (const c of us) if (c.a <= reach + 0.003) reach = Math.max(reach, c.b);
  window.__cuba = { items, pick, go, unbroken: reach >= NOW };
})();
