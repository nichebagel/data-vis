// Captures the square gallery thumbnail for each day: days/NNN-slug/thumb.jpg (480px JPEG).
//
//   cd tools && npm install        # once; puppeteer-core drives your installed Chrome
//   python3 -m http.server 5173    # from the repo root, in another terminal
//   node tools/thumbs.mjs          # every day listed below
//   node tools/thumbs.mjs 003      # just one
//
// Set CHROME=/path/to/chrome if Chrome isn't in /Applications.
// To add a day: add an entry to SHOTS. `prep` runs in the page, hides any UI you
// don't want in the thumbnail, and returns the square to capture (CSS pixels).
import puppeteer from "puppeteer-core";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE || "http://localhost:5173";
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SIZE = 480;

// helpers shared by the prep functions (serialised into the page)
const HELPERS = `
  window.__thumb = {
    hide: (...sels) => sels.forEach((s) => document.querySelectorAll(s).forEach((el) => (el.style.visibility = "hidden"))),
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    square(el, align = "center") {
      const r = document.querySelector(el).getBoundingClientRect(), s = Math.min(r.width, r.height);
      const y = align === "bottom" ? r.bottom - s : align === "top" ? r.top : r.top + (r.height - s) / 2;
      return { x: r.left + (r.width - s) / 2, y, width: s, height: s };
    },
  };`;

const SHOTS = {
  "001-states-among-nations": {
    viewport: [800, 840],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", ".hint");
      await T.wait(1500); // let the first resize settle before running the physics
      window.__viz.fastForward(1600);
      await T.wait(300);
      return T.square("#stage", "bottom");
    },
  },
  "002-good-dog-big-world": {
    viewport: [840, 840],
    prep: async () => {
      const T = window.__thumb;
      document.getElementById("intro").hidden = true;
      T.hide(".dvnav", ".tips", ".corner");
      window.__game.ff(240);
      await T.wait(400);
      return T.square("#stage", "top");
    },
  },
  "003-austin-coffee": {
    viewport: [800, 840],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", "#clock", "#legend", "#bar", "#credit");
      window.__coffee.setT(3 * 1440 + 19 * 60 + 45); // Wednesday 7:45 PM
      const r = document.getElementById("stage").getBoundingClientRect();
      window.__coffee.zoomAt(r.width / 2, r.height * 0.52, 1.5);
      await T.wait(1500);
      return T.square("#stage");
    },
  },
  "004-genre-tree": {
    viewport: [900, 940],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", "#intro", "#zoom", "#credit");
      await T.wait(600);
      return T.square("#stage");
    },
  },
  "005-votes-to-seats": {
    viewport: [920, 960],
    prep: async () => {
      const T = window.__thumb;
      document.getElementById("story").style.display = "none";
      document.getElementById("strip").style.display = "none";
      document.querySelector("main").style.gridTemplateColumns = "1fr";
      dispatchEvent(new Event("resize"));
      await T.wait(800);
      T.hide(".dvnav", ".name", ".lead"); // after the redraw
      return T.square("#stage");
    },
  },
  "006-city-states": {
    viewport: [1010, 1100],
    prep: async () => {
      const T = window.__thumb;
      document.querySelector("header").style.display = "none";
      document.querySelector("main").style.gridTemplateRows = "1fr";
      document.querySelector("footer").style.display = document.querySelector("#bar").style.display = "none";
      T.hide(".dvnav", "#card", "#back", ".num");
      await T.wait(400);
      window.__city.visit("GA");
      window.__city.finish();
      await T.wait(900);
      document.querySelector("#map").classList.remove("focus");
      await T.wait(500);
      return T.square("#stage");
    },
  },
  "007-bioregions": {
    viewport: [1300, 1000],
    prep: async () => {
      const T = window.__thumb;
      document.querySelector("header").style.display = document.querySelector("footer").style.display = "none";
      T.hide(".dvnav");
      await T.wait(400);
      const r = document.querySelector("#map").getBoundingClientRect(), s = r.height * 0.86; // Europe and Africa
      return { x: r.left + r.width * 0.5 - s * 0.42, y: r.top + r.height * 0.06, width: s, height: s };
    },
  },
  "008-bioregion-bars": {
    viewport: [1300, 1000],
    prep: async () => {
      const T = window.__thumb;
      document.querySelector("header").style.display = "none";
      T.hide(".dvnav");
      await T.wait(1200); // let the pixels finish popping in
      const r = document.querySelector(".realm").getBoundingClientRect(), s = r.width; // Europe & northern Asia, North America below it
      return { x: r.left, y: r.top, width: s, height: s };
    },
  },
  "009-continent-lumps": {
    viewport: [1300, 1000],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", "#card");
      await T.wait(100);
      window.__lumps.newGame(); // lay out again without the card, so no empty patch is left where it was
      await T.wait(300);
      return T.square("#stage");
    },
  },
  "010-time-zones": {
    viewport: [1500, 900],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", "#together > *");
      await T.wait(500);
      const s = 470; // Europe, Africa and Asia
      return { x: 690, y: 200, width: s, height: s };
    },
  },
  "011-pay-dirt": {
    viewport: [1500, 1000],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", ".lab");
      await T.wait(500);
      const m = document.querySelector("#map > svg").getScreenCTM(), s = 430 * m.a; // the Permian Basin and West Texas
      return { x: m.e + 105 * m.a, y: m.f + 235 * m.d, width: s, height: s };
    },
  },
  "012-ninety-miles": {
    viewport: [1500, 900],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", "#intro", "#foot", ".side", "#plate text");
      window.__cuba.go(true);
      await T.wait(2600);
      return { x: 300, y: 190, width: 480, height: 480 }; // the war with Spain to the revolution
    },
  },
  "013-sweet-crude": {
    viewport: [1500, 900],
    prep: async () => {
      const T = window.__thumb;
      T.hide(".dvnav", "header", "#foot", "#plate text", ".note", ".tick", "#cur");
      window.__crude.year(1991.9);
      await T.wait(1500);
      return { x: 860, y: 230, width: 480, height: 480 }; // the Soviet years going dark
    },
  },
};

const only = process.argv.slice(2);
const slugs = Object.keys(SHOTS).filter((s) => !only.length || only.some((o) => s.startsWith(o)));
if (!slugs.length) { console.error("No matching day in SHOTS:", only.join(" ")); process.exit(1); }

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--hide-scrollbars"] });
try {
  for (const slug of slugs) {
    const { viewport: [w, h], prep } = SHOTS[slug];
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    await page.goto(`${BASE}/days/${slug}/`, { waitUntil: "networkidle0" });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(HELPERS);
    const clip = await page.evaluate(prep);
    await new Promise((r) => setTimeout(r, 800));
    const png = path.join(ROOT, "days", slug, "thumb.png");
    const jpg = path.join(ROOT, "days", slug, "thumb.jpg");
    await page.screenshot({ path: png, clip });
    await page.close();
    // macOS sips does the resize and JPEG encode; no extra image library needed
    execFileSync("sips", ["-Z", String(SIZE), "-s", "format", "jpeg", "-s", "formatOptions", "82", png, "--out", jpg], { stdio: "ignore" });
    fs.unlinkSync(png);
    console.log("✓", slug);
  }
} finally {
  await browser.close();
}
