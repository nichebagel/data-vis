(() => {
  const P = window.PAY, $ = (s) => document.querySelector(s), svg = $("#map > svg"), tip = $("#tip");
  const usd = (v) => "$" + Math.round(v).toLocaleString("en-US"), pct = (v) => Math.round(v * 100) + "%";
  const CUTS = [0.6, 0.75, 0.9, 1.05], LABELS = ["under 60%", "60–75", "75–90", "90–105", "over 105%"];
  const bin = (r) => CUTS.filter((c) => r >= c).length;
  const gap = P.topPay.map((v, i) => v / P.restPay[i] - 1);
  let yi = P.years.length - 1, hot = null, timer = 0;

  // map: counties, outlines of the top 20, oil dots, a few names
  const by = Object.fromEntries(P.counties.map((c) => [c.name, c]));
  svg.innerHTML = P.counties.map((c, i) => `<path class="c" data-i="${i}" d="${c.d}"/>`).join("") +
    `<path class="top20" d="${P.counties.filter((c) => c.top).map((c) => c.d).join("")}"/>` +
    `<path class="dots" d="${P.counties.flatMap((c) => c.dots).map(([x, y]) => `M${x - 1.7} ${y}a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0z`).join("")}"/><path class="hot" d=""/>`;
  const shapes = [...svg.querySelectorAll(".c")], hotEl = svg.querySelector(".hot");
  const label = (text, county, dx, dy, anchor = "middle", cls = "") => {
    const b = shapes[P.counties.indexOf(by[county])].getBBox(), t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("class", "lab " + cls); t.setAttribute("text-anchor", anchor); t.setAttribute("x", b.x + b.width / 2 + dx); t.setAttribute("y", b.y + b.height / 2 + dy); t.textContent = text; svg.append(t);
  };
  label("Midland", "Glasscock", 26, 6, "start"); label("Houston", "Harris", 0, 6); label("Dallas", "Dallas", 0, 6); label("Austin", "Travis", 0, 6);
  label("San Antonio", "Bexar", 0, 6); label("El Paso", "El Paso", 0, 34, "middle", "minor"); label("Loving", "Loving", -30, -34, "end", "minor"); label("Karnes", "Karnes", 28, 40, "start", "minor");

  $("#ramp").innerHTML = LABELS.map((l, i) => `<span><i style="background:var(--p${i})"></i>${l}</span>`).join("");
  const maxW = Math.max(...P.wti), maxG = Math.max(...gap);
  $("#bars").innerHTML = P.years.map((y, i) => `<button type="button" data-y="${i}" aria-label="${y}: oil $${P.wti[i].toFixed(0)} a barrel, oil county jobs paid ${pct(gap[i])} more">
    <span>${P.wti[i].toFixed(0)}<i style="height:${(P.wti[i] / maxW) * 54}px"></i></span><em>’${String(y).slice(2)}</em><span class="g">${Math.round(gap[i] * 100)}<i style="height:${(gap[i] / maxG) * 54}px"></i></span></button>`).join("");
  const buttons = [...$("#bars").children];

  function show(i) {
    yi = i;
    shapes.forEach((el, k) => { const v = P.counties[k].pay[i]; el.style.fill = v ? `var(--p${bin(v / P.state[i])})` : "#ddd"; });
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
    $("#yr").textContent = P.years[i]; $("#s-oil").textContent = "$" + P.wti[i].toFixed(2); $("#s-top").textContent = usd(P.topPay[i]); $("#s-rest").textContent = usd(P.restPay[i]);
    $("#s-gap").textContent = `Oil counties pay ${pct(gap[i])} more`;
    if (hot) fillTip();
  }
  function stop() { clearInterval(timer); timer = 0; $("#play").textContent = "Play"; }
  $("#play").onclick = () => {
    if (timer) return stop();
    $("#play").textContent = "Pause"; show(yi === P.years.length - 1 ? 0 : yi);
    timer = setInterval(() => { if (yi < P.years.length - 1) show(yi + 1); if (yi === P.years.length - 1) stop(); }, 1100);
  };
  // click, drag across, or arrow keys
  const pick = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest("#bars button"); if (b && +b.dataset.y !== yi) { stop(); show(+b.dataset.y); } };
  $("#bars").addEventListener("pointermove", (e) => { if (e.buttons) pick(e); });
  $("#bars").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { stop(); show(+b.dataset.y); } });
  $("#bars").addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); stop(); show(Math.max(0, Math.min(P.years.length - 1, yi + d))); buttons[yi].focus(); });

  function fillTip() {
    const c = hot, v = c.pay[yi], row = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`;
    tip.innerHTML = `<b>${c.name} County</b>` + row(`Average pay, ${P.years[yi]}`, v ? usd(v) : "not published") + (v ? row("Share of state average", pct(v / P.state[yi])) : "") +
      row("Oil, Sept. 2026", c.oil ? c.oil.toLocaleString("en-US") + " bbl/day" : "none") + row("Jobs, 2025", c.jobs.toLocaleString("en-US")) + row("Income per resident, 2025", usd(c.income));
  }
  function focus(el, e) {
    hot = el ? P.counties[+el.dataset.i] : null; hotEl.setAttribute("d", hot ? hot.d : ""); tip.hidden = !hot;
    if (!hot) return;
    fillTip();
    const w = tip.offsetWidth, h = tip.offsetHeight, x = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + (e.clientX > innerWidth - w - 30 ? -w - 16 : 16)));
    tip.style.transform = `translate(${x}px, ${e.clientY + 18 + h > innerHeight ? e.clientY - h - 14 : e.clientY + 18}px)`;
  }
  svg.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") focus(e.target.closest(".c"), e); });
  svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") focus(null); });
  document.addEventListener("click", (e) => focus(e.target.closest?.(".c") || null, e));
  addEventListener("scroll", () => hot && focus(null), { passive: true });

  show(yi);
  shapes[0].getBoundingClientRect(); svg.classList.add("live"); // fade between years, but not from black on load
  window.__pay = { show };
})();
