// Shared top bar for every day page: back to the gallery, previous / next day.
// Include it as the first thing inside <body>:
//   <script src="../../shared/nav.js"></script>
// It sets --dvnav-h on <html> so full-screen days can offset fixed elements.
// It also plays the page transitions with the gallery: arriving from it, a full-screen cover in the gallery's
// page colour shrinks up into this bar while the day's name eases from the middle into it; "All days" fades
// the bar's contents and wipes its colour down over the page before leaving. The bar follows light/dark mode so it is that same colour.
(function () {
  const DAYS = [
    { slug: "001-states-among-nations", title: "States Among Nations" },
    { slug: "002-good-dog-big-world", title: "Good Dog, Big World" },
    { slug: "003-austin-coffee", title: "Austin, Around the Clock" },
    { slug: "004-genre-tree", title: "Roots & Branches" },
    { slug: "005-votes-to-seats", title: "Votes to Seats" },
    { slug: "006-city-states", title: "City States" },
    { slug: "007-bioregions", title: "Living Regions" },
    { slug: "008-bioregion-bars", title: "Eight Realms" },
    { slug: "009-continent-lumps", title: "Scrambled Earth" },
    { slug: "010-time-zones", title: "Thirty-Seven O’Clock" },
    { slug: "011-pay-dirt", title: "Pay Dirt" },
    { slug: "012-ninety-miles", title: "Ninety Miles" },
    { slug: "013-sweet-crude", title: "Sweet Crude" },
  ];
  const H = 40;

  const m = location.pathname.match(/\/days\/([^/]+)\/?/);
  const i = m ? DAYS.findIndex((d) => d.slug === m[1]) : -1;
  if (i < 0) return;
  const day = DAYS[i], prev = DAYS[i - 1], next = DAYS[i + 1];
  const num = day.slug.slice(0, 3);
  const href = (d) => "../" + d.slug + "/";

  const css = `
  :root {
    --dv-solid: #111113; --dv-bar: rgba(17, 17, 19, 0.86); --dv-ink: #f4f4f5; --dv-mut: #a1a1aa; --dv-faint: #71717a;
    --dv-off: #52525b; --dv-line: rgba(255, 255, 255, 0.08); --dv-hov: rgba(255, 255, 255, 0.08);
  }
  @media (prefers-color-scheme: light) {
    :root {
      --dv-solid: #fafaf9; --dv-bar: rgba(250, 250, 249, 0.88); --dv-ink: #18181b; --dv-mut: #71717a; --dv-faint: #a1a1aa;
      --dv-off: #d4d4d8; --dv-line: rgba(0, 0, 0, 0.08); --dv-hov: rgba(0, 0, 0, 0.05);
    }
  }
  .dvnav {
    position: sticky; top: 0; z-index: 1000; flex: none; box-sizing: border-box;
    height: ${H}px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px;
    padding: 0 12px; background: var(--dv-bar); color: var(--dv-ink);
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--dv-line);
    font: 500 13px/1 Inter, system-ui, -apple-system, sans-serif; letter-spacing: 0; text-transform: none;
    -webkit-font-smoothing: antialiased; cursor: auto;
  }
  .dvnav a {
    color: var(--dv-mut); text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
    padding: 7px 8px; border-radius: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0;
  }
  .dvnav a:hover { color: var(--dv-ink); background: var(--dv-hov); }
  .dvnav a:focus-visible { outline: 2px solid var(--dv-ink); outline-offset: 0; }
  .dvnav .home { justify-self: start; }
  .dvnav .here { justify-self: center; color: var(--dv-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .dvnav .here span { color: var(--dv-faint); font-variant-numeric: tabular-nums; margin-right: 8px; }
  .dvnav .step { justify-self: end; display: flex; gap: 2px; min-width: 0; }
  .dvnav .off { color: var(--dv-off); padding: 7px 8px; }
  /* transitions: a cover in the page colour, and the day's number and name set as in the gallery's list */
  .dvcover { position: fixed; inset: 0; z-index: 10000; background: var(--dv-solid); pointer-events: none; }
  .dvfly { position: fixed; left: 50%; top: 50%; z-index: 10001; display: flex; align-items: baseline; gap: 10px; white-space: nowrap; pointer-events: none;
    transform: translate(-50%, -50%); font: 500 15px/1.6 Inter, system-ui, -apple-system, sans-serif; color: var(--dv-ink); -webkit-font-smoothing: antialiased; }
  .dvfly .n { font-size: 13px; color: var(--dv-faint); font-variant-numeric: tabular-nums; }
  @media (max-width: 640px) {
    .dvnav .label { display: none; }
  }`;
  if (!document.querySelector('link[href*="family=Inter"]')) { // the bar and the transition are set in Inter, like the gallery
    const font = document.createElement("link");
    font.rel = "stylesheet"; font.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap";
    document.head.appendChild(font);
  }
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
  document.documentElement.style.setProperty("--dvnav-h", H + "px");

  const nav = document.createElement("nav");
  nav.className = "dvnav";
  nav.setAttribute("aria-label", "Days");
  const link = (d, arrowL, arrowR, rel) =>
    d
      ? `<a href="${href(d)}" rel="${rel}" title="Day ${d.slug.slice(0, 3)}: ${d.title}">${arrowL}<span class="label">${rel === "prev" ? "Previous" : "Next"}</span>${arrowR}</a>`
      : `<span class="off" aria-hidden="true">${arrowL}<span class="label">${rel === "prev" ? "Previous" : "Next"}</span>${arrowR}</span>`;
  nav.innerHTML =
    `<a class="home" href="../../">← <span class="label">All days</span></a>` +
    `<div class="here"><span>${num}</span>${day.title}</div>` +
    `<div class="step">${link(prev, "‹ ", "", "prev")}${link(next, "", " ›", "next")}</div>`;
  document.body.prepend(nav);

  // ---- transitions with the gallery ----
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.65, 0, 0.35, 1)", DUR = 650;
  const here = nav.querySelector(".here"), home = nav.querySelector(".home");
  // The flying name is positioned by its centre and changes type size between the list's (name 15px, gap 10px)
  // and the bar's (13px, 8px), so it lands exactly on the bar's own text.
  const LIST = { gap: "10px", t: "15px" }, INBAR = { gap: "8px", t: "13px" };
  const look = (f, [x, y], k) => ({ left: x + "px", top: y + "px", gap: k.gap });
  function fly(f, from, to, k0, k1) {
    const o = { duration: DUR, easing: EASE, fill: "forwards" };
    f.querySelector(".t").animate([{ fontSize: k0.t }, { fontSize: k1.t }], o);
    return f.animate([look(f, from, k0), look(f, to, k1)], o).finished;
  }
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const barClip = () => `inset(0px 0px ${innerHeight - H}px 0px)`;
  function stage() {
    const cover = document.createElement("div"), f = document.createElement("div");
    cover.className = "dvcover"; f.className = "dvfly";
    f.innerHTML = `<span class="n">${num}</span><span class="t">${day.title}</span>`;
    document.body.append(cover, f);
    return [cover, f];
  }

  // Arriving from the gallery: cover the page at once, then shrink the cover into the bar.
  let go = null;
  try { go = JSON.parse(sessionStorage.getItem("dv-go") || "null"); sessionStorage.removeItem("dv-go"); } catch (e) {}
  if (go && go.slug === day.slug && Date.now() - go.t < 5000 && !reduce) {
    const [cover, f] = stage(), mid = [innerWidth / 2, innerHeight / 2];
    here.style.opacity = "0";
    setTimeout(() => {
      scrollTo(0, 0);
      cover.animate([{ clipPath: "inset(0px 0px 0px 0px)" }, { clipPath: barClip() }], { duration: DUR, easing: EASE, fill: "forwards" });
      fly(f, mid, centre(here), LIST, INBAR).then(() => { here.style.opacity = ""; cover.remove(); f.remove(); });
    }, 140);
  }

  // Leaving for the gallery: the bar's contents fade out, then the bar's colour wipes down over the page
  // (a strip growing from the bar's bottom edge that ends covering everything, bar included), then go.
  home.addEventListener("click", (e) => {
    if (reduce || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const cover = document.createElement("div"); cover.className = "dvcover"; document.body.append(cover);
    const strip = `inset(${H}px 0px ${innerHeight - H}px 0px)`;
    cover.style.clipPath = strip;
    for (const el of nav.children) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-out", fill: "forwards" });
    cover.animate([{ clipPath: strip }, { clipPath: "inset(0px 0px 0px 0px)" }], { duration: 560, delay: 120, easing: EASE, fill: "forwards" })
      .finished.then(() => {
        sessionStorage.setItem("dv-back", JSON.stringify({ slug: day.slug, t: Date.now() }));
        location.href = home.href;
      });
  });
  // Back here from the browser's cache: clear any leftover cover.
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    document.querySelectorAll(".dvcover, .dvfly").forEach((x) => x.remove());
    here.style.opacity = "";
    for (const el of nav.children) el.getAnimations().forEach((a) => a.cancel());
  });

  // arrow keys with a modifier-free [ and ] for quick flipping
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === "[" && prev) location.href = href(prev);
    if (e.key === "]" && next) location.href = href(next);
  });
})();
