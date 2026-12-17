// Day 009 — Scrambled Earth: each continent's land as a made-up continent of hexagons, coloured by habitat.
// Every hex is 50,000 km². Shapes are random coastlines scattered on one map; habitats grow inside them as
// random patches sized to the continent's real mix (tools/build.mjs tallies day 007's squares by continent).
// Players drag name pins onto the lumps.
(() => {
  const D = window.LUMPS, $ = (id) => document.getElementById(id);
  const HAB = [
    ["Tropical forest", "#2f8a55"], ["Savanna", "#d8a336"], ["Desert & dry scrub", "#efd7a6"],
    ["Mediterranean scrub", "#c8684a"], ["Temperate grassland", "#b7c45f"], ["Temperate forest", "#6fb7a0"],
    ["Boreal forest", "#3f6f8f"], ["Mountain grassland", "#a88bc9"], ["Tundra & ice", "#d7e3ea"],
  ];
  const HEX = 50000, per = HEX / D.km2; // squares per hex
  const fmtA = (n) => { const a = n * HEX; return a >= 1e6 ? `about ${(a / 1e6).toFixed(1)} million km²` : `about ${Math.round(a / 1e4) * 10},000 km²`; };

  // Hexes per habitat for each continent: largest remainder, so the parts add up to the rounded whole.
  const low = (h) => HAB[h][0].replace(/^(?!Mediterranean)\w/, (m) => m.toLowerCase()); // keep Mediterranean capitalised
  const conts = D.continents.map(([name, mix]) => {
    const exact = mix.map((v) => v / per), total = Math.round(exact.reduce((a, b) => a + b, 0));
    const q = exact.map(Math.floor); let left = total - q.reduce((a, b) => a + b, 0);
    exact.map((v, h) => [v - Math.floor(v), h]).sort((a, b) => b[0] - a[0]).forEach(([, h]) => { if (left > 0) { q[h]++; left--; } });
    return { name, q, n: total };
  });
  // What gives each continent away: the habitat it has the most of, compared with the other continents.
  const world = HAB.map((_, h) => conts.reduce((a, c) => a + c.q[h], 0) / conts.reduce((a, c) => a + c.n, 0));
  for (const c of conts) {
    const share = (k, h) => k.q[h] / k.n;
    const h = HAB.map((_, i) => i).filter((i) => share(c, i) >= 0.05).sort((a, b) => share(c, b) / world[b] - share(c, a) / world[a])[0];
    const top = conts.every((k) => k === c || share(k, h) < share(c, h));
    const p = Math.round(share(c, h) * 100);
    c.tell = top ? `The biggest share of ${low(h)} of any continent: ${p}%.` : `${p}% ${low(h)}, ${(share(c, h) / world[h]).toFixed(1)} times the world's share.`;
  }

  $("legend").innerHTML = HAB.map(([n, c], h) => `<span data-h="${h}"><i style="background:${c}"></i>${n}</span>`).join("");

  // ---------- hex blobs ----------
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], R3 = Math.sqrt(3);
  const xy = (q, r) => [R3 * (q + r / 2), 1.5 * r]; // pointy-top hex centres, unit size
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // A made-up continent of n hexes: grown outward from a centre, always taking the frontier hex with the
  // lowest "height". Height mixes distance (stretched and wobbled by angle) with a rolling 2D noise, which
  // gives bays, capes and peninsulas while the land stays in one piece.
  function blob(n) {
    const R0 = Math.sqrt(n / 2.6), rnd = (a, b) => a + Math.random() * (b - a);
    const waves = [2, 3, 4, 5, 6, 7].map((k) => [k, rnd(0.08, 0.2) / Math.pow(k, 0.6), rnd(0, 7)]);
    const hills = Array.from({ length: 6 }, () => { const t = rnd(0, 7); return [Math.cos(t), Math.sin(t), rnd(1.2, 3.6) / R0, rnd(0, 7), rnd(0.5, 1)]; });
    const tilt = rnd(0, Math.PI), stretch = rnd(1, 1.7), ct = Math.cos(tilt), st = Math.sin(tilt);
    const height = (q, r) => {
      const [x, y] = xy(q, r), u = (x * ct + y * st) / stretch, v = (-x * st + y * ct) * Math.sqrt(stretch), a = Math.atan2(v, u);
      const wob = 1 + waves.reduce((s, [k, amp, ph]) => s + amp * Math.sin(k * a + ph), 0);
      const noise = hills.reduce((s, [cx, cy, f, ph, amp]) => s + amp * Math.sin(f * (x * cx + y * cy) + ph), 0) / 3;
      return Math.hypot(u, v) / R0 / wob - 0.38 * noise + rnd(0, 0.06);
    };
    const key = (q, r) => q + "," + r, got = new Map(), seen = new Set([key(0, 0)]);
    let front = [{ q: 0, r: 0, z: 0 }];
    while (got.size < n) {
      let bi = 0; for (let i = 1; i < front.length; i++) if (front[i].z < front[bi].z) bi = i;
      const c = front[bi]; front[bi] = front[front.length - 1]; front.pop();
      got.set(key(c.q, c.r), c);
      for (const [dq, dr] of NB) { const q = c.q + dq, r = c.r + dr, k = key(q, r); if (!seen.has(k)) { seen.add(k); front.push({ q, r, z: height(q, r) }); } }
    }
    const cells = [...got.values()], at = new Map(cells.map((c, i) => [key(c.q, c.r), i]));
    cells.forEach((c) => { c.nb = NB.map(([dq, dr]) => at.get(key(c.q + dq, c.r + dr))).filter((i) => i !== undefined); c.h = -1; });
    return cells;
  }
  // Grow each habitat from a seed until it reaches its quota, all habitats taking turns.
  function paint(cells, q) {
    const habs = q.map((v, h) => [v, h]).filter(([v]) => v > 0).map(([, h]) => h), seeds = [], front = {}, left = q.slice();
    const dist = (a, b) => Math.hypot(...xy(a.q - b.q, a.r - b.r));
    for (const h of habs) { // spread the seeds out: best of 30 random tries
      let best = null, bd = -1;
      for (let t = 0; t < 30; t++) { const c = pick(cells); if (c.h >= 0 || seeds.includes(c)) continue; const d = seeds.length ? Math.min(...seeds.map((s) => dist(s, c))) : 0; if (d > bd) { bd = d; best = c; } }
      seeds.push(best); front[h] = [best];
    }
    let todo = cells.length;
    const claim = (c, h) => { c.h = h; left[h]--; todo--; for (const i of c.nb) if (cells[i].h < 0) front[h].push(cells[i]); };
    while (todo > 0) {
      const live = habs.filter((h) => left[h] > 0);
      if (!live.length) { cells.filter((c) => c.h < 0).forEach((c) => (c.h = habs[0])); break; } // rounding leftovers
      const h = live.sort((a, b) => left[b] / q[b] - left[a] / q[a])[0];
      front[h] = front[h].filter((c) => c.h < 0);
      let c;
      if (front[h].length) { // prefer cells that touch more of the same habitat, for rounder patches
        const tries = Array.from({ length: 4 }, () => pick(front[h]));
        c = tries.sort((a, b) => b.nb.filter((i) => cells[i].h === h).length - a.nb.filter((i) => cells[i].h === h).length)[0];
      } else { // boxed in: jump to the free cell nearest its seed
        const s = seeds[habs.indexOf(h)]; c = cells.filter((k) => k.h < 0).sort((a, b) => dist(a, s) - dist(b, s))[0];
      }
      claim(c, h);
    }
    return cells;
  }

  // ---------- the map: scatter the lumps with sea between them ----------
  // The map is W x H map units (one unit = one hex radius) and must keep clear of `keep`, the info card's
  // rectangle. Largest lump first, each at a random spot where no hex comes within SEA hexes of another lump.
  const SEA = 3, key = (q, r) => q + "," + r;
  function scatter(ls, W, H, keep) {
    const inKeep = (x, y) => keep && x > keep.x0 - 2 && x < keep.x1 + 2 && y > keep.y0 - 2 && y < keep.y1 + 2;
    for (let attempt = 0; attempt < 6; attempt++) {
      const blocked = new Set(); let ok = true;
      for (const l of [...ls].sort((a, b) => b.cells.length - a.cells.length)) {
        const pts = l.cells.map((c) => xy(c.q, c.r));
        const x0 = Math.min(...pts.map((p) => p[0])) - 1, x1 = Math.max(...pts.map((p) => p[0])) + 1, y0 = Math.min(...pts.map((p) => p[1])) - 1, y1 = Math.max(...pts.map((p) => p[1])) + 1;
        let spot = null;
        for (let t = 0; t < 300 && !spot; t++) {
          const cx = -x0 + Math.random() * (W - (x1 - x0)), cy = -y0 + Math.random() * (H - (y1 - y0));
          const dr = Math.round(cy / 1.5), dq = Math.round(cx / R3 - dr / 2), [ox, oy] = xy(dq, dr);
          if (ox + x0 < 0 || oy + y0 < 0 || ox + x1 > W || oy + y1 > H) continue;
          if (l.cells.every((c, i) => !blocked.has(key(c.q + dq, c.r + dr)) && !inKeep(pts[i][0] + ox, pts[i][1] + oy))) spot = [dq, dr];
        }
        if (!spot) { ok = false; break; }
        l.dq = spot[0]; l.dr = spot[1];
        for (const c of l.cells) for (let a = -SEA; a <= SEA; a++) for (let b = Math.max(-SEA, -a - SEA); b <= Math.min(SEA, -a + SEA); b++) blocked.add(key(c.q + l.dq + a, c.r + l.dr + b));
      }
      if (ok) return true;
    }
    return false;
  }

  // ---------- old-map sea decoration: a stippled sea, engraved sea monsters and a compass rose ----------
  // Placed in open sea, at spots at least a few hexes from any land. Sizes are in map units (one unit =
  // one hex radius); each piece is drawn around its own centre. The monsters are engravings (white lines on
  // grey); on load each one's brightness becomes transparency, so only the linework shows, in pale ink.
  const INK = "rgba(214, 226, 232, 0.34)", SEA_FILL = "#121c25";
  const ART = { whale: 24, merman: 24, beast: 25, ship: 15 }; // width in map units
  const MONSTER_ALPHA = 0.42; // keep them quiet behind the land
  const art = {};
  for (const name of Object.keys(ART)) {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const x = c.getContext("2d"); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) { // grey (66) is clear, white is solid
        const v = Math.max(p[i], p[i + 1], p[i + 2]);
        p[i + 3] = Math.max(0, Math.min(255, ((v - 78) / 150) * 255)); p[i] = 214; p[i + 1] = 226; p[i + 2] = 232;
      }
      x.putImageData(d, 0, 0); art[name] = c;
      if (lumps.length) draw();
    };
    im.src = `monsters/${name}.png`;
  }
  let deco = [];
  function decorate() {
    const land = lumps.flatMap((l) => l.cells.map((c) => xy(c.q + l.dq, c.r + l.dr)));
    const taken = []; // circles already used: [x, y, r]
    const k = map.keep, free = (x, y, r) => x > r && y > r && x < map.W - r && y < map.H - r &&
      !(k && x > k.x0 - r && x < k.x1 + r && y > k.y0 - r && y < k.y1 + r) &&
      taken.every(([a, b, rr]) => Math.hypot(a - x, b - y) > r + rr) && land.every(([a, b]) => Math.hypot(a - x, b - y) > r + 1.5);
    const place = (r, tries, at0) => {
      for (let t = 0; t < tries; t++) { const [x, y] = at0 ? at0(t) : [Math.random() * map.W, Math.random() * map.H]; if (free(x, y, r)) { taken.push([x, y, r]); return [x, y]; } }
      return null;
    };
    const out = [];
    // the compass rose likes a corner
    const corners = [[1, 1], [0, 1], [1, 0], [0, 0]].sort(() => Math.random() - 0.5);
    const rose = place(7.5, 160, (t) => { const [cx, cy] = corners[t % 4], j = (t / 4) * 0.35; return [cx ? map.W - 9 - j : 9 + j, cy ? map.H - 9 - j * 0.6 : 9 + j * 0.6]; });
    if (rose) out.push({ kind: "rose", x: rose[0], y: rose[1] });
    // two or three of the four engravings, whichever fit
    const sizes = { whale: 438 / 520, merman: 363 / 520, beast: 245 / 520, ship: 520 / 461 }; // height / width
    let shown = 0;
    for (const name of Object.keys(ART).sort(() => Math.random() - 0.5)) {
      if (shown >= 3) break;
      const w = ART[name], h = w * sizes[name], p = place(Math.hypot(w, h) * 0.42, 400);
      if (p) { out.push({ kind: "monster", name, w, h, x: p[0], y: p[1], flip: Math.random() < 0.5 }); shown++; }
    }
    return out;
  }
  function drawDeco() {
    for (const d of deco) {
      const z = d.z || 1;
      ctx.save(); ctx.translate(d.x * s, d.y * s); ctx.scale(s * z * (d.flip ? -1 : 1), s * z);
      ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = Math.max(1, s * 0.2) / (s * z); ctx.lineCap = "round"; ctx.lineJoin = "round";
      calm(d); ({ monster: drawMonster, rose: drawRose })[d.kind](d);
      ctx.restore();
    }
  }
  // The engraved sea: rows of tiny crescent strokes, staggered and a little uneven, as on Ortelius's maps.
  // One tile is drawn once (per screen density) and repeated; it's in screen pixels, so it stays fine-grained.
  let seaTile = null, seaDpr = 0;
  function seaPattern() {
    const dpr = devicePixelRatio || 1;
    if (seaTile && seaDpr === dpr) return seaTile;
    const T = 96, c = document.createElement("canvas"); c.width = c.height = T * dpr;
    const x = c.getContext("2d"); x.scale(dpr, dpr); x.lineCap = "round"; x.lineWidth = 0.85;
    for (let row = 0; row < 24; row++) for (let col = 0; col < 24; col++) {
      const px = col * 4 + (row % 2) * 2 + (Math.random() - 0.5) * 1.1, py = row * 4 + (Math.random() - 0.5) * 0.9, r = 0.8 + Math.random() * 0.6;
      x.strokeStyle = `rgba(214, 226, 232, ${(0.07 + Math.random() * 0.11).toFixed(3)})`;
      for (const [dx, dy] of [[0, 0], [T, 0], [0, T], [T, T], [-T, 0], [0, -T]]) { // draw across the seams so the tile repeats cleanly
        x.beginPath(); x.arc(px + dx, py + dy, r, Math.PI * 0.15, Math.PI * 0.85); x.stroke();
      }
    }
    seaTile = ctx.createPattern(c, "repeat"); seaTile.setTransform(new DOMMatrix().scale(1 / dpr)); seaDpr = dpr;
    return seaTile;
  }
  // a soft clearing in the stipple behind each monster and the compass rose, so their lines stay legible
  function calm(d) {
    const rx = d.kind === "rose" ? 8 : d.w * 0.58, ry = d.kind === "rose" ? 8 : d.h * 0.62;
    ctx.save(); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, "rgba(18, 28, 37, 0.92)"); g.addColorStop(0.6, "rgba(18, 28, 37, 0.75)"); g.addColorStop(1, "rgba(18, 28, 37, 0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = INK;
  }
  function drawMonster(d) {
    const c = art[d.name]; if (!c) return;
    ctx.globalAlpha = MONSTER_ALPHA; ctx.drawImage(c, -d.w / 2, -d.h / 2, d.w, d.h); ctx.globalAlpha = 1;
  }
  function drawRose() {
    const R = 6;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 16; k++) { // tick marks around the ring
      const a = (k * Math.PI) / 8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7); ctx.lineTo(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78); ctx.stroke();
    }
    for (let k = 0; k < 8; k++) { // eight points, the four main ones longer, half of each point filled
      const a = (k * Math.PI) / 4 - Math.PI / 2, len = k % 2 ? R * 0.62 : R, w = k % 2 ? 0.55 : 0.85;
      const tip = [Math.cos(a) * len, Math.sin(a) * len], l = [Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w], r = [Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...l); ctx.lineTo(...tip); ctx.closePath(); ctx.fillStyle = SEA_FILL; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...r); ctx.lineTo(...tip); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); ctx.stroke();
    }
    ctx.font = `600 2.3px Newsreader, Georgia, serif`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = INK;
    ctx.fillText("N", 0, -R - 0.6);
  }

  // ---------- game state ----------
  // pins[ci] = null (in the tray) or { li: lump index, lx, ly }, the tip's spot relative to that lump's origin
  // in map units, so a pin stays on its spot when the map is laid out again (say, after a resize).
  let lumps = [], pins = [], held = null, done = false, map = { W: 1, H: 1, keep: null }, s = 6, at = new Map();
  const stage = $("stage"), cv = $("map"), ctx = cv.getContext("2d"), layer = $("pins"), tray = $("tray"), go = $("go"), card = $("card");
  const origin = (li) => xy(lumps[li].dq, lumps[li].dr);
  // The list shown after Check: every continent, biggest first, with what gives it away.
  const results = () => conts.map((_, ci) => ci).sort((a, b) => conts[b].n - conts[a].n).map((ci) => {
    const ok = !!pins[ci] && lumps[pins[ci].li].ci === ci;
    return `<li class="${ok ? "right" : "wrong"}"><b>${ok ? "✓" : "✗"} ${conts[ci].name}</b> ${conts[ci].tell}</li>`;
  }).join("");
  function newGame() {
    const order = conts.map((_, i) => i).sort(() => Math.random() - 0.5);
    lumps = order.map((ci) => ({ ci, cells: paint(blob(conts[ci].n), conts[ci].q) }));
    pins = conts.map(() => null); held = null; done = false; layer.innerHTML = ""; tip.hidden = true;
    $("results").hidden = true;
    render(); layout();
  }
  // Lay the map out to fill the stage: pick a hex size so land covers about a third of the open sea (the
  // stage minus the card), then scatter the lumps; if they won't fit, shrink the hexes a little and retry.
  let laidW = 0, laidH = 0;
  function layout() {
    const SW = stage.clientWidth, SH = stage.clientHeight, sb = stage.getBoundingClientRect();
    // Measure the card both mid-game and as it looks after Check (results showing), and keep land out from
    // under whichever is bigger.
    const res = $("results"), was = { hidden: res.hidden, html: res.innerHTML, done: document.body.classList.contains("done") };
    const c1 = card.getBoundingClientRect();
    res.innerHTML = results(); res.hidden = false; document.body.classList.add("done");
    const c2 = card.getBoundingClientRect();
    res.hidden = was.hidden; res.innerHTML = was.html; document.body.classList.toggle("done", was.done);
    const cb = { left: Math.min(c1.left, c2.left), top: Math.min(c1.top, c2.top), right: Math.max(c1.right, c2.right), bottom: Math.max(c1.bottom, c2.bottom) };
    cb.width = cb.right - cb.left; cb.height = cb.bottom - cb.top;
    const N = lumps.reduce((a, l) => a + l.cells.length, 0), open = SW * SH - cb.width * cb.height;
    s = Math.max(1.6, Math.min(9, Math.sqrt((0.34 * open) / (2.6 * N))));
    for (let k = 0; k < 30; k++, s *= 0.95) {
      const keep = { x0: (cb.left - sb.left) / s, y0: (cb.top - sb.top) / s, x1: (cb.right - sb.left) / s, y1: (cb.bottom - sb.top) / s };
      map = { W: SW / s, H: SH / s, keep };
      if (scatter(lumps, map.W, map.H, keep)) break;
    }
    at = new Map(); lumps.forEach((l, li) => l.cells.forEach((c) => at.set(key(c.q + l.dq, c.r + l.dr), { li, h: c.h })));
    deco = decorate();
    laidW = SW; laidH = SH;
    fit();
  }
  // Size the canvas to the stage at the current hex size (no new layout).
  function fit() {
    const W = stage.clientWidth, H = stage.clientHeight, dpr = devicePixelRatio || 1;
    map.W = W / s; map.H = H / s;
    cv.style.width = W + "px"; cv.style.height = H + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(); placePins();
  }
  function draw() {
    const W = map.W * s, H = map.H * s;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = seaPattern(); ctx.fillRect(0, 0, W, H);
    // a faint graticule, so the sea reads as a map
    ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 1; ctx.beginPath();
    const step = Math.max(40, W / 12);
    for (let x = step / 2; x < W; x += step) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); }
    for (let y = step / 2; y < H; y += step) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
    ctx.stroke();
    drawDeco();
    const r = s - Math.min(0.7, s * 0.12); // a hairline of sea between hexes
    for (const l of lumps) for (const c of l.cells) {
      const [x, y] = xy(c.q + l.dq, c.r + l.dr), cx = x * s, cy = y * s;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
      ctx.fillStyle = HAB[c.h][1]; ctx.fill();
    }
    // a white coastline around every lump that has a pin
    const tagged = new Set(pins.filter(Boolean).map((p) => p.li));
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.5, s * 0.32); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath();
    lumps.forEach((l, li) => {
      if (!tagged.has(li)) return;
      for (const c of l.cells) {
        const [x, y] = xy(c.q + l.dq, c.r + l.dr);
        NB.forEach(([dq, dr]) => {
          const n = at.get(key(c.q + l.dq + dq, c.r + l.dr + dr)); if (n && n.li === li) return;
          const [ex, ey] = xy(dq, dr), t = Math.atan2(ey, ex);
          ctx.moveTo((x + Math.cos(t - Math.PI / 6)) * s, (y + Math.sin(t - Math.PI / 6)) * s);
          ctx.lineTo((x + Math.cos(t + Math.PI / 6)) * s, (y + Math.sin(t + Math.PI / 6)) * s);
        });
      }
    });
    ctx.stroke();
  }
  const lumpAt = (x, y) => { // map units -> the lump under that point, or a neighbouring hex's if it's just off the coast
    const r = y / 1.5, q = x / R3 - r / 2, z = -q - r;
    let rq = Math.round(q), rr = Math.round(r); const rz = Math.round(z), dq = Math.abs(rq - q), dr = Math.abs(rr - r), dz = Math.abs(rz - z);
    if (dq > dr && dq > dz) rq = -rr - rz; else if (dr > dz) rr = -rq - rz;
    return at.get(key(rq, rr)) || null;
  };
  const lumpNear = (x, y) => lumpAt(x, y) || [[R3, 0], [-R3, 0], [R3 / 2, 1.5], [-R3 / 2, 1.5], [R3 / 2, -1.5], [-R3 / 2, -1.5]].map(([a, b]) => lumpAt(x + a, y + b)).find(Boolean) || null;

  // ---------- pins ----------
  const pinHTML = (ci, extra = "") => `<button class="pin${extra}" data-c="${ci}" aria-pressed="${held === ci}" aria-label="${conts[ci].name} pin"><span class="label">${conts[ci].name}</span></button>`;
  function render() {
    tray.innerHTML = conts.map((_, ci) => ci).filter((ci) => !pins[ci]).map((ci) => pinHTML(ci)).join("");
    layer.innerHTML = conts.map((_, ci) => ci).filter((ci) => pins[ci]).map((ci) => {
      const p = pins[ci], ok = lumps[p.li].ci === ci;
      return pinHTML(ci, " placed" + (done ? (ok ? " right" : " wrong") : "")).replace('<span class="label">' + conts[ci].name + "</span>",
        `<span class="label">${done ? (ok ? "✓ " : "") : ""}<span class="nm">${conts[ci].name}</span>${done && !ok ? ` <span class="truth">${conts[lumps[p.li].ci].name}</span>` : ""}</span>`);
    }).join("");
    stage.classList.toggle("armed", held !== null && !done); document.body.classList.toggle("done", done);
    const all = pins.every(Boolean);
    go.disabled = !done && !all; go.textContent = done ? "New lumps" : "Check";
    $("score").textContent = done ? `${pins.filter((p, ci) => lumps[p.li].ci === ci).length} of 7 right` : "";
    draw(); placePins();
  }
  function placePins() {
    layer.querySelectorAll(".pin").forEach((el) => { const p = pins[+el.dataset.c]; if (!p) return; const [ox, oy] = origin(p.li); el.style.left = (ox + p.lx) * s + "px"; el.style.top = (oy + p.ly) * s + "px"; });
  }
  function drop(ci, x, y) { // x, y in map units; returns whether it landed on a lump
    const hit = lumpNear(x, y);
    if (!hit) { pins[ci] = null; return false; }
    pins.forEach((p, k) => { if (p && k !== ci && p.li === hit.li) pins[k] = null; }); // one pin per lump: the old one goes home
    const [ox, oy] = origin(hit.li); pins[ci] = { li: hit.li, lx: x - ox, ly: y - oy };
    return true;
  }
  const toMap = (clientX, clientY) => { const b = cv.getBoundingClientRect(); return [(clientX - b.left) / s, (clientY - b.top) / s]; };

  // Drag: a floating copy of the pin follows the pointer, keeping its tip (bottom centre) where it was relative to the grab.
  let drag = null;
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".pin"); if (!el || done || e.button > 0) return;
    e.preventDefault();
    const b = el.getBoundingClientRect(), ci = +el.dataset.c;
    drag = { ci, el, id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: b.left + b.width / 2 - e.clientX, dy: b.bottom - e.clientY, ghost: null };
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
      drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add("ghost"); drag.ghost.classList.remove("placed");
      document.body.appendChild(drag.ghost); drag.el.style.visibility = "hidden"; held = null; tray.querySelectorAll(".pin").forEach((p) => p.setAttribute("aria-pressed", "false")); stage.classList.remove("armed");
    }
    const tx = e.clientX + drag.dx, ty = e.clientY + drag.dy;
    drag.ghost.style.left = tx + "px"; drag.ghost.style.top = ty + "px";
    const [x, y] = toMap(tx, ty); stage.classList.toggle("over", !!lumpNear(x, y));
  });
  document.addEventListener("pointerup", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; stage.classList.remove("over");
    if (!d.ghost) { held = held === d.ci ? null : d.ci; render(); return; } // a tap picks the pin up instead
    d.ghost.remove();
    drop(d.ci, ...toMap(e.clientX + d.dx, e.clientY + d.dy));
    render();
  });
  document.addEventListener("pointercancel", () => { if (drag) { drag.ghost?.remove(); drag = null; render(); } });
  // Tap-to-place: with a pin picked up, a tap on a lump pins it right there.
  cv.addEventListener("click", (e) => { if (held === null || done) return; const ci = held; held = null; drop(ci, ...toMap(e.clientX, e.clientY)); render(); });
  // Keyboard: Enter on a pin picks it up; Escape puts it down.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && held !== null) { held = null; render(); }
    const el = e.target.closest?.(".pin"); if (el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); const ci = +el.dataset.c; held = held === ci ? null : ci; render(); }
  });
  go.addEventListener("click", () => {
    if (done) return newGame();
    done = true; held = null; tip.hidden = true;
    $("results").innerHTML = results();
    $("results").hidden = false; render();
  });

  // ---------- hover: habitat mix of a lump, and the habitat under the pointer ----------
  const tip = $("tip"), legend = $("legend");
  cv.addEventListener("pointermove", (e) => {
    if (drag) return;
    const hit = lumpAt(...toMap(e.clientX, e.clientY));
    legend.classList.toggle("focus", !!hit);
    legend.querySelectorAll("span").forEach((sp) => sp.classList.toggle("on", !!hit && +sp.dataset.h === hit.h));
    cv.style.cursor = hit && held !== null ? "copy" : "default";
    if (!hit) { tip.hidden = true; return; }
    const c = conts[lumps[hit.li].ci], mix = c.q.map((v, h) => [v, h]).filter(([v]) => v).sort((a, b) => b[0] - a[0]);
    tip.innerHTML = `<b>${done ? c.name : "Mystery lump"}</b><span class="sub">${c.n} hexes, ${fmtA(c.n)}</span><ul>${mix.map(([v, h]) => `<li><i style="background:${HAB[h][1]}"></i>${HAB[h][0]} ${Math.round((v / c.n) * 100) || "<1"}%</li>`).join("")}</ul>`;
    tip.hidden = false;
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 16)) + "px";
    tip.style.top = (e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 18) + "px";
  });
  cv.addEventListener("pointerleave", () => { tip.hidden = true; legend.classList.remove("focus"); });

  // A new width, or a big change in height, lays the map out again (pins ride along with their lumps).
  // Small height changes, like a phone's address bar sliding away, only resize the canvas.
  let pending = 0;
  new ResizeObserver(() => {
    if (!lumps.length) return; cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => { if (stage.clientWidth !== laidW || Math.abs(stage.clientHeight - laidH) > 120) layout(); else fit(); });
  }).observe(stage);
  newGame();
  window.__lumps = { conts, get lumps() { return lumps; }, get pins() { return pins; }, get map() { return map; }, get s() { return s; }, drop: (ci, x, y) => { drop(ci, x, y); render(); }, newGame };
})();
