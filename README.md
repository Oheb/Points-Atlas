# Points Atlas

An interactive **American Express Membership Rewards** transfer partner route explorer built with live nonstop flight schedule data from [WhatFliesWhere](https://whatflieswhere.com) (as of December 20, 2026) and airport metadata from [OurAirports](https://ourairports.com/data/).

> **Route discovery only.** Points Atlas never shows fares, award pricing, or checkout. Clicking **Book** opens that airline's **blank official booking homepage** (not a prefilled route link), so you will need to **manually enter your flight route** (origin and destination) along with your **travel dates, times, cabin class, passengers, and points/miles search option** directly on the airline's site.

## Features

- **Discover** — Enter a home airport (`JFK`, `LAX`, `ORD`) or multi-airport city (`NYC`, `LON`, `PAR`, `TYO`) to explore every reachable destination worldwide:
  - Interactive **D3-geo Natural Earth world map** with smooth cursor-anchored zoom (plus a **Cursor zoom / Center zoom** toggle), pan, great-circle arcs, hover tooltips (including **U.S. Amex Global Lounge Collection** counts & network badges), estimated flight times, and one-click **Unselect** (`Esc` or click empty ocean).
  - Synced **filterable list** grouped **nonstop first**, followed by **single-airline 1-stop** (and optional 2-stop) layovers, with subtle airport lounge count/type badges.
  - Filters for **world region**, **country**, **transfer partner airline**, **stops**, **U.S. Amex card** (`Platinum`, `Delta SkyMiles Reserve`, `Centurion`, and `Gold` with accurate U.S. no-lounge-access notice), **lounge type** (`Centurion`, `Escape`, `Delta Sky Club`, `Plaza Premium`, `Aspire`, `Priority Pass Select`), search, and `mi`/`km` toggle.
- **Direct Route** — Build any Origin → Destination path (city or individual airport) — or click **`+`** next to Destination to chain **multi-leg pathways** (up to 5 legs / 6 stops):
  - Clearly distinguishes **Single-Airline MR Pathways** (**green**) from **Multi-Airline "Hacker Fare" combinations** (**orange**) both in the list and on the auto-fitted sticky map preview (dashed lines denote layovers inside a leg; numbered pins mark each stop).
  - Optional **`Show lounges`** checkbox next to **`Always include 2-stop routes`** toggles subtle U.S. Amex GLC lounge badges beside origin, layover, and destination airports. Hovering a badge opens a condensed lounge list (name & type) showing **airline-vs-lounge terminal compatibility** (`Same T` / `Airside` / `Diff. T`, e.g., Delta at LGA Terminal C vs. Centurion Lounge Terminal B); clicking any lounge icon jumps straight to that network's section on the **Lounges** tab.
  - Links each leg directly to its airline's blank booking homepage.
- **Amex Partners** — Complete reference table of all **16 U.S. Membership Rewards airline transfer partners** (17 operating airlines, including Air France & KLM under Flying Blue), transfer ratios, transfer times, Avios 1:1 pooling notes, U.S. excise tax offset fee callouts, **interactive alliance benefits panels** under each alliance tab (`Star Alliance`, `oneworld`, `SkyTeam`, and `Independent` — status tiers, notable non-Amex partner airlines unlocked, and per-airline sweet-spot perks), direct links to each airline's official **rewards/loyalty program page**, and 2025–2026 partner updates (Cathay `5:4`, Etihad Guest & HawaiianMiles removals).
- **Lounges** — Dedicated **American Express Global Lounge Collection Guide (U.S. Cardholders Only)** detailing benefits, U.S. eligibility (`Platinum`, `Delta SkyMiles Reserve`, `Centurion`, and `Gold` comparison), arrival windows, visit caps, guest fees, enrollment/booking process, and searchable worldwide locations for each lounge type (compiled via [AirportLoungeList](https://airportloungelist.com)). Priority Pass restaurants, spas, and non-GLC airline clubs are excluded for U.S. Amex accuracy.

## Dataset

- **7,308** directed nonstop route edges across **889** airports worldwide.
- **341** unique U.S.-eligible **Amex Global Lounge Collection** lounges across **152** airports (`30` Centurion, `26` Escape, `49` Delta Sky Club, `46` Plaza Premium, `47` Aspire, and `143` major-hub/sampled traditional Priority Pass Select lounges). Chase Sapphire Lounges are excluded following their August 15, 2026 exit from Priority Pass.
- **100% coverage** across all 17 operating airlines — including complete Air Canada (`776` directed edges, 202 airports) and Delta (`2,028` directed edges across all hubs, focus cities, and state-level spoke markets), plus exact single-call coverage for the 13 `<=400`-route carriers and symmetric return completion for truncated spoke pages (`AC`, `BA`, `B6`, `DL`).

## Live Demo

Hosted via GitHub Pages: **https://oheb.github.io/Points-Atlas/** (auto-deployed from `main` via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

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
