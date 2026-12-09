// Day 004 — Roots & Branches: a ring of genres, grouped into colour-coded families, fanning out to artists.
// Each artist is placed once (their "home" branch); hovering traces every other genre
// Wikidata files them under, as curves through the middle of the circle.
(() => {
  const D = window.GENRES;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("chart");
  const fx = document.getElementById("fx"); // unfiltered overlay for everything that animates
  let fxvp = null;
  const tip = document.getElementById("tip");
  const card = document.getElementById("card");
  const TAU = Math.PI * 2;
  const LABEL = 105; // room outside the leaf ring for artist names
  const MIN_GAP = 9; // px between neighbouring leaves

  const fmt = (n) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n);
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const pt = (a, r) => [r * Math.sin(a), -r * Math.cos(a)];
  const P = (p) => p[0].toFixed(1) + "," + p[1].toFixed(1);
  const vmax = Math.max(...Object.values(D.artists).map((a) => a.v));
  const dotR = (v) => 1.8 + 2.9 * Math.sqrt(v / vmax);

  // genre lookups
  const genre = {}; // id -> {name, fam, kind, ci}
  D.families.forEach((f, ci) => {
    f.ci = ci;
    genre[f.id] = { id: f.id, name: f.name, fam: f.id, kind: "fam", ci };
    for (const s of f.subs) genre[s.id] = { id: s.id, name: s.name, fam: f.id, kind: "sub", ci };
  });
  const col = (ci) => `var(--c${ci})`;
  // width of a family label (uppercase serif, 12px, 0.1em tracking)
  const ctx = document.createElement("canvas").getContext("2d");
  const famW = (name) => {
    ctx.font = '500 12px "EB Garamond", Georgia, serif';
    const t = name.toUpperCase();
    return ctx.measureText(t).width + t.length * 1.2;
  };

  let L = null; // current layout
  let view = { k: 1, x: 0, y: 0 };
  let hover = null, pinned = null; // {type: "art"|"genre", id}
  let vp;
  const intro = document.getElementById("intro");

  // ---------- layout ----------
  // One ring of genres, grouped by family (a coloured arc under each group);
  // each genre fans out to its artists on the outer ring.
  function layout(w, h, k) {
    // leave the intro panel its own column when the window is wide enough and it's open
    const side = w > 980 && !intro.classList.contains("collapsed") ? 330 : 0;
    let R0 = Math.max(150, Math.min(w - side, h) / 2 - LABEL), cx = side + (w - side) / 2, cy = h / 2;
    if (w < 600) { // phones: a bigger circle below the intro card, explored by panning
      R0 = 290;
      const top = intro.getBoundingClientRect().bottom - svg.getBoundingClientRect().top;
      cy = Math.max(cy, top + R0 + 60);
    }
    const R = R0 * k;
    const nSubs = D.families.reduce((s, f) => s + f.subs.length, 0);
    const SUB_GAP = 0.5, FAM_GAP = 2;
    const subR = R * 0.63, arcR = subR - 12;
    // a family's arc must be long enough for its name: pad short families with extra units
    const span = (f, per) => f.subs.reduce((t, sb) => t + Math.min(per, sb.artists.length), 0) + (f.subs.length - 1) * SUB_GAP;
    const pads = (per, units) => D.families.map((f) => Math.max(0, (famW(f.name) + 10) / ((TAU * (arcR - 15)) / units) - span(f, per) - FAM_GAP * 0.6));
    let per = 4, pad = [];
    for (; per >= 1; per--) {
      const base = D.families.reduce((s, f) => s + span(f, per), 0) + D.families.length * FAM_GAP;
      let units = base;
      for (let i = 0; i < 3; i++) { pad = pads(per, units); units = base + pad.reduce((s, x) => s + x, 0); }
      if ((TAU * R) / units >= MIN_GAP || per === 1) break;
    }
    const leaves = [], subs = [], fams = [];
    let u = FAM_GAP / 2;
    for (const f of D.families) {
      const fn = { kind: "fam", id: f.id, name: f.name, ci: f.ci, r: arcR, subs: [] };
      const fp = pad[f.ci] / 2;
      u += fp;
      for (const s of f.subs) {
        const sn = { kind: "sub", id: s.id, name: s.name, fam: fn, r: subR, leaves: [] };
        for (const a of s.artists.slice(0, per)) {
          const ln = { kind: "art", id: a, art: D.artists[a], sub: sn, fam: fn, r: R, u: u + 0.5 };
          u += 1;
          sn.leaves.push(ln); leaves.push(ln);
        }
        sn.u = sn.leaves.length ? (sn.leaves[0].u + sn.leaves.at(-1).u) / 2 : u;
        u += SUB_GAP;
        fn.subs.push(sn); subs.push(sn);
      }
      u -= SUB_GAP;
      fn.u0 = fn.subs[0].leaves[0].u - 0.5; fn.u1 = fn.subs.at(-1).leaves.at(-1).u + 0.5;
      fn.u = (fn.u0 + fn.u1) / 2;
      fn.p0 = fn.u0 - fp; fn.p1 = fn.u1 + fp; // room the label may use
      u += FAM_GAP + fp;
      fams.push(fn);
    }
    const total = u - FAM_GAP / 2;
    const ang = (x) => (x / total) * TAU;
    for (const n of [...leaves, ...subs, ...fams]) n.a = ang(n.u);
    for (const f of fams) { f.a0 = ang(f.u0); f.a1 = ang(f.u1); f.l0 = ang(f.p0 - FAM_GAP * 0.3); f.l1 = ang(f.p1 + FAM_GAP * 0.3); }
    const byGenre = {}, byArt = {};
    for (const n of [...fams, ...subs]) byGenre[n.id] = n;
    for (const n of leaves) byArt[n.id] = n;
    return { R, per, subR, arcR, leaves, subs, fams, byGenre, byArt, w, h, cx, cy };
  }

  // ---------- drawing ----------
  const fanLink = (s, c) => {
    const m = s.r + (c.r - s.r) * 0.45;
    return `M${P(pt(s.a, s.r))}C${P(pt(s.a, m))} ${P(pt(c.a, m))} ${P(pt(c.a, c.r - dotR(c.art.v) - 1))}`;
  };
  // a crossover curve from an artist to another genre, bent through the middle
  const crossLink = (leaf, g) => {
    const s = pt(leaf.a, leaf.r - dotR(leaf.art.v) - 2);
    const end = g.kind === "fam" ? g.r - 6 : g.r;
    return `M${P(s)}C${P(pt(leaf.a, L.R * 0.3))} ${P(pt(g.a, end * 0.4))} ${P(pt(g.a, end))}`;
  };
  const arcPath = (r, a0, a1) => {
    const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0, sweep = a1 > a0 ? 1 : 0;
    return `M${P(pt(a0, r))}A${r.toFixed(1)},${r.toFixed(1)} 0 ${large} ${sweep} ${P(pt(a1, r))}`;
  };
  // the other genres an artist is filed under, as layout nodes (not their own branch)
  const elsewhere = (leaf) => leaf.art.g.filter((g) => g !== leaf.sub.id && g !== leaf.fam.id && L.byGenre[g]).map((g) => L.byGenre[g]);

  function radialText(parent, a, r, text, cls, gap) {
    const deg = (a * 180) / Math.PI - 90;
    const flip = a > Math.PI;
    const g = el("g", { transform: `rotate(${deg.toFixed(2)}) translate(${r.toFixed(1)},0)` }, parent);
    const t = el("text", {
      class: cls, x: flip ? -gap : gap, dy: "0.34em",
      "text-anchor": flip ? "end" : "start", transform: flip ? "rotate(180)" : "",
    }, g);
    t.textContent = text;
    return { g, t };
  }

  function draw() {
    const r = svg.getBoundingClientRect();
    L = layout(r.width, r.height, view.k);
    stopBeams();
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    fx.innerHTML = "";
    fx.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    vp = el("g", { id: "lit" }, svg);
    fxvp = el("g", {}, fx);
    el("g", { id: "bm" }, fxvp);
    applyView();

    const defs = el("defs", {}, vp);
    const gx = el("g", {}, vp), gl = el("g", {}, vp), gh = el("g", { id: "hl" }, vp);
    const gn = el("g", {}, vp);

    // faint crossover web
    for (const lf of L.leaves) for (const g of elsewhere(lf)) el("path", { class: "xl", d: crossLink(lf, g) }, gx);

    L.fams.forEach((f, i) => {
      const c = col(f.ci);
      for (const s of f.subs) for (const lf of s.leaves) lf.link = el("path", { class: "lk", d: fanLink(s, lf), stroke: c }, gl);

      // family: a coloured arc under its genres, named along the inside of the arc
      const g = el("g", { class: "it" }, gn);
      f.dot = el("path", { class: "arc", d: arcPath(f.r, f.a0 + 0.004, f.a1 - 0.004), stroke: c }, g);
      const bottom = f.a > Math.PI / 2 && f.a < (3 * Math.PI) / 2;
      const id = `fam${i}`;
      el("path", {
        id, fill: "none",
        d: bottom ? arcPath(f.r - 8, f.l1, f.l0) : arcPath(f.r - 15, f.l0, f.l1),
      }, defs);
      const t = el("text", { class: "t-fam", dy: bottom ? "0.7em" : "0" }, g);
      const tp = el("textPath", { href: `#${id}`, startOffset: "50%", "text-anchor": "middle" }, t);
      tp.textContent = f.name;
      f.text = t;
      const hit = el("path", { class: "hit", d: arcPath(f.r - 7, f.a0, f.a1), fill: "none", stroke: "transparent", "stroke-width": 22 }, g);
      hit.style.fill = "none";
      bind(g, { type: "genre", id: f.id });
    });

    for (const lf of L.leaves) {
      const rd = dotR(lf.art.v);
      const { g, t } = radialText(gn, lf.a, lf.r, lf.art.n, "t-art", rd + 4);
      g.classList.add("it");
      lf.dot = el("circle", { class: "lf", r: rd.toFixed(1), fill: col(lf.fam.ci) }, g);
      g.insertBefore(lf.dot, t);
      const w = t.getComputedTextLength() + rd + 8;
      el("rect", { class: "hit", x: a2flip(lf.a) ? -w : -rd - 2, y: -6, width: w + rd, height: 12 }, g);
      lf.text = t;
      bind(g, { type: "art", id: lf.id });
    }
    for (const n of L.subs) {
      const [x, y] = pt(n.a, n.r);
      const g = el("g", { class: "it" }, gn);
      n.dot = el("circle", { class: "nd", cx: x.toFixed(1), cy: y.toFixed(1), r: 4, fill: col(n.fam.ci) }, g);
      const { t } = radialText(g, n.a, n.r, n.name, "t-sub", 8);
      n.text = t;
      const w = t.getComputedTextLength() + 16;
      const hit = radialText(g, n.a, n.r, "", "", 0).g;
      el("rect", { class: "hit", x: a2flip(n.a) ? -w : -6, y: -8, width: w, height: 16 }, hit);
      bind(g, { type: "genre", id: n.id });
    }
    refresh();
    if (pinned && pinned.type === "art") { lastPinFire = performance.now() - CYCLE + 600; kick(); }
  }
  const a2flip = (a) => a > Math.PI;

  // ---------- focus ----------
  function related(f) {
    const on = new Set(), self = new Set(), curves = [];
    const path = (n) => {
      on.add(n.link); on.add(n.dot); on.add(n.text);
      if (n.kind === "art") path(n.sub);
      else if (n.kind === "sub") path(n.fam);
    };
    if (f.type === "art") {
      const lf = L.byArt[f.id];
      if (!lf) return null;
      path(lf); self.add(lf.text);
      for (const g of elsewhere(lf)) {
        on.add(g.dot); on.add(g.text);
        curves.push({ d: crossLink(lf, g), c: col(genre[g.id].ci) });
      }
    } else {
      const g = L.byGenre[f.id];
      path(g); self.add(g.text);
      const inside = (lf) => (g.kind === "sub" ? lf.sub === g : lf.fam === g);
      const subIds = g.kind === "fam" ? new Set(g.subs.map((s) => s.id)) : null;
      if (subIds) for (const s of g.subs) { on.add(s.dot); on.add(s.text); }
      for (const lf of L.leaves) {
        const tagged = lf.art.g.includes(g.id) || (subIds && lf.art.g.some((x) => subIds.has(x)));
        if (inside(lf)) { on.add(lf.link); on.add(lf.dot); on.add(lf.text); }
        else if (tagged) { on.add(lf.dot); on.add(lf.text); curves.push({ d: crossLink(lf, g), c: col(lf.fam.ci) }); }
      }
    }
    return { on, self, curves };
  }

  let lit = [];
  function refresh() {
    for (const e of lit) e.classList.remove("on", "self");
    lit = [];
    const gh = svg.querySelector("#hl");
    if (!gh) return;
    gh.innerHTML = "";
    const f = hover || pinned;
    const R = f && related(f);
    svg.classList.toggle("focus", !!R);
    if (!R) return;
    for (const e of R.on) if (e) { e.classList.add("on"); lit.push(e); }
    for (const e of R.self) { e.classList.add("self"); lit.push(e); }
    for (const { d, c } of R.curves) el("path", { class: "hl", d, stroke: c }, gh);
  }

  // ---------- beams ----------
  // Passing over an artist plucks it like a string: its line wobbles, and a pulse of colour
  // runs along each crossover line to the genre it leads to, then on from that genre to the
  // other artists filed under it. Sweep across several artists to strum them; bursts overlap.
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const LAYERS = [[300, 12, 0.07, ""], [220, 7, 0.14, ""], [130, 3.5, 0.45, ""], [46, 2.2, 1, "core"]]; // dash length, width, opacity, class
  const HOP = 950, HOP2_AT = HOP * 0.85, CYCLE = 3000, PER_GENRE = 6, MAX_FULL = 8;
  const WOBBLE = 700; // ms a plucked string rings for
  let bursts = [], strings = new Map(), beamRAF = 0, lastPinFire = 0;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

  // Everything that moves lives in #fx, a separate SVG with no glow filter, so a strum never
  // makes the browser re-filter the whole chart: the beams fake their glow with stacked strokes,
  // a plucked line is a stand-in copy (the real one hides meanwhile), and arrivals are rings.
  function stopBeams() {
    cancelAnimationFrame(beamRAF);
    beamRAF = 0; bursts = [];
    for (const [lf, st] of strings) { st.path.remove(); lf.link.style.visibility = ""; }
    strings.clear();
    const gb = fx.querySelector("#bm");
    if (gb) gb.innerHTML = "";
  }
  function makeBeam(gb, d, color, reverse, start, at) {
    const g = el("g", { class: "beam", style: `--bc:${color};display:none` }, gb);
    const ps = LAYERS.map(([, w, o, cls]) => el("path", { d, stroke: color, "stroke-width": w, "stroke-opacity": o, class: cls }, g));
    const total = ps[0].getTotalLength();
    ps.forEach((e, i) => e.setAttribute("stroke-dasharray", `${LAYERS[i][0]} ${total + 300}`));
    return { g, ps, total, reverse, start, at, color, pinged: false };
  }
  function ping(b) {
    const [x, y] = b.at;
    const c = el("circle", { class: "ring", cx: x.toFixed(1), cy: y.toFixed(1), r: 4, stroke: b.color }, fxvp);
    c.addEventListener("animationend", () => c.remove());
  }
  const atNode = (n) => pt(n.a, n.r);
  function pluck(lf) {
    if (reduceMotion.matches || !lf) return;
    const gb = fx.querySelector("#bm");
    if (!gb) return;
    const now = performance.now();
    sound(lf);
    if (!strings.has(lf)) {
      const path = el("path", { class: "string", stroke: col(lf.fam.ci) }, fxvp);
      lf.link.style.visibility = "hidden";
      strings.set(lf, { t0: now, path });
    } else strings.get(lf).t0 = now;
    const full = bursts.length < MAX_FULL; // when strumming fast, skip the second hop
    const beams = [];
    for (const g of elsewhere(lf)) {
      const c = col(genre[g.id].ci);
      beams.push(makeBeam(gb, crossLink(lf, g), c, false, 0, atNode(g)));
      if (!full) continue;
      const home = g.kind === "sub" ? g.leaves.filter((o) => o !== lf) : [];
      const tagged = L.leaves.filter((o) => o !== lf && o.sub !== g && o.art.g.includes(g.id))
        .sort((p, q) => q.art.v - p.art.v).slice(0, PER_GENRE);
      for (const o of home) beams.push(makeBeam(gb, fanLink(g, o), c, false, HOP2_AT, atNode(o)));
      for (const o of tagged) beams.push(makeBeam(gb, crossLink(o, g), c, true, HOP2_AT, atNode(o)));
    }
    bursts.push({ t0: now, beams });
    kick();
  }
  // a plucked string: bend the genre→artist line sideways, decaying
  function wobble(lf, path, t) {
    const s = lf.sub, x = t / WOBBLE;
    const amp = 9 * Math.exp(-4 * x) * Math.sin(x * Math.PI * 9);
    const m = s.r + (lf.r - s.r) * 0.45, end = lf.r - dotR(lf.art.v) - 1;
    const da = amp / m; // sideways offset in px, as an angle
    path.setAttribute("d", `M${P(pt(s.a, s.r))}C${P(pt(s.a + da, m))} ${P(pt(lf.a + da, m))} ${P(pt(lf.a, end))}`);
  }
  const kick = () => { if (!beamRAF && !reduceMotion.matches) beamRAF = requestAnimationFrame(tick); };
  function tick(now) {
    // a pinned artist keeps pulsing
    const pa = pinned && pinned.type === "art" && L.byArt[pinned.id];
    if (pa && now - lastPinFire > CYCLE) { lastPinFire = now; pluck(pa); }
    for (const [lf, st] of strings) {
      const t = now - st.t0;
      if (t > WOBBLE) { st.path.remove(); lf.link.style.visibility = ""; strings.delete(lf); }
      else wobble(lf, st.path, t);
    }
    bursts = bursts.filter((bu) => {
      const t = now - bu.t0;
      if (t > HOP2_AT + HOP + 50) { for (const b of bu.beams) b.g.remove(); return false; }
      for (const b of bu.beams) {
        const x = (t - b.start) / HOP;
        if (x < 0 || x > 1) { if (b.g.style.display !== "none") b.g.style.display = "none"; continue; }
        b.g.style.display = "";
        const p = (b.reverse ? 1 - ease(x) : ease(x)) * b.total;
        b.ps.forEach((e, i) => e.setAttribute("stroke-dashoffset", (LAYERS[i][0] / 2 - p).toFixed(1)));
        b.g.style.opacity = Math.min(1, x * 5, (1 - x) * 5).toFixed(2);
        if (x > 0.92 && !b.pinged) { b.pinged = true; ping(b); }
      }
      return true;
    });
    beamRAF = bursts.length || strings.size || pa ? requestAnimationFrame(tick) : 0;
  }

  // ---------- sound ----------
  // A soft plucked note per strum, pitched by where the artist sits on the circle
  // (a pentatonic scale running clockwise), so sweeping around plays a rising run.
  // Browsers only allow audio after a click or key press, so it wakes on the first one.
  const SCALE = [0, 2, 4, 7, 9];
  let actx = null, muted = false, lastNote = 0;
  try { muted = localStorage.getItem("dv004-mute") === "1"; } catch {}
  const wake = () => {
    if (muted) return;
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } }
    if (actx.state === "suspended") actx.resume();
  };
  window.addEventListener("pointerdown", wake);
  window.addEventListener("keydown", wake);
  function sound(lf) {
    if (muted || !actx || actx.state !== "running") return;
    const now = actx.currentTime;
    if (now - lastNote < 0.035) return; // a fast strum still sounds like notes, not noise
    lastNote = now;
    const step = Math.floor((lf.a / TAU) * 15); // three octaves around the circle
    const semi = 12 * Math.floor(step / 5) + SCALE[step % 5];
    const f = 220 * 2 ** (semi / 12);
    const gain = actx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    const lp = actx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 2600;
    gain.connect(lp).connect(actx.destination);
    for (const [mult, lvl, type] of [[1, 1, "triangle"], [2, 0.3, "sine"], [3.01, 0.12, "sine"]]) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = f * mult; g.gain.value = lvl;
      o.connect(g).connect(gain);
      o.start(now); o.stop(now + 0.95);
    }
  }
  const snd = document.getElementById("snd");
  const showSnd = () => { snd.textContent = muted ? "♪̸" : "♪"; snd.setAttribute("aria-pressed", String(!muted)); snd.title = muted ? "Sound off" : "Sound on"; snd.classList.toggle("off", muted); };
  snd.onclick = () => {
    muted = !muted;
    try { localStorage.setItem("dv004-mute", muted ? "1" : "0"); } catch {}
    showSnd();
    if (!muted) wake();
  };
  showSnd();

  // ---------- interaction ----------
  let dragged = false;
  // re-dimming the chart repaints all of it under the glow filter, so wait for the pointer to
  // rest before changing focus; a quick strum across many artists then costs nothing
  let settleT = 0;
  const settle = () => { clearTimeout(settleT); settleT = setTimeout(refresh, 110); };
  function bind(g, f) {
    g.addEventListener("pointerenter", (e) => {
      hover = f; settle(); showTip(f, e);
      if (f.type === "art" && !dragged) pluck(L.byArt[f.id]);
    });
    g.addEventListener("pointermove", (e) => moveTip(e));
    g.addEventListener("pointerleave", () => { hover = null; settle(); tip.style.display = "none"; });
    g.addEventListener("click", (e) => { if (dragged) return; e.stopPropagation(); pin(f); });
  }
  function homeOf(id) {
    for (const f of D.families) for (const s of f.subs) if (s.artists.includes(id)) return { f, s };
  }
  function showTip(f, e) {
    if (f.type === "art") {
      const a = D.artists[f.id], h = homeOf(f.id);
      tip.innerHTML = `<b>${esc(a.n)}</b> <span>· ${esc(h.s.name)} · ${fmt(a.v)} readers</span>`;
    } else {
      const g = genre[f.id];
      const n = Object.values(D.artists).filter((a) => a.g.includes(f.id)).length;
      tip.innerHTML = `<b>${esc(g.name)}</b> <span>· ${n} artist${n === 1 ? "" : "s"} here tagged with it</span>`;
    }
    tip.style.display = "block";
    moveTip(e);
  }
  function moveTip(e) {
    const s = document.getElementById("stage").getBoundingClientRect();
    let x = e.clientX - s.left + 14, y = e.clientY - s.top + 14;
    const w = tip.offsetWidth;
    if (x + w > s.width - 8) x = e.clientX - s.left - w - 14;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function pin(f) {
    pinned = f && pinned && pinned.type === f.type && pinned.id === f.id ? null : f;
    refresh();
    renderCard();
    if (pinned && pinned.type === "art") { lastPinFire = 0; kick(); }
  }
  function renderCard() {
    if (!pinned) { card.classList.remove("show"); return; }
    let html = `<button class="x" aria-label="Close">×</button>`;
    if (pinned.type === "art") {
      const a = D.artists[pinned.id], h = homeOf(pinned.id);
      const shown = !!L.byArt[pinned.id];
      const tags = [h.s.id, ...a.g.filter((g) => g !== h.s.id)];
      html += `<h2>${esc(a.n)}</h2><div class="d">${esc(a.d || (a.h ? "musician" : "musical group"))}</div>`;
      html += `<div class="row"><span>Placed under</span><span>${esc(h.s.name)} <span style="color:var(--muted)">· ${esc(h.f.name)}</span></span></div>`;
      if (a.y) html += `<div class="row"><span>${a.h ? "Active since" : "Formed"}</span><span>${a.y}</span></div>`;
      html += `<div class="row"><span>Wikipedia readers, 12 mo.</span><span>${a.v.toLocaleString()}</span></div>`;
      html += `<div class="lbl">Filed under${shown ? "" : " (zoom in to see this artist on the tree)"}</div><div class="chips">`;
      html += tags.map((g) => `<button class="chip${g === h.s.id ? " home" : ""}" data-g="${g}"><i style="background:${col(genre[g].ci)}"></i>${esc(genre[g].name)}</button>`).join("");
      html += `</div><a class="wp" href="https://en.wikipedia.org/wiki/${encodeURIComponent(a.t.replace(/ /g, "_"))}" target="_blank" rel="noopener">Read on Wikipedia ↗</a>`;
    } else {
      const g = genre[pinned.id];
      const fam = D.families.find((f) => f.id === g.fam);
      const tagged = Object.entries(D.artists).filter(([, a]) => a.g.includes(g.id)).sort((p, q) => q[1].v - p[1].v);
      html += `<h2>${esc(g.name)}</h2><div class="d">${g.kind === "fam" ? `A family of ${fam.subs.length} genres` : `<i style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:${col(fam.ci)}"></i>${esc(fam.name)} family`}</div>`;
      html += `<div class="row"><span>Artists here tagged with it</span><span>${tagged.length}</span></div>`;
      if (tagged.length) {
        html += `<div class="lbl">Most read</div><div class="chips">`;
        html += tagged.slice(0, 12).map(([id, a]) => `<button class="chip" data-a="${id}">${esc(a.n)}</button>`).join("") + "</div>";
      }
    }
    card.innerHTML = html;
    card.classList.add("show");
    card.querySelector(".x").onclick = () => pin(null);
    card.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => pin({ type: "genre", id: b.dataset.g })));
    card.querySelectorAll("[data-a]").forEach((b) => (b.onclick = () => pin({ type: "art", id: b.dataset.a })));
  }

  // pan & zoom
  function applyView() {
    if (!vp || !L) return;
    const tr = `translate(${(L.cx + view.x).toFixed(1)},${(L.cy + view.y).toFixed(1)})`;
    vp.setAttribute("transform", tr);
    if (fxvp) fxvp.setAttribute("transform", tr);
  }
  function zoomAt(f, cx, cy) {
    const k = Math.min(4, Math.max(1, view.k * f));
    const ox = cx - L.cx, oy = cy - L.cy;
    view.x = ox - ((ox - view.x) * k) / view.k;
    view.y = oy - ((oy - view.y) * k) / view.k;
    view.k = k;
    applyView();
    redraw();
  }
  // semantic zoom: re-lay the tree at the new radius (more artists fit as it grows)
  let raf = 0;
  function redraw() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; draw(); if (pinned) renderCard(); });
  }
  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  const ptrs = new Map();
  let last = null, pinch = null;
  svg.addEventListener("pointerdown", (e) => {
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    dragged = false;
    last = [e.clientX, e.clientY];
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
  });
  window.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && pinch) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const r = svg.getBoundingClientRect();
      zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
      pinch = d; dragged = true;
      return;
    }
    const dx = e.clientX - last[0], dy = e.clientY - last[1];
    if (!dragged && Math.hypot(dx, dy) < 4) return;
    if (!dragged) { dragged = true; svg.classList.add("dragging"); tip.style.display = "none"; }
    view.x += dx; view.y += dy; last = [e.clientX, e.clientY];
    applyView();
  });
  const up = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    svg.classList.remove("dragging");
    setTimeout(() => (dragged = false), 0);
  };
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  svg.addEventListener("click", () => { if (!dragged && pinned) pin(null); });
  svg.addEventListener("dblclick", (e) => { const r = svg.getBoundingClientRect(); zoomAt(1.6, e.clientX - r.left, e.clientY - r.top); });
  document.getElementById("zin").onclick = () => zoomAt(1.4, L.cx, L.cy);
  document.getElementById("zout").onclick = () => zoomAt(1 / 1.4, L.cx, L.cy);
  document.getElementById("zfit").onclick = () => { view = { k: 1, x: 0, y: 0 }; draw(); renderCard(); };
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && pinned) pin(null); });

  // search
  const names = document.getElementById("names"), find = document.getElementById("find");
  const byName = new Map(Object.entries(D.artists).map(([id, a]) => [a.n.toLowerCase(), id]));
  names.innerHTML = Object.values(D.artists).map((a) => a.n).sort((a, b) => a.localeCompare(b)).map((n) => `<option value="${esc(n)}">`).join("");
  find.addEventListener("input", () => {
    const id = byName.get(find.value.trim().toLowerCase());
    if (!id) return;
    // zoom until the artist is on the tree, then bring them into view
    while (view.k < 4 && !L.byArt[id]) { view.k = Math.min(4, view.k * 1.15); L = layout(L.w, L.h, view.k); }
    const lf = L.byArt[id];
    if (lf) {
      const [x, y] = pt(lf.a, lf.r * 0.85);
      view.x = view.k > 1 ? -x : 0; view.y = view.k > 1 ? -y : 0;
    }
    draw();
    pinned = null; pin({ type: "art", id });
    find.blur();
  });

  // family key (doubles as a shortcut to each family) and the fold button
  document.getElementById("fams").innerHTML = D.families
    .map((f) => `<button data-g="${f.id}"><i style="background:${col(f.ci)}"></i>${esc(f.name)}</button>`).join("");
  document.querySelectorAll("#fams [data-g]").forEach((b) => {
    b.onclick = () => pin({ type: "genre", id: b.dataset.g });
    b.onpointerenter = () => { hover = { type: "genre", id: b.dataset.g }; refresh(); };
    b.onpointerleave = () => { hover = null; refresh(); };
  });
  const fold = document.getElementById("fold");
  function setFold(c) {
    intro.classList.toggle("collapsed", c);
    fold.textContent = c ? "+" : "–";
    fold.title = c ? "Show legend" : "Hide legend";
    fold.setAttribute("aria-expanded", String(!c));
    try { localStorage.setItem("dv004-fold", c ? "1" : "0"); } catch {}
  }
  let saved = null;
  try { saved = localStorage.getItem("dv004-fold"); } catch {}
  setFold(saved ? saved === "1" : window.innerWidth < 600);
  fold.onclick = () => { setFold(!intro.classList.contains("collapsed")); draw(); renderCard(); };

  const [m0, m1] = D.window;
  const mon = (s) => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
  document.getElementById("window").textContent = `${mon(m0)}–${mon(m1)}`;

  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { draw(); renderCard(); }, 120); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(draw);
  window.__genres = { pin, layout: () => L, view: () => view, zoomAt };
})();
