// Shared top bar for every day page: back to the gallery, previous / next day.
// Include it as the first thing inside <body>:
//   <script src="../../shared/nav.js"></script>
// It sets --dvnav-h on <html> so full-screen days can offset fixed elements.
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
  ];
  const H = 40;

  const m = location.pathname.match(/\/days\/([^/]+)\/?/);
  const i = m ? DAYS.findIndex((d) => d.slug === m[1]) : -1;
  if (i < 0) return;
  const day = DAYS[i], prev = DAYS[i - 1], next = DAYS[i + 1];
  const num = day.slug.slice(0, 3);
  const href = (d) => "../" + d.slug + "/";

  const css = `
  .dvnav {
    position: sticky; top: 0; z-index: 1000; flex: none; box-sizing: border-box;
    height: ${H}px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px;
    padding: 0 12px; background: rgba(17, 17, 19, 0.82); color: #f4f4f5;
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    font: 500 13px/1 Inter, system-ui, -apple-system, sans-serif; letter-spacing: 0; text-transform: none;
    -webkit-font-smoothing: antialiased; cursor: auto;
  }
  .dvnav a {
    color: #a1a1aa; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
    padding: 7px 8px; border-radius: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0;
  }
  .dvnav a:hover { color: #f4f4f5; background: rgba(255, 255, 255, 0.08); }
  .dvnav a:focus-visible { outline: 2px solid #f4f4f5; outline-offset: 0; }
  .dvnav .home { justify-self: start; }
  .dvnav .here { justify-self: center; color: #f4f4f5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .dvnav .here span { color: #71717a; font-variant-numeric: tabular-nums; margin-right: 8px; }
  .dvnav .step { justify-self: end; display: flex; gap: 2px; min-width: 0; }
  .dvnav .off { color: #52525b; padding: 7px 8px; }
  @media (max-width: 640px) {
    .dvnav .label { display: none; }
  }`;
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

  // arrow keys with a modifier-free [ and ] for quick flipping
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === "[" && prev) location.href = href(prev);
    if (e.key === "]" && next) location.href = href(next);
  });
})();
