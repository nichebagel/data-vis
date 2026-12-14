// Day 007 — Living Regions: the world's bioregions as a mosaic of equal-area squares.
// One canvas. Each square is one cell of an Equal Earth grid (see tools/build.mjs), coloured by the
// habitat of the ecoregion under it. Bioregion borders are drawn as wider seams between squares.
(() => {
  const B = window.BIO, W = B.w, H = B.h, $ = (id) => document.getElementById(id);
  // RESOLVE's 14 biomes, folded into 9 habitats so the colours stay tellable apart.
  // Ordered warm and wet to cold; mangroves join tropical forest, flooded grasslands join savanna.
  const HAB = [
    ["tf", "Tropical forest", [1, 2, 3, 14], "#2f8a55"],
    ["sv", "Savanna", [7, 9], "#d8a336"],
    ["de", "Desert & dry scrub", [13], "#efd7a6"],
    ["me", "Mediterranean scrub", [12], "#c8684a"],
    ["tg", "Temperate grassland", [8], "#b7c45f"],
    ["tm", "Temperate forest", [4, 5], "#6fb7a0"],
    ["bo", "Boreal forest", [6], "#3f6f8f"],
    ["mg", "Mountain grassland", [10], "#a88bc9"],
    ["tu", "Tundra & ice", [11, 98, 99], "#d7e3ea"],
  ];
  const BIOME = { 1: "Tropical moist broadleaf forest", 2: "Tropical dry broadleaf forest", 3: "Tropical conifer forest", 4: "Temperate broadleaf & mixed forest", 5: "Temperate conifer forest", 6: "Boreal forest & taiga", 7: "Tropical grassland & savanna", 8: "Temperate grassland & savanna", 9: "Flooded grassland", 10: "Montane grassland & shrubland", 11: "Tundra", 12: "Mediterranean forest & scrub", 13: "Desert & xeric shrubland", 14: "Mangroves" };
  const habOf = new Map(); HAB.forEach((h, i) => h[2].forEach((b) => habOf.set(b, i)));
  const area = (n) => (n * 7400 >= 1e6 ? `about ${(n * 7400 / 1e6).toFixed(1)} million km²` : `about ${fmt(Math.round(n * 74) * 100)} km²`); // one square is about 7,400 km²
  const fmt = (n) => Math.round(n).toLocaleString("en-US"), pct = (a, b) => Math.round((a / b) * 100);

  // ---------- unpack ----------
  const eco = new Int16Array(W * H).fill(-1), bio = new Int16Array(W * H).fill(-1);
  B.rows.forEach((r, y) => { for (let i = 0; i < r.length; i += 4) for (let x = r[i]; x < r[i] + r[i + 1]; x++) { eco[y * W + x] = r[i + 2]; bio[y * W + x] = r[i + 3]; } });
  const hab = new Int8Array(W * H).fill(-1);
  for (let i = 0; i < eco.length; i++) if (eco[i] >= 0) hab[i] = habOf.get(B.eco[eco[i]][2]) ?? HAB.length - 1;
  const regions = B.bio.map(([code, name, sub]) => ({ code, name, sub, n: 0, mix: new Array(HAB.length).fill(0) }));
  const habN = new Array(HAB.length).fill(0); let land = 0;
  for (let i = 0; i < hab.length; i++) if (hab[i] >= 0) { land++; habN[hab[i]]++; if (bio[i] >= 0) { regions[bio[i]].n++; regions[bio[i]].mix[hab[i]]++; } }
  for (const r of regions) r.main = r.mix.indexOf(Math.max(...r.mix));
  const shown = regions.filter((r) => r.n).length;

  // The finding: which habitat covers most land, and which is split into the most bioregions
  {
    const big = habN.indexOf(Math.max(...habN)), per = HAB.map((_, h) => regions.filter((r) => r.n && r.main === h).length), most = per.indexOf(Math.max(...per));
    // Bioregions are drawn where wildlife changes. Compare each habitat's share of bioregions with its share of land.
    const share = (h) => per[h] / shown / (habN[h] / land), tight = HAB.map((_, h) => h).filter((h) => per[h] >= 5).sort((a, b) => share(b) - share(a))[0];
    $("finding").textContent = `${HAB[tight][1]} is the main habitat in ${per[tight]} of the ${shown} bioregions mapped here, though it covers only ${pct(habN[tight], land)}% of the land. Some habitats are cut into many small bioregions, others into a few vast ones.`;
  }
  $("legend").innerHTML = HAB.map(([k, name, , c], i) => `<button data-h="${i}" aria-pressed="false"><i style="background:${c}"></i>${name}<small>${pct(habN[i], land)}%</small></button>`).join("");

  // ---------- drawing ----------
  const cv = $("map"), ctx = cv.getContext("2d"), stage = $("stage");
  let s = 1, only = null, pinned = null, over = null; // s: square size in CSS pixels
  function fit() {
    const r = stage.getBoundingClientRect();
    s = Math.max(innerWidth <= 700 ? 2 : 0.5, Math.min((r.width - 16) / W, (r.height - 12) / H));
    const dpr = devicePixelRatio || 1;
    cv.style.width = W * s + "px"; cv.style.height = H * s + "px";
    cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  const SEA = "#14202a";
  function draw() {
    ctx.fillStyle = SEA; ctx.fillRect(0, 0, W * s, H * s);
    const gap = s >= 3 ? s * 0.12 : 0, focus = over ?? pinned;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, h = hab[i];
      if (h < 0) continue;
      const dim = (only !== null && h !== only) || (focus !== null && bio[i] !== focus);
      ctx.globalAlpha = dim ? 0.22 : 1;
      ctx.fillStyle = HAB[h][3];
      ctx.fillRect(x * s + gap / 2, y * s + gap / 2, s - gap, s - gap);
    }
    ctx.globalAlpha = 1;
    // bioregion seams: wherever neighbouring land squares belong to different bioregions
    ctx.strokeStyle = SEA; ctx.lineWidth = Math.max(1, s * 0.42); ctx.lineCap = "square";
    ctx.beginPath();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (hab[i] < 0) continue;
      if (x + 1 < W && hab[i + 1] >= 0 && bio[i + 1] !== bio[i]) { ctx.moveTo((x + 1) * s, y * s); ctx.lineTo((x + 1) * s, (y + 1) * s); }
      if (y + 1 < H && hab[i + W] >= 0 && bio[i + W] !== bio[i]) { ctx.moveTo(x * s, (y + 1) * s); ctx.lineTo((x + 1) * s, (y + 1) * s); }
    }
    ctx.stroke();
    // outline the bioregion in focus
    if (focus !== null) {
      ctx.strokeStyle = "#f4f1e8"; ctx.lineWidth = Math.max(1.2, s * 0.3); ctx.beginPath();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (bio[i] !== focus || hab[i] < 0) continue;
        const out = (j, ok) => !ok || bio[j] !== focus || hab[j] < 0;
        if (out(i - 1, x > 0)) { ctx.moveTo(x * s, y * s); ctx.lineTo(x * s, (y + 1) * s); }
        if (out(i + 1, x + 1 < W)) { ctx.moveTo((x + 1) * s, y * s); ctx.lineTo((x + 1) * s, (y + 1) * s); }
        if (out(i - W, y > 0)) { ctx.moveTo(x * s, y * s); ctx.lineTo((x + 1) * s, y * s); }
        if (out(i + W, y + 1 < H)) { ctx.moveTo(x * s, (y + 1) * s); ctx.lineTo((x + 1) * s, (y + 1) * s); }
      }
      ctx.stroke();
    }
  }

  // ---------- legend ----------
  function setOnly(h) {
    only = h;
    document.querySelectorAll("#legend button").forEach((b) => { b.setAttribute("aria-pressed", +b.dataset.h === only); b.classList.toggle("off", only !== null && +b.dataset.h !== only); });
    draw();
  }
  const legendKey = (e) => { const b = e.target.closest?.("button"); return b ? +b.dataset.h : null; };
  let legendPick = null;
  $("legend").addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") { const h = legendKey(e); if (h !== null) setOnly(h); } });
  $("legend").addEventListener("pointerleave", () => setOnly(legendPick));
  $("legend").addEventListener("click", (e) => { const h = legendKey(e); if (h === null) return; legendPick = legendPick === h ? null : h; setOnly(legendPick); });

  // ---------- pointer ----------
  const tip = $("tip");
  const cellAt = (e) => { const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / s), y = Math.floor((e.clientY - r.top) / s); return x >= 0 && x < W && y >= 0 && y < H ? y * W + x : -1; };
  function hint(e) {
    const i = cellAt(e), b = i >= 0 && hab[i] >= 0 ? bio[i] : -1;
    const next = b >= 0 ? b : null;
    if (next !== over) { over = next; draw(); }
    if (i < 0 || hab[i] < 0) { tip.hidden = true; return; }
    const e0 = B.eco[eco[i]];
    if (b < 0) tip.innerHTML = `<b>${e0[1]}</b><span class="sub">Ice sheet, not part of any bioregion</span>`;
    else {
    const r = regions[b];
    const mix = r.mix.map((n, h) => [n, h]).filter(([n]) => n / r.n >= 0.05).sort((a, b2) => b2[0] - a[0]);
    tip.innerHTML = `<b>${r.name}</b><span class="sub">${r.code} · ${r.sub ? r.sub + " · " : ""}${area(r.n)}</span><ul>${mix.map(([n, h]) => `<li><i style="background:${HAB[h][3]}"></i>${HAB[h][1]} ${pct(n, r.n)}%</li>`).join("")}</ul><span class="here">Here: ${e0[1]} (${(BIOME[e0[2]] || "rock & ice").toLowerCase()})</span>`;
    }
    tip.hidden = false;
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 16)) + "px";
    tip.style.top = (e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 18) + "px";
  }
  cv.addEventListener("pointermove", hint);
  cv.addEventListener("pointerleave", () => { tip.hidden = true; if (over !== null) { over = null; draw(); } });
  cv.addEventListener("click", (e) => { const i = cellAt(e), b = i >= 0 && hab[i] >= 0 ? bio[i] : -1; pinned = b >= 0 && b !== pinned ? b : null; if (e.pointerType !== "mouse") hint(e); draw(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = null; legendPick = null; setOnly(null); } });

  new ResizeObserver(fit).observe(stage);
  fit();
  window.__bio = { regions, habN, land, setOnly, pin: (code) => { pinned = regions.findIndex((r) => r.code === code); if (pinned < 0) pinned = null; draw(); } };
})();
