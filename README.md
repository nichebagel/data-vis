# 100 Days of Data Vis

A personal challenge: one interactive data visualization a day for 100 days.

| Day | Project | What it is |
| --- | --- | --- |
| 001 | [States Among Nations](days/001-states-among-nations/) | US states and similarly sized countries as circles in a gravity pile (Matter.js). |
| 002 | [Good Dog, Big World](days/002-good-dog-big-world/) | A herding game: everyone is a sheep, and you merge flocks to match a target population. |
| 003 | [Austin, Around the Clock](days/003-austin-coffee/) | Austin coffee shops on a hand-drawn vector map. Scrub through a week; open shops grow, and light up at night. |
| 004 | [Roots & Branches](days/004-genre-tree/) | A ring of 78 genres in 13 colour-coded families, fanning out to their most-read artists. Hover an artist to trace every other genre they are filed under. |
| 005 | [Votes to Seats](days/005-votes-to-seats/) | 2026 U.S. House votes flowing into the 435 seats, as a semicircle: states on the outer arc, split by how they voted, and the chamber on the inner one. A band narrows where a party won a smaller share of seats than of votes. Hover a state to see every district. |
| 006 | [City States](days/006-city-states/) | Every U.S. House district as a hexagonal tower, with each state's districts clustered into a city on a paper map. Height is votes cast, tallest in the middle; switch to residents and the skylines flatten. Color shows the winner's party, gender or generation, and picking a group in the legend sinks the rest. |
| 007 | [Living Regions](days/007-bioregions/) | The world's 185 One Earth bioregions on a grid of equal-area squares, coloured by habitat (14 biomes folded into 9). Hover a square to outline its bioregion and see its habitat mix. |
| 008 | [Eight Realms](days/008-bioregion-bars/) | Day 007's bioregions as pixel bar charts, one per realm and one bar per habitat, on a shared scale. Switch between counting bioregions (one pixel each) and land area (one pixel per 500,000 km²). |
| 009 | [Scrambled Earth](days/009-continent-lumps/) | A guessing game: each continent redrawn as a made-up continent of hexagons (one per 50,000 km²) on a shared map, in patches sized to its habitat mix. Drag a map pin onto each, then check. |
| 010 | [Thirty-Seven O’Clock](days/010-time-zones/) | The world’s 37 standard UTC offsets as white outlines on black: together as a map, then, as you scroll, apart on a sheet in clock order, each against its natural 15° slice of the Earth. |
| 011 | [Pay Dirt](days/011-pay-dirt/) | Texas counties shaded by average pay per job, 2014 to 2025, with a dot for every 10,000 barrels of oil a day. A roadside price sign compares the 20 biggest oil counties with the rest of the state as the oil price rises and falls. |
| 012 | [Ninety Miles](days/012-ninety-miles/) | A thousand years of Cuba, 1026 to 2026, as thin arcs over a line of years. Foreign interventions rise above it, the United States brightest; Cuba's own governments and uprisings hang below. A button opens the last 160 years. |
| 013 | [Sweet Crude](days/013-sweet-crude/) | Cuba's income, fuel, energy, unemployment and freedom scores from 1866 to 2026 as white hairlines over a grainy light. The light's color is the partner Cuba leaned on, its brightness is income against its best year so far. Twenty-two notes on trade and politics each say what else was going on. |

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

Day 004 uses Wikidata (CC0) to find candidate artists for each genre, the genre lists in English Wikipedia infoboxes (CC BY-SA) for each artist's genres, and English Wikipedia pageviews (Wikimedia REST API, Dec 2025 to Nov 2026) for popularity. The 78 genres and their 13 families are hand-picked. Wikidata's own genre tags proved too noisy to trust (it files Celine Dion under EDM and leaves Avicii out), so they only decide who is considered: each artist is placed under the first ring genre among the first two their infobox lists (preferring a subgenre over its broad family genre), best-known artists first. To refresh: `rm -rf days/004-genre-tree/raw && node days/004-genre-tree/tools/build.mjs`.

Day 005 uses [Call the Map](https://www.callthemap.com/results)'s 2026 race results (CC BY 4.0), compiled from state and county election offices, some via civicAPI. Only U.S. House races are used; candidates outside the two major parties (and write-ins) count as Other. Eighteen districts had no Democrat or no Republican on the ballot, which skews their states' vote shares; one of them, FL-10, was unopposed with no votes reported. Two Louisiana seats were undecided until a December 12 runoff. Counts are unofficial until each state certifies them. To refresh: `rm -rf days/005-votes-to-seats/raw && node days/005-votes-to-seats/tools/build.mjs`.

Day 006 reuses day 005's results and day 001's mid-2024 state populations (Census Bureau, Vintage 2024). Winners' birth years come from Wikipedia's lists of current House members and of new members of the 120th Congress (CC BY-SA 4.0), and gender from each person's Wikidata record (CC0). Generations use Pew's birth years: Silent before 1946, Boomer 1946–64, Gen X 1965–80, Millennial 1981–96, Gen Z from 1997. Residents per district is each state's population divided by its seats, not a count for each district. The paper texture is made from an Unsplash scan. The land outline is hand-simplified, and cities are moved apart from their true positions to avoid overlap. To refresh, rebuild day 005, then run `people.mjs` and `build.mjs` in `days/006-city-states/tools/`.

Day 007 uses RESOLVE Ecoregions 2017 (Dinerstein et al. 2017, CC BY 4.0), from the coarse interaction-grid tiles behind ecoregions.appspot.com (zoom 3, about 1.5 MB), which name the ecoregion and biome under each cell. One Earth's public bioregion pages (Bioregions 2023, CC BY-NC 4.0) list each bioregion's ecoregions; the build matches those hand-typed lists by ID and name. The Mercator cells are resampled onto Equal Earth squares of about 7,400 km² each. Ice sheets have no ecoregion, so each ice square joins the nearest bioregion (One Earth's Continental Antarctica and Greenland bioregions cover the ice); ten island bioregions are smaller than one square. To refresh: `rm -rf days/007-bioregions/raw && node days/007-bioregions/tools/build.mjs`.

Day 008 reuses day 007's squares; no new data. Realms are One Earth's (the letters in each bioregion code), which follow wildlife rather than continent borders. Each bioregion counts once, under the habitat covering most of its squares; land area counts every square. The ten bioregions too small for the grid are left out. To refresh after rebuilding day 007: `node days/008-bioregion-bars/tools/build.mjs`.

Day 009 also reuses day 007's squares. Continents are assigned by hand-drawn longitude and latitude rules along the usual borders (the Urals, Ural River and Caucasus, Bosporus, Suez and the Red Sea, Panama), so areas are approximate; Oceania includes New Guinea and New Zealand, and Antarctica includes the subantarctic islands. Hexes per habitat are rounded with the largest-remainder method. Coastlines, positions on the map and habitat patches are random each game and carry no geography. The sea-monster and ship engravings in `monsters/` are by Tomaso Porcacchi (1530–1585) and Abraham Ortelius (1592), prepared in the author's Figma file as white lines on grey; the page turns their brightness into transparency and draws them faintly. The stippled sea is drawn in code to imitate the engraved seas on those maps. To refresh after rebuilding day 007: `node days/009-continent-lumps/tools/build.mjs` (add `ASCII=1` to print a check map).

Day 010 uses [timezone-boundary-builder](https://github.com/evansiroky/timezone-boundary-builder) 2026f (`timezones-now`, © OpenStreetMap contributors, ODbL) for borders, which include coastal waters, and the IANA time zone database 2026f for offsets. A zone is every place sharing a standard UTC offset: the smaller of its January and July 2027 offsets, so daylight saving is ignored. Shapes east of the date line are unrolled by clock rather than cut at 180°, Antarctica is dropped, and Xinjiang appears under both +6 and +8. The place lists are hand-written. "In its own hour" is the share of a zone's surface (sphere area) within 7.5° of longitude of its offset's meridian. To refresh, unzip a newer `timezones-now.geojson.zip` into `days/010-time-zones/raw/tz/` and, with system tz data at least as new, run `MAPSHAPER=/path/to/mapshaper node --max-old-space-size=8000 days/010-time-zones/tools/build.mjs`.

Day 011 uses average annual pay per job from the Bureau of Labor Statistics (QCEW, all industries and owners, 2014 to 2025), counted where the job is and not adjusted for inflation; September 2026 crude oil plus condensate by county from the Railroad Commission of Texas (preliminary, so late reports will raise it); and the yearly average West Texas Intermediate price and 2025 income per resident (Bureau of Economic Analysis) from FRED. The oil counties are the top 20 producers of September 2026 in every year, about 84% of the state's oil. Group pay is total wages divided by total jobs. Dots are spread evenly inside each county and don't mark wells. To refresh: `days/011-pay-dirt/tools/fetch.sh && node days/011-pay-dirt/tools/build.mjs` (needs `pdftotext`).

Day 012's events are written by hand in `days/012-ninety-miles/data.js` and are current to December 30, 2026, two days after the US airstrikes on Havana Harbor. Dates come mostly from Wikipedia's articles on each event, with the US National Archives (Platt Amendment), the Office of the Historian (1933), and the Council on Foreign Relations, ABC News and UN human rights experts (2026). "Foreign power" covers rule, invasion, blockade, sanctions, covert action and bases, whether or not Cuba's government of the time agreed. Raids and uprisings are a selection, not a full count. `NOW` in `data.js` sets where the ongoing lines stop. The coastline is Natural Earth 1:10m; to rebuild it, put `ne_10m_admin_0_countries_lakes.geojson` in `raw/` as `ne_10m_countries.geojson` and run `node days/012-ninety-miles/tools/coast.mjs`.

Day 013's `data.js` is built by `node days/013-sweet-crude/tools/build.mjs` from files in `raw/`. The CSVs are Our World in Data chart downloads for Cuba (`https://ourworldindata.org/grapher/<name>.csv?tab=chart&country=~CUB&csvType=filtered&useColumnShortNames=true`), and the `wb-*.json` files come from the World Bank API (`https://api.worldbank.org/v2/country/CUB/indicator/<id>?format=json&per_page=100`). Three things are typed in by hand: unemployment for 1958 to 1979 (Inter-American Commission on Human Rights, 1983), ECLAC's growth figures for 2025 and 2026, as reported in the press in December 2026, and the notes and partner eras in `notes.js`. The limits of each series are in the page footer.
