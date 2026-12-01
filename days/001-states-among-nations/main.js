(() => {
  const { Engine, Runner, Bodies, Body, Composite, Mouse, MouseConstraint, Query, Events } = Matter;

  const css = getComputedStyle(document.documentElement);
  const C = {
    state: css.getPropertyValue("--state").trim(),
    country: css.getPropertyValue("--country").trim(),
    onFill: css.getPropertyValue("--on-fill").trim(),
    bg: css.getPropertyValue("--bg").trim(),
    accent: css.getPropertyValue("--accent").trim(),
  };

  const FILL = 0.58;       // fraction of the container area the circles occupy
  const DROP_EVERY = 22;   // ms between spawns
  const SIMILAR_N = 3;

  // ---------- data ----------
  const items = [
    ...STATES.map(([name, code, pop]) => ({ name, code, pop, type: "state" })),
    ...COUNTRIES.map(([name, code, pop]) => ({ name, code, pop, type: "country" })),
  ].sort((a, b) => a.pop - b.pop);

  for (const it of items) {
    it.similar = items
      .filter((o) => o.type !== it.type)
      .map((o) => ({ o, d: Math.abs(Math.log(o.pop / it.pop)) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, SIMILAR_N)
      .map((x) => x.o);
  }

  const fmt = (m) =>
    m >= 10 ? `${m.toFixed(1)}M` : m >= 1 ? `${m.toFixed(2)}M` : `${Math.round(m * 1000)}K`;

  // table view
  const tbody = document.querySelector("#table tbody");
  [...items].reverse().forEach((it) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${it.name}</td><td>${it.type === "state" ? "US state" : "Country"}</td><td class="n">${fmt(it.pop)}</td>`;
    tbody.appendChild(tr);
  });

  // ---------- physics ----------
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d");
  const tip = document.getElementById("tip");

  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  const world = engine.world;
  const runner = Runner.create();
  Runner.run(runner, engine);

  let W = 0, H = 0, dpr = 1, k = 1;
  let bodies = [];
  let queue = [];
  let lastSpawn = 0;
  let hovered = null;

  const mouse = Mouse.create(canvas);
  // let the page scroll normally over the canvas
  mouse.element.removeEventListener("mousewheel", mouse.mousewheel);
  mouse.element.removeEventListener("DOMMouseScroll", mouse.mousewheel);
  mouse.element.removeEventListener("wheel", mouse.mousewheel);
  const mc = MouseConstraint.create(engine, {
    mouse,
    constraint: { stiffness: 0.2, damping: 0.1, render: { visible: false } },
  });
  Events.on(mc, "startdrag", () => canvas.classList.add("dragging"));
  Events.on(mc, "enddrag", () => canvas.classList.remove("dragging"));

  function setup() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    mouse.pixelRatio = dpr;

    Composite.clear(world, false);
    bodies = [];
    const t = 200;
    const wall = { isStatic: true, friction: 0.3 };
    Composite.add(world, [
      Bodies.rectangle(W / 2, H + t / 2, W + t * 2, t, wall),            // floor
      Bodies.rectangle(-t / 2, 0, t, H * 4, wall),                        // left
      Bodies.rectangle(W + t / 2, 0, t, H * 4, wall),                     // right
      Bodies.rectangle(W / 2, -H * 2, W + t * 2, t, wall),                // lid, far above
    ]);
    Composite.add(world, mc);

    const total = items.reduce((s, it) => s + it.pop, 0);
    k = Math.sqrt((FILL * W * H) / (Math.PI * total));
    queue = items.slice(); // ascending: smallest drop first
    lastSpawn = 0;
  }

  function spawn(it) {
    const r = Math.max(3, Math.sqrt(it.pop) * k);
    const x = r + 2 + Math.random() * Math.max(1, W - 2 * r - 4);
    const b = Bodies.circle(x, -r - 8, r, {
      restitution: 0.05,
      friction: 0.35,
      frictionStatic: 0.6,
      frictionAir: 0.015,
      density: 0.001,
    });
    b.item = it;
    Composite.add(world, b);
    bodies.push(b);
  }

  function shake() {
    let n = 0;
    const kick = Math.sqrt(H / 700);
    const id = setInterval(() => {
      for (const b of bodies) {
        Body.setVelocity(b, {
          x: b.velocity.x + (Math.random() - 0.5) * 2.5 * kick,
          y: -(3 + Math.random() * 3.5) * kick,
        });
      }
      if (++n >= 10) clearInterval(id);
    }, 280);
  }

  // ---------- hover ----------
  function pointer(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function showTip(b, p) {
    const it = b.item;
    const other = it.type === "state" ? "Similar countries" : "Similar states";
    tip.innerHTML = `
      <div class="kind"><i class="sw" style="background:${it.type === "state" ? C.state : C.country}"></i>${it.type === "state" ? "US state" : "Country"}</div>
      <div class="name">${it.name}</div>
      <div class="pop">${fmt(it.pop)} people</div>
      <div class="sim">${other}${it.similar
        .map((o) => `<div><b>${o.name}</b><span>${fmt(o.pop)}</span></div>`)
        .join("")}</div>`;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = p.x + 16, y = p.y + 16;
    if (x + tw > W - 8) x = p.x - tw - 16;
    if (y + th > H - 8) y = p.y - th - 16;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
    tip.classList.add("on");
  }

  canvas.addEventListener("pointermove", (e) => {
    const p = pointer(e);
    const hit = mc.body || Query.point(bodies, p)[0] || null;
    hovered = hit;
    if (hit) showTip(hit, p);
    else tip.classList.remove("on");
  });
  canvas.addEventListener("pointerleave", () => {
    hovered = null;
    tip.classList.remove("on");
  });

  // ---------- draw ----------
  const FONT = "Inter, system-ui, sans-serif";

  function label(b, alpha) {
    const it = b.item;
    const r = b.circleRadius;
    const { x, y } = b.position;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = C.onFill;
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // shrink the full name until it fits the circle; fall back to the code below 9px
    ctx.font = `600 10px ${FONT}`;
    const fitSize = (r * 1.7) / (ctx.measureText(it.name).width / 10);
    const nameSize = Math.min(15, r * 0.34, fitSize);
    ctx.font = `600 ${nameSize}px ${FONT}`;
    const fitsName = r >= 15 && nameSize >= 9;
    if (fitsName) {
      const showPop = r >= 26;
      ctx.fillText(it.name, 0, showPop ? -nameSize * 0.45 : 0);
      if (showPop) {
        ctx.font = `500 ${nameSize * 0.85}px ${FONT}`;
        ctx.globalAlpha = alpha * 0.7;
        ctx.fillText(fmt(it.pop), 0, nameSize * 0.75);
      }
    } else if (r >= 6.5) {
      const s = Math.min(13, r * (it.code.length > 2 ? 0.62 : 0.8));
      ctx.font = `700 ${s}px ${FONT}`;
      ctx.fillText(it.code, 0, 0.5);
    }
    ctx.restore();
  }

  function frame(t) {
    if (queue.length && t - lastSpawn > DROP_EVERY) {
      spawn(queue.shift());
      lastSpawn = t;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const focus = hovered ? new Set([hovered.item, ...hovered.item.similar]) : null;

    for (const b of bodies) {
      const it = b.item;
      const r = b.circleRadius;
      const lit = !focus || focus.has(it);
      const alpha = lit ? 1 : 0.22;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(b.position.x, b.position.y, r, 0, Math.PI * 2);
      ctx.fillStyle = it.type === "state" ? C.state : C.country;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = C.bg;
      ctx.stroke();
      if (focus && lit) {
        ctx.beginPath();
        ctx.arc(b.position.x, b.position.y, r + 2.5, 0, Math.PI * 2);
        ctx.lineWidth = it === hovered.item ? 2.5 : 1.5;
        ctx.strokeStyle = C.accent;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      label(b, alpha);
    }
    requestAnimationFrame(frame);
  }

  // ---------- wiring ----------
  document.getElementById("shake").addEventListener("click", shake);
  document.getElementById("reset").addEventListener("click", setup);

  let resizeTimer;
  let lastW = 0, lastH = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (Math.abs(stage.clientWidth - lastW) < 2 && Math.abs(stage.clientHeight - lastH) < 2) return;
      lastW = stage.clientWidth; lastH = stage.clientHeight;
      setup();
    }, 200);
  }).observe(stage);

  // debug hook: run the simulation synchronously (e.g. __viz.fastForward(600))
  window.__viz = {
    get bodies() { return bodies; },
    fastForward(steps) {
      for (let i = 0; i < steps; i++) {
        if (queue.length && i % 2 === 0) spawn(queue.shift());
        Engine.update(engine, 1000 / 60);
      }
    },
  };

  lastW = stage.clientWidth; lastH = stage.clientHeight;
  setup();
  requestAnimationFrame(frame);
})();
