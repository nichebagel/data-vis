// Austin, Around the Clock — coffee shops open and closed across a week.
(() => {
  const $ = (id) => document.getElementById(id);
  const BM = window.BASEMAP, CAFES = window.CAFES;
  const WEEK = 10080, DAY = 1440;
  const LAT = 30.2672, LON = -97.7431, TZ = "America/Chicago";
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const stage = $("stage"), canvas = $("map"), ctx = canvas.getContext("2d");
  let W = 0, H = 0, dpr = 1;

  // ---------- helpers ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mod = (v, m) => ((v % m) + m) % m;

  // ---------- projection (metres east / south of downtown) ----------
  const proj = (lat, lon) => [(lon - BM.origin[1]) * BM.kx, -(lat - BM.origin[0]) * BM.ky];
  for (const c of CAFES) { [c.x, c.y] = proj(c.lat, c.lon); c.s = -1; c.hv = 0; }
  const byY = CAFES.slice().sort((a, b) => a.y - b.y);
  const known = CAFES.filter((c) => c.hours);
  $("nknown").textContent = known.length;
  $("nunknown").textContent = `(${CAFES.length - known.length})`;

  // ---------- Austin time and this week's sun ----------
  const fmtParts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", weekday: "short",
  });
  function austin(date) {
    const p = Object.fromEntries(fmtParts.formatToParts(date).map((x) => [x.type, x.value]));
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
  }
  const nowA = austin(new Date());
  const nowT = () => { const a = austin(new Date()); return a.wd * DAY + a.h * 60 + a.min; };
  // dates of this week's Sunday..Saturday in Austin
  const week = [...Array(7)].map((_, i) => new Date(Date.UTC(nowA.y, nowA.m - 1, nowA.d - nowA.wd + i)));
  const iso = (d) => d.toISOString().slice(0, 10);
  const offsetMin = (d) => { // Austin UTC offset (minutes) on that date
    const t = new Date(d.getTime() + 18 * 3600e3), a = austin(t);
    return Math.round((Date.UTC(a.y, a.m - 1, a.d, a.h, a.min) - t.getTime()) / 60000);
  };
  // NOAA approximation, used until (or if) the weather service answers
  function solar(d) {
    const rad = Math.PI / 180;
    const n = Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
    const g = (2 * Math.PI / 365) * (n - 1);
    const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(LAT * rad) * Math.cos(dec)) - Math.tan(LAT * rad) * Math.tan(dec)) / rad;
    const off = offsetMin(d);
    return { rise: 720 - 4 * (LON + ha) - eqt + off, set: 720 - 4 * (LON - ha) - eqt + off };
  }
  let sun = week.map(solar);
  fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&daily=sunrise,sunset&timezone=${encodeURIComponent(TZ)}&start_date=${iso(week[0])}&end_date=${iso(week[6])}`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((j) => {
      const hm = (s) => { const [h, m] = s.slice(11, 16).split(":"); return +h * 60 + +m; };
      if (j.daily?.sunrise?.length === 7) {
        sun = j.daily.sunrise.map((r, i) => ({ rise: hm(r), set: hm(j.daily.sunset[i]) }));
        drawBand(); dirty = true; renderClock();
      }
    })
    .catch(() => { $("suncredit").textContent = "NOAA formula"; $("suncredit").removeAttribute("href"); });

  function light(t) {
    const di = Math.floor(mod(t, WEEK) / DAY), m = mod(t, DAY), { rise, set } = sun[di];
    const day = smooth(rise - 30, rise + 30, m) * (1 - smooth(set - 30, set + 30, m));
    const warm = Math.max(Math.exp(-(((m - rise) / 38) ** 2)), Math.exp(-(((m - set) / 38) ** 2)));
    return { day, warm };
  }

  // ---------- hours ----------
  function isOpen(c, t) {
    if (!c.hours) return null;
    for (const [a, b] of c.hours) if (t >= a && t < b) return true;
    return false;
  }
  const allWeek = (h) => h.length === 1 && h[0][0] === 0 && h[0][1] === WEEK;
  function fmtTime(m) {
    m = mod(Math.round(m), DAY);
    const h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? "AM" : "PM", h12 = h % 12 || 12;
    return `${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${ap}`;
  }
  function status(c, t) {
    const h = c.hours;
    if (allWeek(h)) return { open: true, text: "24 hours" };
    for (const [a, b] of h) {
      if (t >= a && t < b) {
        let end = b;
        if (end === WEEK && h[0][0] === 0) end = WEEK + h[0][1];
        return { open: true, text: `closes ${when(t, end)}` };
      }
    }
    const nx = h.find(([a]) => a > t);
    const at = nx ? nx[0] : h.length ? h[0][0] + WEEK : null;
    return { open: false, text: at == null ? "closed all week" : `opens ${when(t, at)}` };
  }
  function when(t, at) {
    const sameDay = Math.floor(t / DAY) === Math.floor(at / DAY);
    const tomorrow = Math.floor(at / DAY) - Math.floor(t / DAY) === 1;
    const d = DAYS[Math.floor(mod(at, WEEK) / DAY)];
    return `${fmtTime(at)}${sameDay ? "" : tomorrow && at - t < 18 * 60 ? "" : " " + d.slice(0, 3)}`;
  }
  function dayHours(c, d) {
    const h = c.hours, s = d * DAY, e = s + DAY;
    if (allWeek(h)) return "24 hours";
    if (h.some(([a, b]) => a <= s && b >= e)) return "24 hours";
    const ends = new Set(h.map(([, b]) => b));
    const cont = ends.has(s) || (s === 0 && ends.has(WEEK));
    const parts = [];
    for (const [a, b] of h) {
      if (a < s || a >= e || (a === s && cont)) continue;
      let end = b;
      if (end === WEEK && h[0][0] === 0) end = WEEK + h[0][1];
      parts.push(`${fmtTime(a)} – ${fmtTime(end)}`);
    }
    return parts.length ? parts.join(", ") : null;
  }

  // ---------- basemap paths (world coordinates) ----------
  function polyPath(list) {
    const p = new Path2D();
    for (const poly of list) for (const r of poly) {
      p.moveTo(r[0], r[1]);
      for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]);
      p.closePath();
    }
    return p;
  }
  function linePath(list) {
    const p = new Path2D();
    for (const r of list) {
      p.moveTo(r[0], r[1]);
      for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]);
    }
    return p;
  }
  const R = BM.roads || {};
  const ROADS = [
    // class, width px at base zoom, fade-in zoom
    ["primary", 1.6, 0], ["trunk", 2.2, 0], ["motorway", 2.8, 0],
  ].filter(([k]) => R[k]).map(([k, w, z]) => ({ k, w, z, path: linePath(R[k]) }));
  // one path per polygon so overlapping areas don't cancel each other out
  const WATER = (BM.water || []).map((p) => polyPath([p]));
  const PARKS = (BM.parks || []).map((p) => polyPath([p]));
  const RIVERS = linePath((BM.rivers || []).filter((r) => r.w === 2).map((r) => r.p));
  const STREAMS = linePath((BM.rivers || []).filter((r) => r.w === 1).map((r) => r.p));

  const PAL = {
    land: [[241, 236, 225], [16, 23, 42]],
    park: [[216, 229, 196], [14, 26, 33]],
    water: [[163, 205, 226], [6, 10, 22]],
    road: [[255, 255, 253], [27, 35, 56]],
    hwy: [[250, 219, 150], [37, 41, 60]],
    label: [[128, 116, 100], [92, 106, 138]],
    wlabel: [[86, 136, 166], [52, 70, 104]],
  };
  const pal = (k, n) => mix(PAL[k][0], PAL[k][1], n);

  const PLACES = [
    ["Downtown", 30.2685, -97.7430], ["East Austin", 30.2640, -97.7180], ["South Congress", 30.2470, -97.7505],
    ["Zilker", 30.2635, -97.7700], ["Hyde Park", 30.3060, -97.7300], ["Mueller", 30.2990, -97.7050],
    ["UT Campus", 30.2850, -97.7350], ["The Domain", 30.4020, -97.7250], ["Clarksville", 30.2800, -97.7600],
    ["North Loop", 30.3180, -97.7180], ["Montopolis", 30.2330, -97.6990], ["Allandale", 30.3420, -97.7480],
    ["Crestview", 30.3440, -97.7240], ["Barton Hills", 30.2550, -97.7840], ["Bouldin Creek", 30.2520, -97.7570],
    ["Windsor Park", 30.3110, -97.6930], ["St. Elmo", 30.2160, -97.7660], ["Round Rock", 30.5080, -97.6790],
    ["Pflugerville", 30.4390, -97.6200], ["Cedar Park", 30.5052, -97.8203], ["Oak Hill", 30.2380, -97.8640],
  ].map(([n, la, lo]) => ({ n, xy: proj(la, lo) }));
  const WATERS = [
    ["Lady Bird Lake", 30.2625, -97.7550], ["Lake Austin", 30.3020, -97.7920], ["Colorado River", 30.2400, -97.6900],
  ].map(([n, la, lo]) => ({ n, xy: proj(la, lo) }));

  // ---------- view ----------
  const view = { cx: 0, cy: 0, scale: 0.05 };
  let scale0 = 0.05;
  function fit() {
    const [x0, y0] = proj(30.405, -97.83), [x1, y1] = proj(30.205, -97.665);
    const padT = 20, padB = 90;
    scale0 = Math.min(W / (x1 - x0), (H - padT - padB) / (y1 - y0));
    view.scale = scale0;
    view.cx = (x0 + x1) / 2;
    view.cy = (y0 + y1) / 2 + (padB - padT) / 2 / scale0;
  }
  const toScreen = (x, y) => [(x - view.cx) * view.scale + W / 2, (y - view.cy) * view.scale + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / view.scale + view.cx, (sy - H / 2) / view.scale + view.cy];
  function zoomAt(sx, sy, f) {
    const [wx, wy] = toWorld(sx, sy);
    view.scale = clamp(view.scale * f, scale0 * 0.45, scale0 * 14);
    view.cx = wx - (sx - W / 2) / view.scale;
    view.cy = wy - (sy - H / 2) / view.scale;
    dirty = true; hideTag(); placeCard();
  }

  // ---------- state ----------
  let t = nowT(), following = true, playing = false, dirty = true;
  let hover = null, selected = null;
  let showUnknown = true;

  // ---------- squircle ----------
  const SQ = (() => { // unit superellipse, n = 4.2, 48 points
    const pts = [], n = 4.2;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pts.push([Math.sign(c) * Math.abs(c) ** (2 / n) * 0.5, Math.sign(s) * Math.abs(s) ** (2 / n) * 0.5]);
    }
    return pts;
  })();
  function pinPath(x, cy, size, tail) {
    const p = new Path2D();
    // squircle, with a little pointer underneath when open
    const k = 0.5 * size;
    let started = false;
    for (let i = 0; i < SQ.length; i++) {
      const [ux, uy] = SQ[(i + 12) % SQ.length]; // start at bottom centre
      const px = x + ux * size, py = cy + uy * size;
      if (!started) {
        if (tail > 0.5) { p.moveTo(x - tail * 0.9, cy + k - 0.4); p.lineTo(x, cy + k + tail); p.lineTo(x + tail * 0.9, cy + k - 0.4); }
        else p.moveTo(px, py);
        started = true;
        continue;
      }
      if (tail > 0.5 && Math.abs(px - x) < tail * 0.9 && py > cy) continue;
      p.lineTo(px, py);
    }
    p.closePath();
    return p;
  }
  function cup(x, y, s, color, steam) {
    // a little vector coffee cup, centred at x,y, s = tile size
    const u = s / 24;
    ctx.save();
    ctx.translate(x, y + u * 1.6);
    ctx.scale(u, u);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.beginPath(); // cup body
    ctx.moveTo(-6.2, -3.2); ctx.lineTo(4.2, -3.2); ctx.lineTo(3.4, 3.2);
    ctx.quadraticCurveTo(3.1, 5, 1.3, 5); ctx.lineTo(-3.3, 5); ctx.quadraticCurveTo(-5.1, 5, -5.4, 3.2); ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(4.8, 0, 2.2, -Math.PI / 2, Math.PI / 2); ctx.stroke(); // handle
    ctx.beginPath(); ctx.roundRect(-7.6, 6.3, 13.6, 1.6, 0.8); ctx.fill(); // saucer
    if (steam > 0.02) {
      ctx.globalAlpha *= steam; ctx.lineWidth = 1.2; ctx.lineCap = "round";
      for (const dx of [-2.6, 0.8]) {
        ctx.beginPath(); ctx.moveTo(dx, -5); ctx.bezierCurveTo(dx - 1.4, -6.6, dx + 1.4, -7.6, dx, -9.4); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- draw ----------
  function draw() {
    const { day, warm } = light(t);
    const n = 1 - day;
    const zf = clamp(Math.pow(view.scale / scale0, 0.5), 0.8, 1.9);
    const ctxScale = dpr * view.scale;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = rgb(pal("land", n));
    ctx.fillRect(0, 0, W, H);

    // world layers
    ctx.setTransform(ctxScale, 0, 0, ctxScale, dpr * (W / 2 - view.cx * view.scale), dpr * (H / 2 - view.cy * view.scale));
    const px = 1 / view.scale;
    ctx.fillStyle = rgb(pal("park", n));
    for (const p of PARKS) ctx.fill(p, "evenodd");
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const zr = view.scale / scale0;
    ctx.strokeStyle = rgb(pal("water", n));
    const sa = smooth(1.2, 2.2, zr);
    if (sa > 0) { ctx.globalAlpha = sa * 0.8; ctx.lineWidth = 0.9 * px * zf; ctx.stroke(STREAMS); ctx.globalAlpha = 1; }
    ctx.lineWidth = 1.5 * px * zf; ctx.stroke(RIVERS);
    ctx.fillStyle = rgb(pal("water", n));
    for (const p of WATER) ctx.fill(p, "evenodd");
    for (const r of ROADS) {
      const a = r.z ? smooth(r.z, r.z + 0.6, zr) : 1;
      if (a <= 0) continue;
      const big = r.k === "motorway" || r.k === "trunk";
      ctx.globalAlpha = a * (big ? 1 : lerp(1, 0.9, n));
      ctx.strokeStyle = rgb(big ? pal("hwy", n) : pal("road", n));
      ctx.lineWidth = r.w * px * Math.pow(zr, 0.55);
      ctx.stroke(r.path);
    }
    ctx.globalAlpha = 1;

    // dusk and dawn: a warm wash
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (warm > 0.01) {
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = `rgba(255,128,80,${0.55 * warm})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }

    // place labels
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const la = smooth(0.7, 1.1, zr) * lerp(0.9, 0.75, n);
    if (la > 0) {
      ctx.font = `600 ${10.5}px Figtree, system-ui, sans-serif`;
      ctx.fillStyle = rgb(pal("label", n), la);
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "1.6px";
      for (const p of PLACES) {
        const [sx, sy] = toScreen(...p.xy);
        if (sx < -80 || sx > W + 80 || sy < -20 || sy > H + 20) continue;
        ctx.fillText(p.n.toUpperCase(), sx, sy);
      }
      ctx.font = `italic 500 ${11.5}px Figtree, system-ui, sans-serif`;
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0.6px";
      ctx.fillStyle = rgb(pal("wlabel", n), la);
      for (const p of WATERS) { const [sx, sy] = toScreen(...p.xy); ctx.fillText(p.n, sx, sy); }
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = "0px";
    }

    // pins
    // pins shrink faster than the map when zoomed out, and grow when zoomed in
    const pz = clamp(Math.pow(view.scale / scale0, 0.65), 0.55, 2.4);
    const P_OPEN = 13 * pz, P_CLOSED = Math.max(4, 5 * pz);
    const geo = [];
    for (const c of byY) {
      const [sx, sy] = toScreen(c.x, c.y);
      if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) { c.geo = null; continue; }
      if (!c.hours) {
        if (!showUnknown) { c.geo = null; continue; }
        c.geo = { x: sx, y: sy, r: Math.max(1.4, 1.7 * pz) + c.hv * 1.5, unknown: true };
        continue;
      }
      const s = c.s, size = lerp(P_CLOSED, P_OPEN, s) * (1 + 0.35 * c.hv), tail = 3.4 * pz * s * (1 + 0.35 * c.hv);
      c.geo = { x: sx, y: sy - s * (tail + size / 2), size, tail, s, ty: sy };
      geo.push(c);
    }

    // night glow, behind everything
    if (n > 0.02) {
      ctx.globalCompositeOperation = "lighter";
      for (const c of geo) {
        const g = c.geo;
        if (g.s < 0.05) continue;
        const r = g.size * 2.6;
        const grad = ctx.createRadialGradient(g.x, g.y, g.size * 0.2, g.x, g.y, r);
        grad.addColorStop(0, `rgba(255,190,96,${0.34 * n * g.s})`);
        grad.addColorStop(0.45, `rgba(255,160,70,${0.1 * n * g.s})`);
        grad.addColorStop(1, "rgba(255,150,60,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(g.x - r, g.y - r, r * 2, r * 2);
        // a pool of light on the ground
        const gr = ctx.createRadialGradient(g.x, g.ty, 0, g.x, g.ty, g.size * 1.3);
        gr.addColorStop(0, `rgba(255,200,120,${0.22 * n * g.s})`);
        gr.addColorStop(1, "rgba(255,200,120,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(g.x - g.size * 1.3, g.ty - g.size * 1.3, g.size * 2.6, g.size * 2.6);
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // hours-unknown dots
    if (showUnknown) {
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = rgb(mix([166, 156, 142], [70, 82, 110], n));
      ctx.fillStyle = rgb(pal("land", n), 0.6);
      for (const c of byY) {
        const g = c.geo;
        if (!g || !g.unknown) continue;
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    // closed first, then open on top
    const order = geo.slice().sort((a, b) => (a.s > 0.5) - (b.s > 0.5) || a.y - b.y);
    if (hover && order.includes(hover)) { order.splice(order.indexOf(hover), 1); order.push(hover); }
    if (selected && selected.geo && order.includes(selected)) { order.splice(order.indexOf(selected), 1); order.push(selected); }
    for (const c of order) {
      const g = c.geo, s = g.s;
      const closedC = mix([212, 203, 188], [30, 40, 66], n);
      const openC = mix([255, 250, 240], [255, 214, 130], n);
      const path = pinPath(g.x, g.y, g.size, g.tail);
      // soft drop shadow by day
      if (s > 0.1 && n < 0.9) {
        ctx.save(); ctx.translate(0, 1.5); ctx.fillStyle = `rgba(60,40,20,${0.18 * s * (1 - n)})`; ctx.fill(path); ctx.restore();
      }
      if (s > 0.5 && n > 0.1) {
        const gr = ctx.createLinearGradient(0, g.y - g.size / 2, 0, g.y + g.size / 2);
        gr.addColorStop(0, rgb(mix(openC, [255, 236, 180], n)));
        gr.addColorStop(1, rgb(mix(openC, [255, 190, 92], n)));
        ctx.fillStyle = gr;
      } else ctx.fillStyle = rgb(mix(closedC, openC, s));
      ctx.fill(path);
      // border: espresso by day, lit edge at night
      const bc = mix(mix([182, 170, 152], [46, 58, 90], n), mix([74, 52, 38], [255, 222, 150], n), s);
      ctx.lineWidth = c === selected ? 2.4 : lerp(0.8, 1.5, s);
      ctx.strokeStyle = c === selected ? rgb(n > 0.5 ? [255, 255, 255] : [43, 37, 32]) : rgb(bc);
      ctx.stroke(path);
      if (g.size > 10 && s > 0.15) {
        ctx.globalAlpha = smooth(0.15, 0.7, s);
        cup(g.x, g.y, g.size, rgb(mix([107, 70, 48], [58, 36, 22], n)), c === hover ? 1 : 0);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------- clock, band ----------
  function renderClock() {
    const di = Math.floor(t / DAY);
    $("day").textContent = DAYS[di] + " · " + week[di].toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    $("time").textContent = fmtTime(Math.round(t / 5) * 5);
    $("rise").textContent = fmtTime(sun[di].rise);
    $("set").textContent = fmtTime(sun[di].set);
    let open = 0;
    for (const c of known) if (isOpen(c, t)) open++;
    $("nopen").textContent = open;
    const track = $("track");
    track.setAttribute("aria-valuenow", Math.round(t));
    track.setAttribute("aria-valuetext", `${DAYS[di]} ${fmtTime(t)}, ${open} open`);
    $("thumb").style.left = (t / WEEK) * 100 + "%";
    $("nowmark").style.left = (nowT() / WEEK) * 100 + "%";
    document.querySelectorAll("#days span").forEach((s, i) => s.classList.toggle("on", i === di));
    document.documentElement.classList.toggle("night", light(t).day < 0.5);
    $("nowbtn").setAttribute("aria-pressed", following);
  }
  const band = $("band"), bctx = band.getContext("2d");
  function drawBand() {
    const w = band.clientWidth, h = band.clientHeight;
    if (!w) return;
    band.width = Math.round(w * dpr); band.height = Math.round(h * dpr);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let x = 0; x < w; x++) {
      const tt = (x / w) * WEEK, { day, warm } = light(tt);
      let c = mix([22, 30, 54], [246, 222, 164], day);
      c = mix(c, [240, 140, 96], warm * 0.55);
      bctx.fillStyle = rgb(c);
      bctx.fillRect(x, 0, 1.5, h);
    }
    bctx.fillStyle = "rgba(255,255,255,0.35)";
    for (let d = 1; d < 7; d++) bctx.fillRect(Math.round((d / 7) * w), 0, 1, h);
    // opening counts as a faint sparkline: how many shops are open over the week
    bctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const tt = (x / w) * WEEK; let k = 0;
      for (const c of known) if (isOpen(c, tt)) k++;
      const y = h - 2 - (k / known.length) * (h - 5);
      x ? bctx.lineTo(x, y) : bctx.moveTo(x, y);
    }
    bctx.strokeStyle = "rgba(201,114,47,0.85)"; bctx.lineWidth = 1.2; bctx.stroke();
  }
  $("days").innerHTML = DAYS.map((d, i) =>
    `<span style="left:${((i + 0.5) / 7) * 100}%">${d.slice(0, 3)}<small>${week[i].getUTCDate()}</small></span>`).join("");

  // ---------- tag + card ----------
  const tag = $("tag"), card = $("card");
  function hideTag() { tag.hidden = true; }
  function showTag(c) {
    if (!c.geo) return hideTag();
    const g = c.geo;
    const top = g.unknown ? g.y - g.r - 8 : g.y - g.size / 2 - 8;
    tag.style.left = g.x + "px"; tag.style.top = top + "px";
    const st = c.hours ? status(c, t) : null;
    tag.innerHTML = `${esc(c.name)}<small>${st ? (st.open ? "Open · " : "Closed · ") + st.text : "Hours not listed"}</small>`;
    tag.hidden = false;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  function gmaps(c) {
    const q = [c.name, c.addr, (c.city || "Austin") + ", TX"].filter(Boolean).join(", ");
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }
  function osmUrl(c) {
    const type = { n: "node", w: "way", r: "relation" }[c.id[0]];
    return `https://www.openstreetmap.org/${type}/${c.id.slice(1)}`;
  }
  function renderCard() {
    const c = selected;
    if (!c) { card.hidden = true; return; }
    const di = Math.floor(t / DAY);
    let html = `<button class="x" aria-label="Close">×</button><h2>${esc(c.name)}</h2>`;
    if (c.branch && c.branch !== c.name) html += `<div class="branch">${esc(c.branch)}</div>`;
    if (c.hours) {
      const st = status(c, t);
      html += `<div class="status ${st.open ? "open" : ""}"><i class="dot"></i>${st.open ? "Open" : "Closed"} <span>· ${esc(st.text)}</span></div>`;
      html += `<h3>Hours</h3><table>`;
      for (let d = 0; d < 7; d++) {
        const dh = dayHours(c, d);
        html += `<tr class="${d === di ? "on" : ""}"><td>${DAYS[d].slice(0, 3)}</td><td>${dh ? esc(dh) : '<span class="closedday">Closed</span>'}</td></tr>`;
      }
      html += `</table>`;
    } else {
      html += `<div class="status"><i class="dot"></i>Hours not listed</div>`;
    }
    if (c.addr) html += `<h3>Address</h3><div class="addr">${esc(c.addr)}${c.city ? `<br>${esc(c.city)}, TX${c.zip ? " " + c.zip : ""}` : ""}</div>`;
    const f = c.f || {}, chips = [];
    if ("outdoor" in f) chips.push(f.outdoor ? ["Patio", ""] : ["No patio", "no"]);
    if ("wifi" in f) chips.push(f.wifi ? ["Wi-Fi", ""] : ["No Wi-Fi", "no"]);
    if ("wheelchair" in f) chips.push(f.wheelchair === "yes" ? ["Wheelchair accessible", ""] : f.wheelchair === "limited" ? ["Limited wheelchair access", ""] : ["Not wheelchair accessible", "no"]);
    if ("drive" in f) chips.push(f.drive ? ["Drive-through", ""] : ["No drive-through", "no"]);
    if (chips.length) html += `<h3>Good to know</h3><div class="chips">${chips.map(([l, k]) => `<span class="chip ${k}">${l}</span>`).join("")}</div>`;
    const links = [];
    if (c.website) links.push(`<a href="${esc(c.website)}" target="_blank" rel="noopener">Website</a>`);
    if (c.instagram) {
      const ig = /^https?:/.test(c.instagram) ? c.instagram : "https://instagram.com/" + c.instagram.replace(/^@/, "");
      links.push(`<a href="${esc(ig)}" target="_blank" rel="noopener">Instagram</a>`);
    }
    if (c.phone) links.push(`<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ""))}">${esc(c.phone)}</a>`);
    if (links.length) html += `<h3>Links</h3><div class="links">${links.join("")}</div>`;
    html += `<a class="gmaps" href="${gmaps(c)}" target="_blank" rel="noopener">Open in Google Maps ↗</a>`;
    const checked = c.checked ? ` · checked ${new Date(c.checked + "T12:00").toLocaleDateString("en-US", { month: "short", year: "numeric" })}` : "";
    html += `<div class="src">From <a href="${osmUrl(c)}" target="_blank" rel="noopener">OpenStreetMap</a>${checked}${c.hours ? " · holiday hours not shown" : ""}</div>`;
    card.innerHTML = html;
    card.querySelector(".x").onclick = () => select(null);
    card.hidden = false;
    placeCard();
  }
  function placeCard() {
    if (!selected || card.hidden || innerWidth <= 700) return;
    const g = selected.geo;
    if (!g) return;
    const cw = card.offsetWidth, ch = card.offsetHeight, gap = 18;
    const half = (g.size || g.r * 2) / 2;
    let x = g.x + half + gap;
    if (x + cw > W - 12) x = g.x - half - gap - cw;
    if (x < 12) x = clamp(g.x - cw / 2, 12, W - cw - 12);
    const y = clamp(g.y - ch / 2, 12, H - ch - 90);
    card.style.left = x + "px"; card.style.top = y + "px";
  }
  function select(c) {
    selected = c; dirty = true;
    renderCard();
  }

  // ---------- hit test ----------
  function hit(sx, sy) {
    let best = null, bd = Infinity;
    for (const c of CAFES) {
      const g = c.geo;
      if (!g) continue;
      let d;
      if (g.unknown) d = Math.hypot(sx - g.x, sy - g.y) - Math.max(g.r, 5);
      else {
        const half = g.size / 2 + 2;
        const dx = Math.abs(sx - g.x), dy = Math.abs(sy - g.y);
        d = dx <= half && dy <= half ? -1 - g.s : Math.hypot(Math.max(0, dx - half), Math.max(0, dy - half));
        if (g.s < 0.5 && d > 0) d -= 3; // small closed pins get a little extra reach
      }
      if (d < 4 && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // ---------- input: pan, zoom, click ----------
  const pts = new Map();
  let drag = null, pinch = null;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pts.size === 1) drag = { x: e.offsetX, y: e.offsetY, cx: view.cx, cy: view.cy, moved: 0 };
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), scale: view.scale };
      drag = null;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.scale * d) / pinch.d / view.scale);
      return;
    }
    if (drag) {
      const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (drag.moved > 4) {
        canvas.classList.add("dragging");
        view.cx = drag.cx - dx / view.scale; view.cy = drag.cy - dy / view.scale;
        dirty = true; hideTag(); placeCard();
      }
      return;
    }
    const h = hit(e.offsetX, e.offsetY);
    if (h !== hover) { hover = h; dirty = true; }
    canvas.classList.toggle("over", !!h);
    h ? showTag(h) : hideTag();
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (drag && e.type === "pointerup" && drag.moved <= 4) {
      const h = hit(e.offsetX, e.offsetY);
      select(h && h !== selected ? h : null);
      if (h) hideTag();
    }
    drag = null;
    canvas.classList.remove("dragging");
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("pointerleave", () => { if (!drag) { hover = null; hideTag(); dirty = true; } });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const k = e.ctrlKey ? 0.01 : 0.0018;
    zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * k));
  }, { passive: false });
  canvas.addEventListener("dblclick", (e) => zoomAt(e.offsetX, e.offsetY, 2));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") select(null);
  });
  $("showunknown").addEventListener("change", (e) => { showUnknown = e.target.checked; dirty = true; });

  // ---------- time controls ----------
  const track = $("track");
  function setT(v, keepFollow = false) {
    t = mod(v, WEEK);
    if (!keepFollow) following = false;
    renderClock(); dirty = true;
    if (selected) renderCard();
    if (hover && !tag.hidden) showTag(hover);
  }
  function trackT(e) {
    const r = track.getBoundingClientRect();
    return clamp((e.clientX - r.left) / r.width, 0, 0.99999) * WEEK;
  }
  let tdrag = false;
  track.addEventListener("pointerdown", (e) => {
    tdrag = true; track.setPointerCapture(e.pointerId); setPlaying(false); setT(trackT(e)); track.focus({ focusVisible: false });
  });
  track.addEventListener("pointermove", (e) => { if (tdrag) setT(trackT(e)); });
  track.addEventListener("pointerup", () => { tdrag = false; });
  track.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 15, ArrowLeft: -15, ArrowUp: 15, ArrowDown: -15, PageUp: DAY, PageDown: -DAY }[e.key];
    if (step) { e.preventDefault(); setT(Math.round(t / 15) * 15 + step * (e.shiftKey && Math.abs(step) < DAY ? 4 : 1)); }
    if (e.key === "Home") setT(0);
    if (e.key === "End") setT(WEEK - 15);
    if (e.key === " ") { e.preventDefault(); setPlaying(!playing); }
  });
  function setPlaying(p) {
    playing = p;
    $("play").setAttribute("aria-label", p ? "Pause" : "Play");
    $("playicon").innerHTML = p ? '<path d="M2.5 1.5h3.2v11H2.5zM8.3 1.5h3.2v11H8.3z"/>' : '<path d="M3 1.5v11l9.5-5.5z"/>';
  }
  $("play").addEventListener("click", () => { setPlaying(!playing); if (playing) following = false; });
  $("nowbtn").addEventListener("click", () => { setPlaying(false); following = true; setT(nowT(), true); });

  // ---------- sizing ----------
  function resize() {
    const first = !W;
    W = stage.clientWidth; H = stage.clientHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (first) fit();
    drawBand(); dirty = true; placeCard();
  }
  new ResizeObserver(resize).observe(stage);

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(64, now - last); last = now;
    if (playing) setT(t + dt * 0.06, false); // one hour per second
    else if (following && Math.floor(nowT()) !== Math.floor(t)) setT(nowT(), true);
    let moving = false;
    for (const c of CAFES) {
      if (!c.hours) { const th = c === hover ? 1 : 0; if (Math.abs(c.hv - th) > 0.01) { c.hv += (th - c.hv) * 0.3; moving = true; } continue; }
      const target = isOpen(c, t) ? 1 : 0;
      if (c.s < 0) c.s = target;
      if (Math.abs(c.s - target) > 0.004) { c.s += (target - c.s) * 0.16; moving = true; } else c.s = target;
      const th = c === hover || c === selected ? 1 : 0;
      if (Math.abs(c.hv - th) > 0.01) { c.hv += (th - c.hv) * 0.3; moving = true; } else c.hv = th;
    }
    if (dirty || moving) {
      draw(); dirty = false;
      if (selected) placeCard();
    }
    requestAnimationFrame(frame);
  }
  resize();
  renderClock();
  requestAnimationFrame(frame);

  window.__coffee = { setT, get t() { return t; }, select: (name) => select(CAFES.find((c) => c.name.includes(name) && c.hours)), view, zoomAt };
})();
