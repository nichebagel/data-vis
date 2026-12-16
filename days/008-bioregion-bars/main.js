// Day 008 — Eight Realms: day 007's bioregions as pixel bar charts, one chart per realm.
// Two measures share the same bars: how many bioregions have each habitat as their main habitat
// (one pixel = one bioregion), and how much land each habitat covers (one pixel = 500,000 km²).
(() => {
  const D = window.BARS, $ = (id) => document.getElementById(id);
  // Same 9 habitats and colours as day 007
  const HAB = [
    ["Tropical forest", "#2f8a55"], ["Savanna", "#d8a336"], ["Desert & dry scrub", "#efd7a6"],
    ["Mediterranean scrub", "#c8684a"], ["Temperate grassland", "#b7c45f"], ["Temperate forest", "#6fb7a0"],
    ["Boreal forest", "#3f6f8f"], ["Mountain grassland", "#a88bc9"], ["Tundra & ice", "#d7e3ea"],
  ];
  const NAME = {
    PA: ["Europe & northern Asia", "Palearctic, with North Africa and Arabia"],
    AT: ["Africa south of the Sahara", "Afrotropics, with Madagascar"],
    NA: ["North America", "Nearctic: Canada, the US, northern Mexico, Greenland"],
    NT: ["Latin America", "Neotropics: Central and South America, the Caribbean"],
    AU: ["Australia & New Guinea", "Australasia, with New Zealand and eastern Indonesia"],
    IM: ["South & Southeast Asia", "Indomalaya"],
    OC: ["Pacific islands", "Oceania"],
    AN: ["Antarctica", "The continent and its southern islands"],
  };
  const BLOCK = 500000, SQ = BLOCK / D.km2; // one area pixel = 500,000 km², about the size of Spain
  const km = (sq) => { const a = sq * D.km2; return a >= 1e6 ? `${(a / 1e6).toFixed(1)} million km²` : a >= 1e5 ? `${fmt(Math.round(a / 1e4) * 1e4)} km²` : `${fmt(Math.round(a / 1e3) * 1e3)} km²`; };
  const fmt = (n) => Math.round(n).toLocaleString("en-US"), pct = (a, b) => Math.round((a / b) * 100);

  const realms = D.realms.map((r) => {
    const land = r.mix.reduce((a, b) => a + b, 0);
    const per = HAB.map((_, h) => r.bio.filter((b) => b[3] === h));
    return { ...r, land, per, name: NAME[r.code][0], sub: NAME[r.code][1] };
  });
  const total = realms.reduce((a, r) => a + r.bio.length, 0);
  const slots = { count: Math.max(...realms.flatMap((r) => r.per.map((p) => p.length))), area: Math.ceil(Math.max(...realms.flatMap((r) => r.mix)) / SQ) };

  // The finding: realms where the habitat with the most bioregions is not the one with the most land
  {
    const top = (a) => a.indexOf(Math.max(...a));
    const split = realms.filter((r) => top(r.per.map((p) => p.length)) !== top(r.mix)).sort((a, b) => b.land - a.land);
    const r = split[0], c = top(r.per.map((p) => p.length)), a = top(r.mix);
    const rest = split.slice(1).map((s) => s.name);
    $("finding").textContent = `In ${r.name}, ${HAB[a][0].toLowerCase()} covers the most land, yet ${HAB[c][0].toLowerCase()} is the main habitat of ${r.per[c].length} of its ${r.bio.length} bioregions.` +
      (rest.length ? ` ${rest.join(" and ")} ${rest.length > 1 ? "show" : "shows"} the same split. Switch to land area to see it.` : "");
  }

  // ---------- build ----------
  let mode = "count", lit = null, pinned = null;
  const box = $("realms");
  function build() {
    box.classList.toggle("count", mode === "count");
    $("unit").innerHTML = mode === "count"
      ? `<i></i>One pixel is one bioregion, filed under the habitat that covers most of it. ${total} bioregions in all.`
      : `<i></i>One pixel is 500,000 km², about the size of Spain. The last pixel in a bar is cut to fit.`;
    box.innerHTML = realms.map((r, ri) => {
      const head = `<h2>${r.name}</h2><p class="sub">${r.sub} · ${r.bio.length} bioregion${r.bio.length > 1 ? "s" : ""} · ${km(r.land)}</p>`;
      const rows = HAB.map(([hn, c], h) => {
        let k = 0, blocks = "";
        if (mode === "count") blocks = r.per[h].map((b) => `<b style="--k:${k++}" data-r="${ri}" data-b="${r.bio.indexOf(b)}"></b>`).join("");
        else {
          const v = r.mix[h] / SQ, full = Math.floor(v), f = v - full;
          for (let i = 0; i < full; i++) blocks += `<b style="--k:${k++}"></b>`;
          if (f > 0.005) blocks += `<b class="part" style="--k:${k++};--f:${f.toFixed(3)};min-width:1px"></b>`;
        }
        const zero = mode === "count" ? !r.per[h].length : !r.mix[h];
        return `<div class="row${zero ? " zero" : ""}" data-r="${ri}" data-h="${h}" style="--c:${c}"><span class="name"><i style="background:${c}"></i>${hn}</span><span class="track">${blocks}</span></div>`;
      }).join("");
      return `<section class="realm" aria-label="${r.name}">${head}${rows}</section>`;
    }).join("");
    fit(); light();
  }
  // Block size: the longest bar anywhere must fit the narrowest panel, so every chart shares one scale.
  function fit() {
    const narrow = innerWidth <= 700, label = narrow ? 0 : 150; // phones stack the label above the bar
    const row = box.querySelector(".row"); if (!row) return;
    const avail = row.clientWidth - (label ? label + 10 : 0), n = slots[mode];
    const g = 2, b = Math.max(3, Math.min(narrow ? 12 : 14, Math.floor(avail / n) - g));
    box.style.setProperty("--b", b + "px"); box.style.setProperty("--g", g + "px");
    box.style.setProperty("--label", (label || 150) + "px"); box.style.setProperty("--slots", n);
  }
  function setMode(m) {
    if (m === mode) return; mode = m;
    document.querySelectorAll(".switch button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === m));
    tip.hidden = true; build();
  }
  document.querySelector(".switch").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setMode(b.dataset.mode); });

  // ---------- highlight one habitat across every realm ----------
  function light() {
    const h = lit ?? pinned;
    box.classList.toggle("lit", h !== null);
    box.querySelectorAll(".row").forEach((r) => r.classList.toggle("hl", +r.dataset.h === h));
  }

  // ---------- tooltip ----------
  const tip = $("tip");
  function show(e, html) {
    tip.innerHTML = html; tip.hidden = false;
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 16)) + "px";
    tip.style.top = (e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 18) + "px";
  }
  function hint(e) {
    const blk = mode === "count" ? e.target.closest(".track b") : null, row = e.target.closest(".row");
    box.querySelectorAll("b.on").forEach((b) => b.classList.remove("on"));
    if (!row) { tip.hidden = true; if (lit !== null) { lit = null; light(); } return; }
    const r = realms[+row.dataset.r], h = +row.dataset.h;
    if (lit !== h) { lit = h; light(); }
    if (blk) {
      blk.classList.add("on");
      const [code, name, n, main, share] = r.bio[+blk.dataset.b];
      return show(e, `<b>${name}</b><span class="sub">${code} · ${km(n)}</span><span class="sub">${HAB[main][0]} covers ${share}% of it</span>`);
    }
    const nb = r.per[h].length, a = r.mix[h];
    show(e, `<b>${HAB[h][0]}</b><span class="sub">${r.name}</span><span class="pair">
      <span>Main habitat of</span><span class="${mode === "count" ? "now" : ""}">${nb} of ${r.bio.length} bioregions</span>
      <span>Land</span><span class="${mode === "area" ? "now" : ""}">${a ? `${km(a)}, ${pct(a, r.land) || "under 1"}% of the realm` : "none"}</span></span>`);
  }
  box.addEventListener("pointermove", hint);
  box.addEventListener("pointerleave", () => { tip.hidden = true; lit = null; light(); box.querySelectorAll("b.on").forEach((b) => b.classList.remove("on")); });
  box.addEventListener("click", (e) => {
    const row = e.target.closest(".row");
    if (e.pointerType !== "mouse") { hint(e); return; } // touch: a tap shows the tooltip
    pinned = row && +row.dataset.h !== pinned ? +row.dataset.h : null; light();
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = null; lit = null; light(); } });

  new ResizeObserver(() => fit()).observe(box);
  build();
  window.__bars = { realms, slots, setMode, pin: (h) => { pinned = h; light(); } };
})();
