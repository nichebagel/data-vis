(() => {
  // ---------- tuning ----------
  const THRESHOLD = 55;            // millions: countries above this are split into regions
  const MAX_SHEEP = 900;           // per round; keeps sheep big enough to be cute
  const SCALES = [10e3, 25e3, 50e3, 100e3, 250e3, 500e3, 1e6, 2e6];
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const LOOSE = 1.45;              // flock spread while grazing
  const DOG_R = 70;                // how far the dog's presence reaches beyond a flock's edge
  const TOL = 0.1;                 // win when a merged flock is within ±10% of the target
  let TOP = 72; const BOTTOM = 48; // keep flocks clear of the HUD and tips

  // ---------- places ----------
  const SUB_TYPE = {
    "United States": "State", India: "State", China: "Province", Indonesia: "Province", Pakistan: "Province",
    Nigeria: "State", Brazil: "State", Bangladesh: "Division", Russia: "Federal District", Ethiopia: "Region",
    Mexico: "State", Japan: "Region", Egypt: "Governorate", Philippines: "Region", "DR Congo": "Province",
    Vietnam: "Region", Iran: "Province", Turkey: "Region", Germany: "State", Thailand: "Region",
    "United Kingdom": "Region", Tanzania: "Region", France: "Region", "South Africa": "Province", Italy: "Region",
    Kenya: "Province",
  };
  const TYPE_EXCEPTIONS = {
    Beijing: "Municipality", Shanghai: "Municipality", Tianjin: "Municipality", Chongqing: "Municipality",
    Guangxi: "Autonomous Region", Xinjiang: "Autonomous Region", Tibet: "Autonomous Region",
    "Inner Mongolia": "Autonomous Region", Ningxia: "Autonomous Region",
    Delhi: "Territory", "Jammu & Kashmir": "Territory", Puducherry: "Territory", Chandigarh: "Territory",
    Scotland: "Nation", Wales: "Nation", "Northern Ireland": "Nation", "District of Columbia": "District",
    "Mexico City": "Capital", "Federal District": "Capital District", Islamabad: "Capital Territory",
    "FCT Abuja": "Capital Territory", "Addis Ababa": "City", "Dire Dawa": "City", Kinshasa: "City-Province",
    Jakarta: "Capital Region", Yogyakarta: "Special Region", "Overseas France": "Overseas",
  };
  const flagFromISO = (iso) => String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
  const tagFlag = (code) => String.fromCodePoint(0x1f3f4, ...[...code].map((c) => 0xe0000 + c.charCodeAt(0)), 0xe007f);
  const ENGLAND = tagFlag("gbeng");
  const SUB_FLAG = { Scotland: tagFlag("gbsct"), Wales: tagFlag("gbwls"), "Northern Ireland": flagFromISO("GB") };

  const units = [];
  for (const [continent, list] of Object.entries(WORLD)) {
    for (const [country, pop] of list) {
      const subs = SUBDIVISIONS[country];
      const cflag = flagFromISO(ISO2[country]);
      if (subs && pop > THRESHOLD) {
        const sum = subs.reduce((s, x) => s + x[1], 0);
        const f = country === "United States" ? 1 : pop / sum;
        for (const [name, p] of subs) {
          let flag = cflag;
          if (country === "United Kingdom") flag = SUB_FLAG[name] || ENGLAND;
          units.push({
            name, country, continent, pop: p * f, isSub: true, flag,
            type: TYPE_EXCEPTIONS[name] || SUB_TYPE[country] || "Region",
          });
        }
      } else {
        units.push({ name: country, country, continent, pop, isSub: false, flag: cflag, type: null });
      }
    }
  }
  const shortCountry = { "United States": "USA", "United Kingdom": "UK" };
  const fmtPop = (m) =>
    m >= 100 ? `${Math.round(m)}M` : m >= 10 ? `${m.toFixed(1)}M` : m >= 1 ? `${m.toFixed(2)}M` : `${Math.round(m * 1000)}K`;
  const fmtScale = (s) => (s >= 1e6 ? `${s / 1e6}M` : `${s / 1e3}K`);
  const describe = (u) => (u.isSub ? `${u.flag} ${u.name} (${u.type}, ${shortCountry[u.country] || u.country})` : `${u.flag} ${u.name}`);

  // ---------- dom ----------
  const $ = (id) => document.getElementById(id);
  const stage = $("stage"), canvas = $("c"), ctx = canvas.getContext("2d");

  // ---------- state ----------
  let W = 0, H = 0, dpr = 1;
  let flocks = [];
  let spacing = 8, perSheep = 100e3;
  let target = null, roundNo = 0;
  let mode = "intro";                 // intro | play | won
  let pointer = null;
  let downAt = null;
  let particles = [];
  let nextBaa = 120;
  const dog = { x: 0, y: 0, vx: 0, vy: 0, face: 1, wag: 0, legs: 0, bark: 0, happy: 0 };

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const sample = (arr, n) => arr.slice().sort(() => Math.random() - 0.5).slice(0, n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerpAngle = (a, b, t) => a + ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * t;
  const radius = (f) => spacing * Math.sqrt(f.sheep.length) * LOOSE;
  const flockPop = (f) => f.units.reduce((s, u) => s + u.pop, 0);
  const sheepFor = (u) => Math.max(1, Math.round((u.pop * 1e6) / perSheep));

  // ---------- rounds ----------
  function newRound() {
    let herds, goal;
    for (let tries = 0; tries < 400 && !goal; tries++) {
      const n = 5 + Math.floor(Math.random() * 4);               // 5–8 herds
      const base = Math.exp(rand(Math.log(0.6), Math.log(30)));  // size band for this round
      const pool = units.filter((u) => u.pop >= base / 3 && u.pop <= base * 1.6);
      if (pool.length < n + 2) continue;
      // variety: at most two herds from any one country
      const perCountry = {};
      herds = [];
      for (const u of sample(pool, pool.length)) {
        if ((perCountry[u.country] || 0) >= 2) continue;
        perCountry[u.country] = (perCountry[u.country] || 0) + 1;
        herds.push(u);
        if (herds.length === n) break;
      }
      if (herds.length < n) continue;
      const sum = sample(herds, Math.random() < 0.6 ? 2 : 3).reduce((s, u) => s + u.pop, 0);
      const cands = units.filter((u) => !herds.includes(u) && Math.abs(u.pop / sum - 1) < 0.05);
      if (!cands.length) continue;
      const countries = cands.filter((u) => !u.isSub);
      goal = countries.length && Math.random() < 0.7 ? pick(countries) : pick(cands);
    }
    target = goal;
    roundNo += 1;

    const total = (s) => herds.reduce((n, u) => n + Math.max(1, Math.round((u.pop * 1e6) / s)), 0);
    perSheep = SCALES.find((s) => total(s) <= MAX_SHEEP) || SCALES[SCALES.length - 1];
    $("round").textContent = `Round ${roundNo}`;
    $("goal").innerHTML = `Gather a flock as large as <b>${describe(target)}</b>`;
    $("scale").textContent = `${fmtPop(target.pop)} people  ·  1 sheep = ${fmtScale(perSheep)}`;
    measureHud();
    const N = total(perSheep);
    spacing = clamp(Math.sqrt((0.2 * W * (H - TOP - BOTTOM)) / (Math.PI * N * LOOSE * LOOSE)), 4, 14);

    flocks = [];
    for (const u of herds.sort((a, b) => b.pop - a.pop)) {
      const f = { units: [u], sheep: [], x: 0, y: 0, vx: 0, vy: 0, alarm: 0 };
      const n = sheepFor(u);
      place(f, n);
      for (let i = 0; i < n; i++) f.sheep.push(newSheep(u, f));
      flocks.push(f);
    }
    particles = [];
    mode = mode === "intro" ? "intro" : "play";
  }
  function measureHud() {
    TOP = document.querySelector(".hud").getBoundingClientRect().bottom - stage.getBoundingClientRect().top - 4;
  }

  function place(f, n) {
    const R = spacing * Math.sqrt(n) * LOOSE;
    let best = { x: W / 2, y: H / 2 }, bestGap = -Infinity;
    for (let t = 0; t < 300; t++) {
      const x = rand(R + 12, Math.max(R + 13, W - R - 12));
      const y = rand(TOP + R + 44, Math.max(TOP + R + 45, H - BOTTOM - R));
      let gap = Infinity;
      for (const o of flocks) gap = Math.min(gap, Math.hypot(o.x - x, o.y - y) - R - radius(o));
      if (Math.hypot(dog.x - x, dog.y - y) < R + DOG_R) gap -= 40;
      if (gap > 50) { best = { x, y }; break; }
      if (gap > bestGap) { bestGap = gap; best = { x, y }; }
    }
    f.x = best.x; f.y = best.y;
  }

  function newSheep(u, f) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * spacing * Math.sqrt(f.sheep.length + 30) * 2.2;
    return {
      unit: u, x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, vx: 0, vy: 0,
      jx: 0, jy: 0, jt: Math.random() * 120, h: Math.random() * Math.PI * 2, walking: true,
    };
  }

  // ---------- merging, splitting, winning ----------
  function merge(a, b) {
    const [big, small] = a.sheep.length >= b.sheep.length ? [a, b] : [b, a];
    const n1 = big.sheep.length, n2 = small.sheep.length;
    const mx = (big.x * n1 + small.x * n2) / (n1 + n2), my = (big.y * n1 + small.y * n2) / (n1 + n2);
    for (let i = 0; i < 14; i++) puff((a.x + b.x) / 2, (a.y + b.y) / 2);
    Sound.puff(panAt((a.x + b.x) / 2));
    big.x = mx; big.y = my;
    big.units = [...big.units, ...small.units];
    big.sheep = [...big.sheep, ...small.sheep];
    big.alarm = 1;
    flocks = flocks.filter((f) => f !== small);
    checkWin(big);
  }

  function split(f) {
    const R = radius(f);
    const parts = f.units.map((u, i) => {
      const a = (i / f.units.length) * Math.PI * 2 + Math.random();
      return {
        units: [u], sheep: f.sheep.filter((s) => s.unit === u), alarm: 1, cooldown: 120,
        x: f.x + Math.cos(a) * R * 0.5, y: f.y + Math.sin(a) * R * 0.5,
        vx: Math.cos(a) * 3, vy: Math.sin(a) * 3,
      };
    });
    flocks = flocks.filter((x) => x !== f).concat(parts);
  }

  function checkWin(f) {
    if (mode !== "play" || f.units.length < 2) return;
    const pop = flockPop(f);
    if (Math.abs(pop / target.pop - 1) > TOL) return;
    mode = "won";
    setTimeout(() => Sound.chime(), 250);
    dog.happy = 1;
    f.win = true;
    for (let i = 0; i < 40; i++) heart(f.x + rand(-radius(f), radius(f)), f.y + rand(-radius(f), radius(f)));
    $("eq").innerHTML =
      f.units.map((u) => `${u.flag} ${u.name}`).join(" + ") +
      `<br>= <b>${fmtPop(pop)}</b><br>≈ ${describe(target)} · ${fmtPop(target.pop)}`;
    setTimeout(() => { $("win").hidden = false; }, 1100);
  }

  // ---------- particles ----------
  const puff = (x, y) => particles.push({ kind: "puff", x, y, vx: rand(-2, 2), vy: rand(-2, 1), life: 1, r: rand(3, 7) });
  const heart = (x, y) => particles.push({ kind: "heart", x, y, vx: rand(-0.6, 0.6), vy: rand(-2.2, -0.8), life: 1, r: rand(12, 20) });
  const say = (x, y, text, big) => particles.push({ kind: "text", x, y, vx: 0, vy: -0.5, life: 1, text, big });

  // ---------- simulation ----------
  function step(k) {
    // dog runs toward the pointer
    const dspeedBefore = Math.hypot(dog.vx, dog.vy);
    if (pointer && mode !== "intro") {
      dog.vx += (pointer.x - dog.x) * 0.02 * k;
      dog.vy += (pointer.y - dog.y) * 0.02 * k;
    }
    const damp = Math.pow(0.8, k);
    dog.vx *= damp; dog.vy *= damp;
    const ds = Math.hypot(dog.vx, dog.vy);
    if (ds > 9) { dog.vx *= 9 / ds; dog.vy *= 9 / ds; }
    dog.x = clamp(dog.x + dog.vx * k, 16, W - 16);
    dog.y = clamp(dog.y + dog.vy * k, TOP, H - 16);
    if (Math.abs(dog.vx) > 0.4) dog.face = Math.sign(dog.vx);
    dog.legs += Math.min(1, dspeedBefore / 2) * 0.45 * k;
    dog.wag += (0.25 + dog.happy * 0.35 + Math.min(dspeedBefore, 6) * 0.03) * k;
    dog.bark = Math.max(0, dog.bark - k);
    dog.happy = Math.max(0, dog.happy - 0.002 * k);
    const dogActive = mode !== "intro";

    const vRun = 1.8 + spacing * 0.15, vWalk = 0.25 + spacing * 0.03;

    // flocks
    for (const f of flocks) {
      f.alarm = Math.max(0, f.alarm - 0.008 * k);
      f.cooldown = Math.max(0, (f.cooldown || 0) - k);
      if (dogActive) {
        const dx = f.x - dog.x, dy = f.y - dog.y, d = Math.hypot(dx, dy) || 0.01;
        const reach = radius(f) + DOG_R;
        if (d < reach) {
          const t = 1 - d / reach;
          const push = t * (0.1 + Math.min(ds, 8) * 0.025) * k;
          f.vx += (dx / d) * push; f.vy += (dy / d) * push;
          f.alarm = Math.min(1, f.alarm + t * 0.1 * k);
        }
      }
      f.vx += (Math.random() - 0.5) * 0.012 * k;
      f.vy += (Math.random() - 0.5) * 0.012 * k;
      const fd = Math.pow(f.alarm > 0.05 ? 0.95 : 0.985, k);
      f.vx *= fd; f.vy *= fd;
      const sp = Math.hypot(f.vx, f.vy), cap = vRun * 0.7;
      if (sp > cap) { f.vx *= cap / sp; f.vy *= cap / sp; }
      f.x += f.vx * k; f.y += f.vy * k;
    }

    // bump to merge (only when pushed), otherwise keep a polite distance
    let merged = true;
    while (merged) {
      merged = false;
      outer: for (let i = 0; i < flocks.length; i++) for (let j = i + 1; j < flocks.length; j++) {
        const a = flocks[i], b = flocks[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        const touch = radius(a) + radius(b);
        const pushed = Math.max(a.alarm, b.alarm) > 0.25;
        const ready = !a.cooldown && !b.cooldown;
        if (pushed && ready && d < touch * 0.8 && mode !== "won") { merge(a, b); merged = true; break outer; }
        const min = pushed && ready ? 0 : touch + 24;
        if (d < min) {
          const p = ((min - d) / d) * 0.03 * k;
          a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p;
        }
      }
    }
    for (const f of flocks) {
      const R = radius(f);
      const nx = W > 2 * R + 24 ? clamp(f.x, R + 12, W - R - 12) : W / 2;
      const ny = H - TOP - BOTTOM > 2 * R + 30 ? clamp(f.y, TOP + R + 44, H - BOTTOM - R) : (TOP + H - BOTTOM) / 2;
      if (nx !== f.x) f.vx *= -0.3;
      if (ny !== f.y) f.vy *= -0.3;
      f.x = nx; f.y = ny;
    }

    // sheep
    const minD = spacing * 1.25;
    const grid = new Map();
    for (const f of flocks) for (const s of f.sheep) {
      const key = Math.floor(s.x / minD + 500) * 4096 + Math.floor(s.y / minD + 500);
      const cell = grid.get(key);
      if (cell) cell.push(s); else grid.set(key, [s]);
    }
    for (const f of flocks) {
      for (let i = 0; i < f.sheep.length; i++) {
        const s = f.sheep[i];
        if ((s.jt -= k) <= 0) {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random());
          s.jx = Math.cos(a) * d; s.jy = Math.sin(a) * d;
          s.jt = 180 * (0.4 + Math.random() * 1.2);
        }
        const rr = spacing * Math.sqrt(i + 0.5) * LOOSE, ang = i * GOLDEN;
        const jitter = spacing * 1.6 * (1 - f.alarm * 0.7);
        const tx = f.x + Math.cos(ang) * rr + s.jx * jitter;
        const ty = f.y + Math.sin(ang) * rr + s.jy * jitter;
        const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
        if (!s.walking && (d > spacing * 0.9 || f.alarm > 0.15)) s.walking = true;
        if (s.walking && d < spacing * 0.25 && f.alarm < 0.15) s.walking = false;
        if (s.walking && d > 0.01) {
          const vmax = d > spacing * 4 ? vRun : vWalk + (vRun - vWalk) * f.alarm;
          const v = Math.min(vmax, d * 0.08 + 0.05);
          s.vx += ((dx / d) * v - s.vx) * 0.12 * k;
          s.vy += ((dy / d) * v - s.vy) * 0.12 * k;
        } else {
          const fr = Math.pow(0.8, k);
          s.vx *= fr; s.vy *= fr;
        }
        if (dogActive) {
          const ex = s.x - dog.x, ey = s.y - dog.y, e = Math.hypot(ex, ey);
          if (e < 40 && e > 0.01) {
            const push = (1 - e / 40) * 0.6 * k;
            s.vx += (ex / e) * push; s.vy += (ey / e) * push; s.walking = true;
          }
        }
        const cx = Math.floor(s.x / minD + 500), cy = Math.floor(s.y / minD + 500);
        for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const cell = grid.get(gx * 4096 + gy);
          if (!cell) continue;
          for (const o of cell) {
            if (o === s) continue;
            const ox = s.x - o.x, oy = s.y - o.y, od = ox * ox + oy * oy;
            if (od < minD * minD && od > 0.0001) {
              const dd = Math.sqrt(od), p = ((minD - dd) / dd) * 0.15;
              s.x += ox * p; s.y += oy * p;
            }
          }
        }
        s.x += s.vx * k; s.y += s.vy * k;
        const sp = Math.hypot(s.vx, s.vy);
        if (sp > 0.12) s.h = lerpAngle(s.h, Math.atan2(s.vy, s.vx), Math.min(1, 0.12 * k * (sp > 1 ? 2 : 1)));
        else if (Math.random() < 0.002 * k) s.h += (Math.random() - 0.5) * 1.2;
      }
    }

    // the occasional baa
    if ((nextBaa -= k) <= 0 && flocks.length) {
      const f = pick(flocks), s = pick(f.sheep);
      say(s.x, s.y - spacing, pick(["baa", "baa", "baaa", "meh", "baa?"]), false);
      if (Math.random() < 0.6) Sound.baa(panAt(s.x), 0.55);
      nextBaa = rand(90, 260);
    }

    for (const p of particles) {
      p.x += p.vx * k; p.y += p.vy * k;
      p.life -= (p.kind === "heart" ? 0.012 : p.kind === "text" ? 0.015 : 0.03) * k;
      if (p.kind === "puff") { p.vx *= 0.95; p.vy *= 0.95; }
    }
    particles = particles.filter((p) => p.life > 0);
  }

  // ---------- drawing ----------
  const FONT = 'Jost, "Futura", "Avenir Next", system-ui, sans-serif';
  const field = document.createElement("canvas");
  const fctx = field.getContext("2d");
  let clouds = [];

  // paint the meadow once per resize: washes, dabs, strokes, light
  function paintField() {
    field.width = Math.round(W * dpr); field.height = Math.round(H * dpr);
    const g = fctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let grad = g.createLinearGradient(0, 0, W * 0.4, H);
    grad.addColorStop(0, "#a7c06a");
    grad.addColorStop(0.55, "#7ea35a");
    grad.addColorStop(1, "#557f4d");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    const washes = ["#b9c977", "#93b560", "#6b9550", "#5c8a55", "#c6c98a", "#7aa06a"];
    for (let i = 0; i < Math.round((W * H) / 9000); i++) {
      const x = Math.random() * W, y = Math.random() * H, r = rand(60, 240);
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      const c = pick(washes);
      rg.addColorStop(0, c + "55");
      rg.addColorStop(1, c + "00");
      g.fillStyle = rg;
      g.beginPath(); g.ellipse(x, y, r, r * rand(0.5, 0.9), rand(-0.4, 0.4), 0, Math.PI * 2); g.fill();
    }

    const strokes = ["#4f7a44", "#6f9a52", "#9bbb64", "#b7c978", "#5d8a4c", "#86ad5c"];
    g.lineCap = "round";
    for (let i = 0; i < Math.round((W * H) / 170); i++) {
      const x = Math.random() * W, y = Math.random() * H;
      const len = rand(5, 13), a = -Math.PI / 2 + rand(-0.5, 0.5);
      g.strokeStyle = pick(strokes);
      g.globalAlpha = rand(0.18, 0.45);
      g.lineWidth = rand(1.2, 2.6);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + rand(-2, 2), y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    g.globalAlpha = 1;

    const blooms = ["#fff6e0", "#f6e3a1", "#e9d6ef", "#fbe2d0"];
    for (let i = 0; i < Math.round((W * H) / 26000); i++) {
      const cx = Math.random() * W, cy = Math.random() * H, c = pick(blooms);
      for (let j = 0; j < 6; j++) {
        g.fillStyle = c;
        g.globalAlpha = rand(0.55, 0.9);
        g.beginPath(); g.arc(cx + rand(-14, 14), cy + rand(-8, 8), rand(1.2, 2.3), 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = 1;

    // warm key light from the upper left, cool falloff into the corners
    grad = g.createRadialGradient(W * 0.2, H * 0.05, 0, W * 0.2, H * 0.05, Math.max(W, H) * 0.9);
    grad.addColorStop(0, "rgba(255, 238, 190, 0.32)");
    grad.addColorStop(1, "rgba(255, 238, 190, 0)");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    grad = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    grad.addColorStop(0, "rgba(22, 44, 40, 0)");
    grad.addColorStop(1, "rgba(22, 44, 40, 0.38)");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);

    clouds = Array.from({ length: 4 }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: rand(180, 340), v: rand(0.08, 0.18),
    }));
  }

  function drawClouds(k) {
    for (const c of clouds) {
      c.x += c.v * k;
      c.y += c.v * 0.35 * k;
      if (c.x - c.r * 1.6 > W) { c.x = -c.r * 1.6; c.y = Math.random() * H; }
      if (c.y - c.r > H) c.y = -c.r;
      const rg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      rg.addColorStop(0, "rgba(28, 46, 58, 0.16)");
      rg.addColorStop(1, "rgba(28, 46, 58, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * 1.6, c.r, 0.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawSheep() {
    const bl = spacing * 0.42, bw = spacing * 0.52;
    const puffs = (dx, dy, scale, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const f of flocks) for (const s of f.sheep) {
        const c = Math.cos(s.h), n = Math.sin(s.h);
        for (const o of [-bl, 0, bl * 0.8]) {
          const x = s.x + c * o + dx, y = s.y + n * o + dy, r = (o === 0 ? bw : bw * 0.85) * scale;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };
    // soft cast shadow toward the lower right
    ctx.fillStyle = "rgba(34, 56, 30, 0.22)";
    ctx.beginPath();
    for (const f of flocks) for (const s of f.sheep) {
      const x = s.x + bw * 0.5, y = s.y + bw * 0.7;
      ctx.moveTo(x + bw * 1.4, y);
      ctx.ellipse(x, y, bw * 1.4, bw * 0.8, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    puffs(0, 0, 1, "#d8cdb8");                       // shade side
    puffs(-bw * 0.16, -bw * 0.2, 0.9, "#f7f1e3");     // lit wool
    puffs(-bw * 0.32, -bw * 0.38, 0.42, "#fffdf6");   // highlight
    // faces
    ctx.fillStyle = "#4b403a";
    ctx.beginPath();
    const fr = bw * 0.55;
    for (const f of flocks) for (const s of f.sheep) {
      const x = s.x + Math.cos(s.h) * (bl + bw * 0.75), y = s.y + Math.sin(s.h) * (bl + bw * 0.75);
      ctx.moveTo(x + fr, y);
      ctx.ellipse(x, y, fr, fr * 0.8, s.h, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // dog parts are built from two soft shapes (a lobed "heart" and its swept variant),
  // merged into one silhouette so same-coloured parts blend without seams
  const P_HEART = new Path2D("M656 80.5107C656 261.66 509.149 736.511 328 736.511C146.85 736.511 0 261.66 0 80.5108C0 -100.639 146.85 80.5109 328 80.5109C509.149 80.5109 656 -100.639 656 80.5107Z");
  const P_SWEEP = new Path2D("M656 80.5108C656 261.66 837.149 736.511 656 736.511C474.85 736.511 0 261.66 0 80.5109C0 -100.639 146.85 80.5109 328 80.5109C509.149 80.5109 656 -100.639 656 80.5108Z");
  const shapeAt = (x, y, w, h, deg) =>
    new DOMMatrix().translate(x, y).rotate(deg).scale(w / 656, h / 737).translate(-328, -368);

  function drawDog() {
    const S = window.__dogScale || 1.25;
    const { x, y } = dog;
    const running = Math.min(1, Math.hypot(dog.vx, dog.vy) / 2);
    const bounce = -Math.abs(Math.sin(dog.legs)) * 2 * running;
    const fur = "#d98f4e", shade = "#b06a35", cream = "#f7ead6", ink = "#2c2321", pink = "#e7a49a";
    const t = dog.wag;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(34, 56, 30, 0.25)";
    ctx.beginPath(); ctx.ellipse(1.5 * S, 7.6 * S, 14 * S, 3.2 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, bounce);
    ctx.scale(dog.face * S, S);
    // a little forward lean when running
    ctx.rotate(running * 0.05);

    const leg = (lx, phase) => {
      const sw = Math.sin(dog.legs + phase) * 2.2 * running;
      const p = new Path2D();
      p.roundRect(lx + sw - 2.1, 1, 4.2, 6.2, 2.1);
      return p;
    };
    const head = { x: 12, y: -7.5 };
    const tilt = Math.sin(t * 0.5) * 2 + (dog.bark > 0 ? -6 : 0);   // degrees

    // far ear and far legs sit behind, a shade darker
    ctx.fillStyle = shade;
    const farEar = new Path2D();
    farEar.addPath(P_HEART, shapeAt(head.x - 3.2, head.y - 9.2, 6.4, 9.5, 168 + tilt));
    ctx.fill(farEar);
    ctx.fill(leg(-8.5, Math.PI));
    ctx.fill(leg(6, 0));

    // one silhouette: long low body, near legs, head, near ear, tail
    const sil = new Path2D();
    sil.moveTo(-13, 0);
    sil.bezierCurveTo(-13.5, -6, -6, -6.5, 2, -6);
    sil.bezierCurveTo(9, -5.6, 12, -3, 11.5, 1);
    sil.bezierCurveTo(11, 4.5, 5, 5, -2, 5);
    sil.bezierCurveTo(-9, 5, -13, 4, -13, 0);
    sil.closePath();
    sil.addPath(leg(-5, 0));
    sil.addPath(leg(9, Math.PI));
    const hm = new DOMMatrix().translate(head.x, head.y).rotate(tilt);
    const headPath = new Path2D();
    headPath.addPath(P_HEART, new DOMMatrix().translate(1, 0).rotate(-90).scale(14 / 656, 14.5 / 737).translate(-328, -368));
    headPath.ellipse(1, 1.5, 6.5, 6, 0, 0, Math.PI * 2);           // round cheek fills the jaw
    headPath.moveTo(5.5, -1);
    headPath.ellipse(-0.5, -1, 6, 6.6, 0, 0, Math.PI * 2);         // rounds off the back of the skull
    headPath.moveTo(12.6, 2.2);
    headPath.ellipse(7.6, 2.2, 5, 3.5, -0.1, 0, Math.PI * 2);      // snout
    headPath.moveTo(9.5, 0);
    headPath.ellipse(5.5, 0.2, 4, 2.8, -0.2, 0, Math.PI * 2);      // bridge of the nose
    sil.addPath(headPath, hm);
    sil.moveTo(13, -4);
    sil.ellipse(8.5, -4, 4.5, 5.2, -0.3, 0, Math.PI * 2);           // neck
    const nearEar = new Path2D();
    nearEar.addPath(P_HEART, shapeAt(head.x + 0.5, head.y - 9.8, 6.6, 10, 192 + tilt));
    sil.addPath(nearEar);
    const tail = new Path2D();                                    // fluffy stub that wags
    tail.ellipse(0, -3, 2.6, 4, 0, 0, Math.PI * 2);
    sil.addPath(tail, new DOMMatrix().translate(-12.2, -3.2).rotate(-35 + Math.sin(t) * 30));

    ctx.fillStyle = fur;
    ctx.fill(sil);

    // markings and light, clipped to the silhouette
    ctx.save();
    ctx.clip(sil);
    ctx.fillStyle = cream;
    ctx.beginPath(); ctx.ellipse(1, 6.2, 12.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();      // belly + socks
    ctx.beginPath(); ctx.ellipse(10.5, 0.5, 4.2, 6, -0.3, 0, Math.PI * 2); ctx.fill();   // chest bib
    ctx.save();
    ctx.translate(head.x, head.y); ctx.rotate((tilt * Math.PI) / 180);
    ctx.beginPath(); ctx.ellipse(7.4, 3.1, 5.8, 3.6, -0.1, 0, Math.PI * 2); ctx.fill();   // muzzle
    ctx.beginPath(); ctx.ellipse(2.4, -3, 1.25, 3.6, -0.4, 0, Math.PI * 2); ctx.fill();   // blaze
    ctx.restore();
    const lg = ctx.createLinearGradient(0, -20, 0, 8);
    lg.addColorStop(0, "rgba(255, 226, 178, 0.38)");
    lg.addColorStop(0.5, "rgba(255, 226, 178, 0)");
    lg.addColorStop(1, "rgba(96, 48, 18, 0.25)");
    ctx.fillStyle = lg;
    ctx.fillRect(-20, -24, 50, 34);
    ctx.restore();

    // inner ear
    ctx.fillStyle = pink;
    const inner = new Path2D();
    inner.addPath(P_HEART, shapeAt(head.x + 0.9, head.y - 9.6, 3.3, 6, 192 + tilt));
    ctx.fill(inner);

    // collar follows the neck
    ctx.save();
    ctx.clip(sil);
    ctx.strokeStyle = "#3f6f86"; ctx.lineWidth = 1.25; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(5, -7); ctx.quadraticCurveTo(7.6, -1.8, 12.6, -1.6); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#f1d9a6";
    ctx.beginPath(); ctx.arc(10.2, -0.4, 0.9, 0, Math.PI * 2); ctx.fill();

    // face
    ctx.save();
    ctx.translate(head.x, head.y); ctx.rotate((tilt * Math.PI) / 180);
    const nose = new Path2D(); nose.addPath(P_HEART, shapeAt(12, 0.8, 3.2, 2.7, 0));
    ctx.fillStyle = ink; ctx.fill(nose);
    if (dog.happy > 0.2) {
      ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(3.6, -1.6, 1.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    } else {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(3.6, -1.9, 1.45, 1.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(4.1, -2.5, 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(232, 118, 110, 0.35)";
    ctx.beginPath(); ctx.ellipse(2.4, 1.8, 1.7, 1.1, 0, 0, Math.PI * 2); ctx.fill();
    if (dog.bark > 0 || dog.happy > 0.2) {
      ctx.fillStyle = "#6e2f2c";
      ctx.beginPath(); ctx.moveTo(7.6, 4.1); ctx.quadraticCurveTo(9.8, 7.4, 11.8, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e88d93";
      ctx.beginPath(); ctx.ellipse(9.8, 5.6, 1.15, 0.85, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = "rgba(44, 35, 33, 0.55)"; ctx.lineWidth = 0.55; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(11.8, 2.3); ctx.lineTo(11.8, 3.2);
      ctx.quadraticCurveTo(11, 4.3, 9.6, 3.8); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  function textSpaced(text, x, y, spacingPx) {
    if ("letterSpacing" in ctx) { ctx.letterSpacing = `${spacingPx}px`; ctx.fillText(text, x, y); ctx.letterSpacing = "0px"; }
    else ctx.fillText(text, x, y);
  }
  function measureSpaced(text, spacingPx) {
    if ("letterSpacing" in ctx) { ctx.letterSpacing = `${spacingPx}px`; const w = ctx.measureText(text).width; ctx.letterSpacing = "0px"; return w; }
    return ctx.measureText(text).width;
  }

  function drawLabels() {
    ctx.save();
    ctx.shadowColor = "rgba(10, 20, 14, 0.55)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 1;
    for (const f of flocks) {
      const y = f.y - radius(f) - spacing - 12;
      const pop = flockPop(f);
      let title, parts;
      const tooBig = f.units.length > 1 && target && pop > target.pop * (1 + TOL);
      if (f.units.length === 1) {
        const u = f.units[0];
        title = `${u.flag}  ${u.name}`;
        parts = u.isSub
          ? [[u.type, "#f1d9a6"], [`  ·  ${shortCountry[u.country] || u.country}  ·  ${fmtPop(pop)}`, "rgba(255,253,247,0.8)"]]
          : [[fmtPop(pop), "rgba(255,253,247,0.8)"]];
      } else {
        title = f.units.length <= 3
          ? f.units.map((u) => `${u.flag} ${u.name}`).join("  +  ")
          : `${f.units.map((u) => u.flag).join(" ")}   ${f.units.length} places`;
        parts = [[fmtPop(pop), f.win ? "#f1d9a6" : "rgba(255,253,247,0.85)"]];
        if (tooBig) parts.push([`  ·  too large, bark to split`, "#ffc3ad"]);
      }
      ctx.font = `500 10px ${FONT}`;
      const up = parts.map(([t, c]) => [t.toUpperCase(), c]);
      const total = up.reduce((w, [t]) => w + measureSpaced(t, 1.8), 0);
      ctx.font = `500 15px ${FONT}`;
      const half = Math.max(total, ctx.measureText(title).width) / 2;
      const cx = clamp(f.x, half + 10, W - half - 10);   // keep labels on screen

      ctx.textAlign = "center";
      ctx.fillStyle = "#fffdf7";
      ctx.fillText(title, cx, y - 15);

      ctx.font = `500 10px ${FONT}`;
      ctx.textAlign = "left";
      let x = cx - total / 2;
      for (const [t, c] of up) {
        ctx.fillStyle = c;
        textSpaced(t, x, y, 1.8);
        x += measureSpaced(t, 1.8);
      }
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5));
      if (p.kind === "puff") {
        ctx.fillStyle = "#fffaf0";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.5 - p.life * 0.5), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === "heart") {
        // drifting motes of light
        const r = p.r * 0.8;
        const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        rg.addColorStop(0, "rgba(255, 244, 210, 0.95)");
        rg.addColorStop(0.4, "rgba(241, 217, 166, 0.55)");
        rg.addColorStop(1, "rgba(241, 217, 166, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save();
        ctx.shadowColor = "rgba(10, 20, 14, 0.5)"; ctx.shadowBlur = 6;
        ctx.font = p.big ? `italic 500 20px ${FONT}` : `400 12px ${FONT}`;
        ctx.textAlign = "center";
        ctx.fillStyle = p.big ? "#fffdf7" : "rgba(255,253,247,0.85)";
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  let lastK = 1;
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(field, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSheep();
    drawDog();
    drawClouds(lastK);
    drawLabels();
    drawParticles();
  }

  let last = performance.now();
  function frame(t) {
    const k = Math.min(3, (t - last) / 16.67);
    last = t;
    lastK = k;
    step(k);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- input ----------
  const pt = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener("pointermove", (e) => { pointer = pt(e); });
  canvas.addEventListener("pointerdown", (e) => { pointer = pt(e); downAt = pointer; });
  canvas.addEventListener("pointerup", (e) => {
    const p = pt(e);
    if (downAt && Math.hypot(p.x - downAt.x, p.y - downAt.y) < 10 && mode === "play") bark(p);
    downAt = null;
    if (e.pointerType !== "mouse") pointer = null;
  });
  canvas.addEventListener("pointerleave", () => { pointer = null; });

  function bark(p) {
    Sound.woof(panAt(dog.x));
    dog.bark = 18;
    say(dog.x + dog.face * 18, dog.y - 34, "woof", true);
    const f = flocks.find((f) => Math.hypot(p.x - f.x, p.y - f.y) < radius(f) + spacing * 2);
    if (!f) return;
    if (f.units.length > 1) split(f);
    else { f.alarm = 1; const a = Math.atan2(f.y - dog.y, f.x - dog.x); f.vx += Math.cos(a) * 2; f.vy += Math.sin(a) * 2; }
  }

  const panAt = (x) => (x / W) * 2 - 1;
  const soundBtn = $("sound");
  const renderSound = () => { soundBtn.textContent = Sound.muted ? "Sound off" : "Sound on"; };
  soundBtn.addEventListener("click", () => { Sound.init(); Sound.setMuted(!Sound.muted); renderSound(); });
  renderSound();
  canvas.addEventListener("pointerdown", () => Sound.init());
  $("start").addEventListener("click", () => {
    Sound.init(); $("intro").hidden = true; mode = "play"; });
  $("next").addEventListener("click", () => { $("win").hidden = true; mode = "play"; newRound(); });
  $("reroll").addEventListener("click", () => { $("win").hidden = true; roundNo -= 1; mode = "play"; newRound(); });

  // ---------- sizing ----------
  function resize() {
    const oldW = W, oldH = H;
    W = stage.clientWidth; H = stage.clientHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    paintField();
    measureHud();
    if (oldW) {
      const sx = W / oldW, sy = H / oldH;
      for (const f of flocks) { f.x *= sx; f.y *= sy; for (const s of f.sheep) { s.x *= sx; s.y *= sy; } }
      dog.x *= sx; dog.y *= sy;
    }
  }
  let rt;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(resize, 100); }).observe(stage);

  // debug hook for headless testing: __game.ff(frames), __game.state
  window.__game = {
    ff(n) { for (let i = 0; i < n; i++) step(1); },
    get state() { return { mode, target, flocks, dog }; },
    merge,
  };

  resize();
  dog.x = W / 2; dog.y = H / 2 + 40;
  newRound();
  requestAnimationFrame(frame);
})();
