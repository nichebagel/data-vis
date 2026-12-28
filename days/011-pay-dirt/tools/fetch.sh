#!/bin/sh
# Downloads day 011's sources into ../raw (about 45 MB). For a newer month of oil, change the PDF link: it is on
# rrc.texas.gov under "Texas Monthly Oil & Gas Production by County Ranking".
cd "$(dirname "$0")/.." && mkdir -p raw && cd raw
for y in $(seq 2014 2025); do curl -sL -A "Mozilla/5.0" -o "qcew-$y-a.csv" "https://data.bls.gov/cew/data/api/$y/a/industry/10.csv"; done
curl -sL -A "Mozilla/5.0" -o areas.csv "https://data.bls.gov/cew/doc/titles/area/area_titles.csv"
curl -s -o oil.pdf "https://www.rrc.texas.gov/media/kzxn50jk/2026-09-monthly-production-county-oil.pdf"
curl -s -o wti.csv "https://fred.stlouisfed.org/graph/fredgraph.csv?id=WTISPLC&fq=Annual&fam=avg&cosd=2014-01-01"
curl -s -o counties.json "https://cdn.jsdelivr.net/npm/us-atlas@3/counties-10m.json"
for b in $(seq 0 21); do # FRED returns at most 12 series per file
  ids=$(python3 -c "print(','.join('PCPI48%03d' % (2*i+1) for i in range($b*12, min(254, $b*12+12))))")
  curl -s -o "income-$b.csv" "https://fred.stlouisfed.org/graph/fredgraph.csv?id=$ids&cosd=2014-01-01"
done
