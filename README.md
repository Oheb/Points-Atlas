# Points Atlas

An interactive **American Express Membership Rewards** transfer partner route explorer built with live nonstop flight schedule data from [WhatFliesWhere](https://whatflieswhere.com) (as of December 20, 2026) and airport metadata from [OurAirports](https://ourairports.com/data/).

> **Route discovery only.** Points Atlas never shows fares, award pricing, or checkout — clicking **Book** takes you straight to the airline's official booking page so you can choose your travel dates.

## Features

- **Discover** — Enter a home airport (`JFK`, `LAX`, `ORD`) or multi-airport city (`NYC`, `LON`, `PAR`, `TYO`) to explore every reachable destination worldwide:
  - Interactive **D3-geo Natural Earth world map** with pan/zoom, great-circle arcs, hover tooltips, and estimated flight times.
  - Synced **filterable list** grouped **nonstop first**, followed by **single-airline 1-stop** (and optional 2-stop) layovers.
  - Filters for **world region**, **country**, **transfer partner airline**, **stops**, search, and `mi`/`km` toggle.
- **Direct Route** — Build any Origin → Destination path (city or individual airport) and compare Amex partner options — nonstop first, then single-airline layovers — with a sticky map preview and direct airline booking links.
- **Amex Partners** — Complete reference table of all **16 U.S. Membership Rewards airline transfer partners** (17 operating airlines, including Air France & KLM under Flying Blue), transfer ratios, transfer times, Avios 1:1 pooling notes, U.S. excise tax offset fee callouts, and 2025–2026 partner updates (Cathay `5:4`, Etihad Guest & HawaiianMiles removals).

## Dataset

- **6,950** directed nonstop route edges across **884** airports worldwide.
- 13 of 17 operating airlines are 100% exact from WhatFliesWhere; the 4 >400-route carriers (`AC`, `BA`, `B6`, `DL` across all 9 hubs) use symmetric return completion where spoke listings exceeded the 400-route per-call MCP limit.

## Local Development

```bash
npm install
npm run dev
```

To type-check and build for production:

```bash
npm run build
npm run preview
```

### Rebuilding Route Data

Raw WhatFliesWhere schedule dumps live in `raw_routes/*.txt`. Download OurAirports `airports.csv` into `raw_routes/airports.csv` and run:

```bash
curl -sL "https://davidmegginson.github.io/ourairports-data/airports.csv" -o raw_routes/airports.csv
curl -sL "https://davidmegginson.github.io/ourairports-data/countries.csv" -o raw_routes/countries.csv
python3 scripts/build_data.py
```
