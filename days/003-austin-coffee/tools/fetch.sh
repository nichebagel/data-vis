#!/bin/sh
# Downloads the raw OpenStreetMap layers into ../raw (not committed; ~30 MB).
# Then:  TZ=America/Chicago node build-cafes.mjs && python3 build-basemap.py
set -e
cd "$(dirname "$0")/../raw" 2>/dev/null || { mkdir -p "$(dirname "$0")/../raw"; cd "$(dirname "$0")/../raw"; }
B='30.08,-97.97,30.53,-97.54'
fetch() {
  for i in 1 2 3; do
    for u in https://overpass.kumi.systems/api/interpreter https://overpass-api.de/api/interpreter; do
      curl -s -m 600 -A "data-vis-osm-fetch/1.0" --data-urlencode "data=$2" "$u" -o "$1"
      python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$1" 2>/dev/null && { echo "ok $1"; return; }
      sleep 15
    done
  done
  echo "failed $1" >&2; return 1
}
fetch cafes.json   "[out:json][timeout:90];(nwr[\"amenity\"=\"cafe\"]($B);nwr[\"shop\"=\"coffee\"]($B););out center tags;"
fetch roads_a.json "[out:json][timeout:240];way[highway~\"^(motorway|trunk|primary)$\"]($B);out geom qt;"
fetch water.json   "[out:json][timeout:180];(way[natural=water]($B);relation[natural=water]($B);way[waterway~\"^(river|canal)$\"]($B);way[waterway=stream][name]($B););out geom qt;"
fetch parks.json   "[out:json][timeout:180];(way[leisure~\"^(park|nature_reserve|golf_course)$\"]($B);relation[leisure~\"^(park|nature_reserve)$\"]($B););out geom qt;"
