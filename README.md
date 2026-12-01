# 100 Days of Data Vis

A personal challenge: one interactive data visualization a day for 100 days.

| Day | Project | What it is |
| --- | --- | --- |
| 001 | [States Among Nations](days/001-states-among-nations/) | US states and similarly sized countries as circles in a gravity pile (Matter.js). |
| 002 | [Good Dog, Big World](days/002-good-dog-big-world/) | A herding game: everyone is a sheep, and you merge flocks to match a target population. |

## Layout

```
index.html            gallery of every day
days/NNN-slug/        one folder per visualization, each with its own index.html
shared/data/          datasets reused across days (e.g. world.js populations)
```

Each day is self-contained static HTML/JS, so the whole repo deploys as one static site. A day that later needs a build step (Vite, Svelte, etc.) can keep its source in its folder and build into it, or move to its own deployment and be linked from the gallery.

## Running locally

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173.

## Data notes

Population figures in `shared/data/world.js` are approximate mid-2024 values (US Census Vintage 2024, UN World Population Prospects 2024). Subdivision figures come from the latest census or estimate and are scaled to each country's 2024 total. Verify them before citing; the DR Congo and Nigeria subdivision figures are the least certain.
