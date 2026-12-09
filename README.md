# 100 Days of Data Vis

A personal challenge: one interactive data visualization a day for 100 days.

| Day | Project | What it is |
| --- | --- | --- |
| 001 | [States Among Nations](days/001-states-among-nations/) | US states and similarly sized countries as circles in a gravity pile (Matter.js). |
| 002 | [Good Dog, Big World](days/002-good-dog-big-world/) | A herding game: everyone is a sheep, and you merge flocks to match a target population. |
| 003 | [Austin, Around the Clock](days/003-austin-coffee/) | Austin coffee shops on a hand-drawn vector map. Scrub through a week; open shops grow, and light up at night. |
| 004 | [Roots & Branches](days/004-genre-tree/) | A ring of 65 genres in 13 colour-coded families, fanning out to their most-read artists. Hover an artist to trace every other genre they are filed under. |

## Layout

```
index.html            gallery of every day
days/NNN-slug/        one folder per visualization, each with its own index.html
shared/data/          datasets reused across days (e.g. world.js populations)
shared/nav.js         top bar on every day page (gallery, previous, next); add each new day to its list
tools/thumbs.mjs      captures each day's square gallery thumbnail (days/NNN-slug/thumb.jpg)
```

## Adding a day

1. Make `days/NNN-slug/index.html` and include `<script src="../../shared/nav.js"></script>` first thing in `<body>`.
2. Add the day to the list in `shared/nav.js` and to the gallery in `index.html`.
3. Add an entry to `SHOTS` in `tools/thumbs.mjs`, then, with the local server running:

```bash
cd tools && npm install && cd ..
node tools/thumbs.mjs NNN
```

The script drives your installed Chrome through puppeteer-core and resizes with macOS `sips`. Set `CHROME=` if Chrome lives somewhere else.

Each day is self-contained static HTML/JS, so the whole repo deploys as one static site. A day that later needs a build step (Vite, Svelte, etc.) can keep its source in its folder and build into it, or move to its own deployment and be linked from the gallery.

## Running locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173.

## Data notes

Population figures in `shared/data/world.js` are approximate mid-2024 values (US Census Vintage 2024, UN World Population Prospects 2024). Subdivision figures come from the latest census or estimate and are scaled to each country's 2024 total. Verify them before citing; the DR Congo and Nigeria subdivision figures are the least certain.

Day 003 uses OpenStreetMap data (© OpenStreetMap contributors, ODbL) and sunrise and sunset times from Open-Meteo, with a NOAA formula as the offline fallback. OSM tags are volunteer-entered, so a missing tag means unknown rather than no; 149 of 332 cafés list opening hours. To refresh the data:

```bash
cd days/003-austin-coffee/tools
./fetch.sh
npm install
TZ=America/Chicago node build-cafes.mjs
python3 build-basemap.py
```

Day 004 uses Wikidata (CC0) for genres and each artist's genre tags, and English Wikipedia pageviews (Wikimedia REST API, Dec 2025 to Nov 2026) for popularity. The genres and their families are hand-picked; artists are performers with an English Wikipedia article, chosen by how many Wikipedias cover them, then placed once under the genre where they rank highest. Wikidata genre tags are community-edited and uneven. To refresh: `rm -rf days/004-genre-tree/raw && node days/004-genre-tree/tools/build.mjs`.
