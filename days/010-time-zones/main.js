// Day 010 — Thirty-Seven O'Clock: every standard UTC offset as one outline, together as a map and then apart.
// Both views are one SVG as tall as the page. Scrolling through the first screen carries each outline from its
// place on the map to its place on the sheet, so the two views are the same 37 objects.
(() => {
  const { zones, kx } = window.ZONES, $ = (id) => document.getElementById(id), NS = "http://www.w3.org/2000/svg";
  const TEXT = { // offset in minutes: [name, places]
    "-660": ["Samoa", "American Samoa, Niue, Midway"],
    "-600": ["Hawaii–Aleutian", "Hawaii, the western Aleutians, Tahiti, Cook Islands"],
    "-570": ["Marquesas", "Marquesas Islands"],
    "-540": ["Alaska", "Alaska, Gambier Islands"],
    "-480": ["Pacific", "Los Angeles, Seattle, Tijuana, Pitcairn"],
    "-420": ["Mountain", "Denver, Phoenix, British Columbia, Yukon"],
    "-360": ["Central", "Chicago, Mexico City, Alberta, Central America, Easter Island"],
    "-300": ["Eastern", "New York, Toronto, Manitoba, Colombia, Peru"],
    "-240": ["Atlantic", "Halifax, Cuba, Venezuela, Bolivia, Chile"],
    "-210": ["Newfoundland", "Newfoundland"],
    "-180": ["Brasília", "Most Brazilians, Argentina, Uruguay, Paraguay"],
    "-120": ["Greenland", "Most of Greenland, Fernando de Noronha, South Georgia"],
    "-60": ["Azores", "Azores, Cape Verde"],
    0: ["Greenwich", "Britain, Ireland, Portugal, Iceland, Morocco, West Africa"],
    60: ["Central European", "Paris, Berlin, Rome, Algeria, Nigeria, Angola"],
    120: ["Eastern European", "Athens, Kyiv, Cairo, Jerusalem, Johannesburg"],
    180: ["Moscow", "Moscow, Istanbul, Baghdad, Riyadh, Nairobi"],
    210: ["Iran", "Iran"],
    240: ["Gulf", "Dubai, Oman, Georgia, Armenia, Azerbaijan"],
    270: ["Afghanistan", "Afghanistan"],
    300: ["Pakistan", "Pakistan, Kazakhstan, Uzbekistan, the Urals"],
    330: ["India", "India, Sri Lanka"],
    345: ["Nepal", "Nepal"],
    360: ["Bangladesh", "Bangladesh, Bhutan, Kyrgyzstan, Omsk, Xinjiang by custom"],
    390: ["Myanmar", "Myanmar, Cocos Islands"],
    420: ["Indochina", "Thailand, Vietnam, Java, Sumatra, Novosibirsk"],
    480: ["China", "China, Philippines, Malaysia, Singapore, Perth"],
    525: ["Eucla", "A few roadhouses on Australia’s south coast"],
    540: ["Japan", "Japan, Korea, eastern Indonesia, Yakutsk"],
    570: ["Central Australian", "Darwin, Adelaide"],
    600: ["Eastern Australian", "Sydney, Brisbane, Papua New Guinea, Vladivostok"],
    630: ["Lord Howe", "Lord Howe Island"],
    660: ["Solomon", "Solomon Islands, Vanuatu, New Caledonia, Magadan"],
    720: ["New Zealand", "New Zealand, Fiji, Marshall Islands, Kamchatka"],
    765: ["Chatham", "Chatham Islands"],
    780: ["Tonga", "Tonga, Samoa, Tokelau"],
    840: ["Line Islands", "Kiritimati, first into every new day"],
  };
  const offText = (m) => (m === 0 ? "0" : (m < 0 ? "−" : "+") + Math.floor(Math.abs(m) / 60) + (m % 60 ? ":" + String(Math.abs(m) % 60).padStart(2, "0") : ""));
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
  const plate = $("plate"), sheet = $("sheet"), read = $("read"), main = $("main"), together = $("together");
  const slices = el("g", { class: "dots" }, plate), cells = el("g", { class: "dots" }, plate), shapes = el("g", {}, plate);
  let TINY = 14, RING = 9; // px; anything smaller than TINY gets a dotted ring
  const YT = -84, YB = 57.5, X0 = -151, X1 = 169; // the map's frame, in data units

  // ---------- the outlines and their captions ----------
  const byOff = new Map();
  zones.forEach((z, i) => {
    z.i = i; [z.name, z.where] = TEXT[z.off]; z.mid = (z.off / 60) * 15 * kx; byOff.set(z.off, z);
    z.cx = (z.box[0] + z.box[2]) / 2; z.cy = (z.box[1] + z.box[3]) / 2; z.size = Math.max(z.box[2] - z.box[0], z.box[3] - z.box[1]);
  });
  // small zones on top, so they can be hovered where they overlap or sit inside big ones
  for (const z of [...zones].sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]))) {
    z.g = el("g", { class: "z" }, shapes);
    el("path", { d: z.d, "fill-rule": "evenodd" }, z.g);
    z.ring = el("circle", { cx: z.cx, cy: z.cy }, z.g);
    z.g.addEventListener("pointerenter", () => focus(z));
    z.g.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") focus(null); });
    z.g.addEventListener("click", () => { focus(z); if (progress() < 0.5 && matchMedia("(hover: hover)").matches) goTo(z); });
  }
  for (const z of zones) {
    z.cap = document.createElement("div"); z.cap.className = "cap";
    z.cap.innerHTML = `<div class="top"><svg width="20" height="20" viewBox="-10 -10 20 20" fill="none" stroke="#fff" stroke-width="0.7" stroke-linecap="round" aria-hidden="true"><circle r="9.5"/><line class="h" y2="-5"/><line class="m" y2="-8"/></svg><span class="off">${offText(z.off)}</span><span class="now"></span></div>
      <span class="name sc">${z.name}</span><span class="where">${z.where}</span><span class="own">${Math.round(z.own * 100)}% in its own hour</span>`;
    z.cap.addEventListener("pointerenter", () => focus(z)); z.cap.addEventListener("pointerleave", () => focus(null));
    sheet.append(z.cap);
  }

  // ---------- standard time, now ----------
  function tick() {
    const now = Date.now();
    for (const z of zones) {
      const d = new Date(now + z.off * 60000), h = d.getUTCHours(), m = d.getUTCMinutes();
      z.now = `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()]} ${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
      z.cap.querySelector(".now").textContent = z.now;
      z.cap.querySelector(".h").setAttribute("transform", `rotate(${(h % 12) * 30 + m / 2})`);
      z.cap.querySelector(".m").setAttribute("transform", `rotate(${m * 6})`);
    }
  }

  // ---------- focus: one zone bright, the rest dim, its natural slice drawn stronger ----------
  let cur = null;
  function focus(z) {
    if (cur) { cur.g.classList.remove("on"); cur.lines?.forEach((l) => l.classList.remove("on")); }
    cur = z; plate.classList.toggle("focus", !!z);
    slices.querySelectorAll(".pick").forEach((l) => l.remove());
    if (z) {
      z.g.classList.add("on"); z.lines?.forEach((l) => l.classList.add("on"));
      for (const s of [-1, 1]) { const x = map.x + (z.mid + s * 7.5 * kx) * map.k; el("line", { class: "pick on", x1: x, x2: x, y1: map.top, y2: map.bottom }, slices); }
      read.innerHTML = `<span class="sc">${z.name}</span>${offText(z.off)} · ${z.now} · ${Math.round(z.own * 100)}% in its own hour<br><i>${z.where}</i>`;
    } else read.innerHTML = `<i>${matchMedia("(hover: hover)").matches ? "Point to" : "Tap"} any zone to read its clock.</i>`;
  }
  const goTo = (z) => scrollTo({ top: Math.max(together.offsetHeight * 0.95, z.sy + main.offsetTop - 60), behavior: still ? "auto" : "smooth" });

  // ---------- layout ----------
  const map = { x: 0, y: 0, k: 1, top: 0, bottom: 0 }, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0;
  function layout() {
    W = main.clientWidth;
    const phone = W < 700; TINY = phone ? 6 : 14; RING = phone ? 6 : 9;
    const pad = phone ? 16 : 32, H = together.offsetHeight;
    // together: as large as fits between the intro and the readout
    const headB = together.firstElementChild.getBoundingClientRect().bottom - main.getBoundingClientRect().top + (phone ? 26 : 30), footT = H - (phone ? 118 : 66);
    map.k = Math.min((W - pad * 2) / (X1 - X0), (footT - headB) / (YB - YT));
    map.x = W / 2 - ((X0 + X1) / 2) * map.k; map.y = (headB + footT) / 2 - ((YT + YB) / 2) * map.k;
    map.top = map.y + YT * map.k; map.bottom = map.y + YB * map.k;
    slices.replaceChildren();
    for (let h = -11.5; h <= 14.5; h++) if (h * 15 * kx > X0 && h * 15 * kx < X1 + 8) { const x = map.x + h * 15 * kx * map.k; el("line", { x1: x, x2: x, y1: map.top, y2: map.bottom }, slices); }
    for (let h = -11; h <= 14; h++) if (!phone || h % 2 === 0) el("text", { x: map.x + h * 15 * kx * map.k, y: map.top - 8 }, slices).textContent = offText(h * 60);

    // apart: flow the zones into rows in clock order, one scale, latitudes level across each row
    const k = Math.max(1.35, map.k * 0.82), gap = phone ? 18 : 30, minW = phone ? 128 : 126, top0 = H + 40, rows = [[]];
    let x = 0;
    for (const z of zones) {
      z.l = Math.min(z.box[0], z.mid - 7.5 * kx); z.r = Math.max(z.box[2], z.mid + 7.5 * kx);
      z.w = Math.max(minW, (z.r - z.l) * k);
      if (x && x + z.w > W - pad * 2) { rows.push([]); x = 0; }
      rows.at(-1).push(z); x += z.w + gap;
    }
    cells.replaceChildren();
    let y = top0; const wide = W - pad * 2;
    for (const row of rows) {
      const used = row.reduce((a, z) => a + z.w, 0), g = row === rows.at(-1) ? Math.max(gap, Math.min(64, (wide - used) / Math.max(1, row.length - 1))) : row.length > 1 ? (wide - used) / (row.length - 1) : 0;
      const t = Math.min(...row.map((z) => z.box[1]), 0) - 3, b = Math.max(...row.map((z) => z.box[3]), 0) + 3; // trim the row to its own latitudes
      const eq = y - t * k, capY = y + (b - t) * k + 12;
      el("line", { x1: pad, x2: W - pad, y1: eq, y2: eq }, cells);
      if (row === rows[0]) el("text", { class: "sc", x: pad, y: eq - 5 }, cells).textContent = "equator";
      let cx = pad, capH = 0;
      for (const z of row) {
        z.k = k; z.sx = cx + z.w / 2 - ((z.l + z.r) / 2) * k; z.sy0 = eq; z.sy = y;
        z.lines = [-1, 1].map((s) => { const lx = z.sx + (z.mid + s * 7.5 * kx) * k; return el("line", { x1: lx, x2: lx, y1: y, y2: capY - 12 }, cells); });
        Object.assign(z.cap.style, { left: cx + "px", top: capY - H + "px", width: z.w + (z === row.at(-1) ? 0 : Math.min(g, 24) * 0.5) + "px" });
        cx += z.w + g; capH = Math.max(capH, z.cap.offsetHeight);
      }
      y = capY + capH + (phone ? 34 : 54);
    }
    sheet.style.height = y - H + "px";
    plate.setAttribute("width", W); plate.setAttribute("height", y); plate.setAttribute("viewBox", `0 0 ${W} ${y}`);
    move();
  }

  // ---------- the journey: scroll position to outline positions ----------
  const progress = () => Math.max(0, Math.min(1, scrollY / (together.offsetHeight * 0.85)));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), mix = (a, b, t) => a + (b - a) * t;
  let last = -1;
  function move(e) {
    let p = progress(); if (still) p = p < 0.5 ? 0 : 1;
    if (e && p === last) return; last = p;
    for (const z of zones) {
      const t = ease(Math.max(0, Math.min(1, (p - (z.i / zones.length) * 0.35) / 0.65))), k = mix(map.k, z.k, t);
      // travel by the shape's centre, so a changing scale doesn't swing it about
      const x = mix(map.x + z.cx * map.k, z.sx + z.cx * z.k, t), y = mix(map.y + z.cy * map.k, z.sy0 + z.cy * z.k, t);
      z.g.setAttribute("transform", `translate(${(x - z.cx * k).toFixed(2)} ${(y - z.cy * k).toFixed(2)}) scale(${k.toFixed(4)})`);
      z.ring.setAttribute("r", z.size * k < TINY ? RING / k : 0);
      z.cap.style.opacity = Math.max(0, t * 4 - 3).toFixed(2);
    }
    slices.style.opacity = $("read").style.opacity = $("apart").style.opacity = Math.max(0, 1 - p * 3); $("apart").style.pointerEvents = p > 0.3 ? "none" : "";
    cells.style.opacity = Math.max(0, p * 3 - 2);
  }
  let raf = 0;
  addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(move); }, { passive: true });
  $("apart").addEventListener("click", () => scrollTo({ top: together.offsetHeight * 0.95, behavior: still ? "auto" : "smooth" }));

  tick(); setInterval(tick, 5000); focus(null); layout();
  document.fonts.ready.then(layout);
  let lw = innerWidth, lh = innerHeight;
  addEventListener("resize", () => { if (innerWidth === lw && Math.abs(innerHeight - lh) < 120) return; lw = innerWidth; lh = innerHeight; focus(null); layout(); });
  window.__zones = { zones, focus, layout };
})();
