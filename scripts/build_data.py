#!/usr/bin/env python3
"""
Parses raw WhatFliesWhere list_airline_routes text files + OurAirports CSV metadata
into compact TypeScript data modules:
  - src/data/airports.ts
  - src/data/routes.ts
"""
import csv
import json
import pathlib
import re
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "raw_routes"
OUT = ROOT / "src" / "data"

AIRLINES = [
    "EI", "AM", "AC", "AF", "KL", "NH", "AV", "BA", "CX",
    "DL", "EK", "IB", "B6", "QF", "QR", "SQ", "VS",
]

# Multi-airport metro city code mapping (IATA MAC codes)
CITY_CODE_MAP = {
    # New York
    "JFK": "NYC", "LGA": "NYC", "EWR": "NYC", "ISP": "NYC", "SWF": "NYC", "HPN": "NYC",
    # London
    "LHR": "LON", "LGW": "LON", "LCY": "LON", "STN": "LON", "LTN": "LON", "SEN": "LON",
    # Paris
    "CDG": "PAR", "ORY": "PAR", "BVA": "PAR",
    # Tokyo
    "HND": "TYO", "NRT": "TYO",
    # Osaka
    "KIX": "OSA", "ITM": "OSA", "UKB": "OSA",
    # Chicago
    "ORD": "CHI", "MDW": "CHI",
    # Washington
    "DCA": "WAS", "IAD": "WAS", "BWI": "WAS",
    # Los Angeles
    "LAX": "LAX", "BUR": "LAX", "LGB": "LAX", "SNA": "LAX", "ONT": "LAX",
    # San Francisco Bay
    "SFO": "SFO", "OAK": "SFO", "SJC": "SFO",
    # Miami / South Florida
    "MIA": "MIA", "FLL": "MIA", "PBI": "MIA",
    # Dallas
    "DFW": "DFW", "DAL": "DFW",
    # Houston
    "IAH": "HOU", "HOU": "HOU",
    # Toronto
    "YYZ": "YTO", "YTZ": "YTO", "YHM": "YTO",
    # Montreal
    "YUL": "YMQ",
    # Shanghai
    "PVG": "SHA", "SHA": "SHA",
    # Beijing
    "PEK": "BJS", "PKX": "BJS",
    # Seoul
    "ICN": "SEL", "GMP": "SEL",
    # Taipei
    "TPE": "TPE", "TSA": "TPE",
    # Bangkok
    "BKK": "BKK", "DMK": "BKK",
    # Mexico City
    "MEX": "MEX", "NLU": "MEX",
    # Buenos Aires
    "EZE": "BUE", "AEP": "BUE",
    # Rio de Janeiro
    "GIG": "RIO", "SDU": "RIO",
    # São Paulo
    "GRU": "SAO", "CGH": "SAO", "VCP": "SAO",
    # Milan
    "MXP": "MIL", "LIN": "MIL", "BGY": "MIL",
    # Rome
    "FCO": "ROM", "CIA": "ROM",
    # Stockholm
    "ARN": "STO", "BMA": "STO",
    # Moscow
    "SVO": "MOW", "DME": "MOW", "VKO": "MOW",
    # Istanbul
    "IST": "IST", "SAW": "IST",
    # Sydney
    "SYD": "SYD", "WSI": "SYD",
}

# ISO country -> WorldRegion matching WhatFliesWhere taxonomy
CARIBBEAN = {
    "AG", "AI", "AW", "BB", "BL", "BQ", "BS", "CU", "CW", "DM", "DO", "GD",
    "GP", "HT", "JM", "KN", "KY", "LC", "MF", "MQ", "MS", "PR", "SX", "TC",
    "TT", "VC", "VG", "VI", "BM",
}
MEX_CENTRAL = {"MX", "BZ", "CR", "GT", "HN", "NI", "PA", "SV"}
SOUTH_AMERICA = {"AR", "BO", "BR", "CL", "CO", "EC", "FK", "GF", "GY", "PE", "PY", "SR", "UY", "VE"}
MIDDLE_EAST = {"AE", "BH", "IL", "IQ", "IR", "JO", "KW", "LB", "OM", "PS", "QA", "SA", "SY", "YE"}
ASIA = {
    "AF", "AM", "AZ", "BD", "BN", "BT", "CN", "GE", "HK", "ID", "IN", "JP",
    "KG", "KH", "KP", "KR", "KZ", "LA", "LK", "MM", "MN", "MO", "MV", "MY",
    "NP", "PH", "PK", "SG", "TH", "TJ", "TL", "TM", "TW", "UZ", "VN",
}
OCEANIA = {"AS", "AU", "CK", "FJ", "FM", "GU", "KI", "MH", "MP", "NC", "NF", "NR", "NU", "NZ", "PF", "PG", "PW", "SB", "TK", "TO", "TV", "VU", "WF", "WS"}
EUROPE = {
    "AD", "AL", "AT", "AX", "BA", "BE", "BG", "BY", "CH", "CY", "CZ", "DE",
    "DK", "EE", "ES", "FI", "FO", "FR", "GB", "GG", "GI", "GR", "HR", "HU",
    "IE", "IM", "IS", "IT", "JE", "LI", "LT", "LU", "LV", "MC", "MD", "ME",
    "MK", "MT", "NL", "NO", "PL", "PT", "RO", "RS", "RU", "SE", "SI", "SK",
    "SM", "TR", "UA", "VA", "XK", "GL",
}


def get_region(iso: str, continent: str) -> str:
    if iso == "US":
        return "United States"
    if iso == "CA":
        return "Canada"
    if iso in CARIBBEAN:
        return "Caribbean"
    if iso in MEX_CENTRAL:
        return "Mexico and Central America"
    if iso in SOUTH_AMERICA:
        return "South America"
    if iso in MIDDLE_EAST:
        return "Middle East"
    if iso in ASIA:
        return "Asia"
    if iso in OCEANIA:
        return "Oceania"
    if iso in EUROPE:
        return "Europe"
    if continent == "AF":
        return "Africa"
    if continent == "EU":
        return "Europe"
    if continent == "AS":
        return "Asia"
    if continent == "OC":
        return "Oceania"
    if continent == "SA":
        return "South America"
    return "Caribbean"


def load_airports_metadata():
    countries = {}
    with open(RAW / "countries.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            countries[row["code"]] = row["name"]

    airports = {}
    # Prefer large/medium/small open airports when IATA codes clash
    type_rank = {
        "large_airport": 4,
        "medium_airport": 3,
        "small_airport": 2,
        "seaplane_base": 1,
        "closed": 0,
    }
    best_rank = {}

    with open(RAW / "airports.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            iata = (row.get("iata_code") or "").strip().upper()
            if len(iata) != 3 or not iata.isalpha():
                continue
            rank = type_rank.get(row.get("type", ""), 0)
            if iata in best_rank and rank <= best_rank[iata]:
                continue
            try:
                lat = float(row["latitude_deg"])
                lon = float(row["longitude_deg"])
            except (ValueError, KeyError):
                continue
            iso = (row.get("iso_country") or "").strip().upper()
            continent = (row.get("continent") or "").strip().upper()
            name = (row.get("name") or iata).strip()
            city = (row.get("municipality") or name).strip()
            country = countries.get(iso, iso)
            airports[iata] = {
                "code": iata,
                "name": name,
                "city": city,
                "country": country,
                "region": get_region(iso, continent),
                "lat": round(lat, 4),
                "lon": round(lon, 4),
            }
            if iata in CITY_CODE_MAP:
                airports[iata]["cityCode"] = CITY_CODE_MAP[iata]
            best_rank[iata] = rank

    # Fallback overrides for brand-new 2025/2026 airports if missing in CSV
    overrides = {
        "WSI": {"code": "WSI", "name": "Western Sydney International Airport", "city": "Sydney", "country": "Australia", "region": "Oceania", "lat": -33.8936, "lon": 150.7089, "cityCode": "SYD"},
        "KTI": {"code": "KTI", "name": "Techo International Airport", "city": "Phnom Penh", "country": "Cambodia", "region": "Asia", "lat": 11.3519, "lon": 104.9347},
        "SAI": {"code": "SAI", "name": "Siem Reap–Angkor International Airport", "city": "Siem Reap", "country": "Cambodia", "region": "Asia", "lat": 13.3688, "lon": 104.2225},
        "NBJ": {"code": "NBJ", "name": "Dr. António Agostinho Neto International Airport", "city": "Luanda", "country": "Angola", "region": "Africa", "lat": -9.0512, "lon": 13.5048},
        "NLU": {"code": "NLU", "name": "Felipe Ángeles International Airport", "city": "Mexico City", "country": "Mexico", "region": "Mexico and Central America", "lat": 19.7408, "lon": -99.0136, "cityCode": "MEX"},
        "TFU": {"code": "TFU", "name": "Chengdu Tianfu International Airport", "city": "Chengdu", "country": "China", "region": "Asia", "lat": 30.3125, "lon": 104.4413},
        "PKX": {"code": "PKX", "name": "Beijing Daxing International Airport", "city": "Beijing", "country": "China", "region": "Asia", "lat": 39.5098, "lon": 116.4105, "cityCode": "BJS"},
        "DSS": {"code": "DSS", "name": "Blaise Diagne International Airport", "city": "Dakar", "country": "Senegal", "region": "Africa", "lat": 14.6700, "lon": -17.0733},
        "DJT": {"code": "DJT", "name": "Palm Beach International Airport (formerly PBI)", "city": "West Palm Beach", "country": "United States", "region": "United States", "lat": 26.6832, "lon": -80.0956, "cityCode": "MIA"},
    }
    for code, meta in overrides.items():
        if code not in airports:
            airports[code] = meta

    return airports


DEST_ITEM_RE = re.compile(
    r"^(.*?)\(([A-Z]{3})\)\s*(?:(\d+)(?:\s*to\s*\d+)?\s*a\s*week)?(?:,\s*(.+))?$"
)


def parse_file(airline: str, path: pathlib.Path, city_fallbacks: dict):
    edges = []
    if not path.exists():
        return edges
    text = path.read_text(encoding="utf-8")
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line.startswith("From "):
            continue
        m_from = re.match(r"^From\s+(.+?)\s*\(([A-Z]{3})\):\s*(.+)$", line)
        if not m_from:
            continue
        orig_city, orig_code, rest = m_from.groups()
        city_fallbacks.setdefault(orig_code, orig_city.strip())
        rest = rest.rstrip(".")
        for chunk in rest.split(";"):
            item = chunk.strip()
            if not item:
                continue
            m = DEST_ITEM_RE.match(item)
            if not m:
                # Try matching last (XXX) cleanly
                m2 = re.search(r"\(([A-Z]{3})\)", item)
                if not m2:
                    continue
                dest_code = m2.group(1)
                freq = None
                mf = re.search(r"(\d+)\s*a\s*week", item)
                if mf:
                    freq = int(mf.group(1))
                season = None
                ms = re.search(r",\s*((?:from|until|resumes).+)$", item)
                if ms:
                    season = ms.group(1).strip()
            else:
                dest_city, dest_code, freq_str, season = m.groups()
                city_fallbacks.setdefault(dest_code, dest_city.strip())
                freq = int(freq_str) if freq_str else None
                season = season.strip() if season else None

            if dest_code == orig_code:
                continue
            edge = {"from": orig_code, "to": dest_code, "airline": airline}
            if freq is not None:
                edge["freqPerWeek"] = freq
            if season:
                edge["seasonNote"] = season
            edges.append(edge)
    return edges


def main():
    airports_all = load_airports_metadata()
    city_fallbacks = {}
    edge_map = {}  # (airline, from, to) -> edge dict

    def add_edge(e, is_inferred=False):
        key = (e["airline"], e["from"], e["to"])
        if key not in edge_map:
            edge_map[key] = e
        elif not is_inferred:
            # Prefer explicit over inferred, keep richer info
            cur = edge_map[key]
            if e.get("freqPerWeek") and not cur.get("freqPerWeek"):
                cur["freqPerWeek"] = e["freqPerWeek"]
            if e.get("seasonNote") and not cur.get("seasonNote"):
                cur["seasonNote"] = e["seasonNote"]

    for code in AIRLINES:
        for e in parse_file(code, RAW / f"{code}.txt", city_fallbacks):
            add_edge(e)

    # Extra hub files for mega-carriers (DL_extra.txt, AC_extra.txt, etc.)
    for extra in sorted(RAW.glob("*_extra.txt")):
        al = extra.name.split("_")[0]
        if al in AIRLINES:
            for e in parse_file(al, extra, city_fallbacks):
                add_edge(e)

    # Bidirectional completion ONLY for the 4 truncated >400-route mega-carriers
    # so spoke->hub returns work accurately even if the spoke wasn't in the top-400 cut.
    # Skip routes confirmed to be currently published one-way only on WhatFliesWhere.
    partial_airlines = {"DL", "AC", "BA", "B6"}
    confirmed_one_way = {
        ("B6", "ILM", "BOS"),
        ("B6", "SEA", "BOS"),
    }
    snapshot = list(edge_map.values())
    inferred_count = 0
    for e in snapshot:
        if e["airline"] not in partial_airlines:
            continue
        if (e["airline"], e["from"], e["to"]) in confirmed_one_way:
            continue
        rev_key = (e["airline"], e["to"], e["from"])
        if rev_key not in edge_map:
            rev = {
                "from": e["to"],
                "to": e["from"],
                "airline": e["airline"],
            }
            if e.get("freqPerWeek"):
                rev["freqPerWeek"] = e["freqPerWeek"]
            if e.get("seasonNote"):
                rev["seasonNote"] = e["seasonNote"]
            edge_map[rev_key] = rev
            inferred_count += 1

    used_codes = set()
    final_edges = []
    for e in edge_map.values():
        if e["from"] not in airports_all or e["to"] not in airports_all:
            continue
        used_codes.add(e["from"])
        used_codes.add(e["to"])
        final_edges.append(e)

    # Sort deterministically
    final_edges.sort(key=lambda x: (x["airline"], x["from"], x["to"]))
    used_airports = {c: airports_all[c] for c in sorted(used_codes)}

    # Clean up OurAirports city names with WhatFliesWhere cleaner names if empty
    for c, ap in used_airports.items():
        if not ap.get("city") and c in city_fallbacks:
            ap["city"] = city_fallbacks[c]

    by_al = defaultdict(int)
    for e in final_edges:
        by_al[e["airline"]] += 1

    print(f"Total airports: {len(used_airports)}")
    print(f"Total directed route edges: {len(final_edges)} (incl. {inferred_count} symmetric returns on mega-carriers)")
    missing_from_csv = sorted({e["from"] for e in edge_map.values()} | {e["to"] for e in edge_map.values()} - set(airports_all.keys()))
    missing_from_csv = [c for c in missing_from_csv if c not in airports_all]
    if missing_from_csv:
        print(f"Missing airport coords ({len(missing_from_csv)}): {missing_from_csv}")
    for al in AIRLINES:
        print(f"  {al}: {by_al[al]} routes")

    # Emit compact airports.ts
    with open(OUT / "airports.ts", "w", encoding="utf-8") as f:
        f.write("import type { AirportMeta } from '../types';\n\n")
        f.write("// Generated from OurAirports metadata filtered to active Amex transfer partner airports.\n")
        f.write("export const AIRPORTS: Record<string, AirportMeta> = ")
        f.write(json.dumps(used_airports, ensure_ascii=False, separators=(",", ":")))
        f.write(";\n")

    # Emit compact routes.ts using compact tuple encoding to keep JS bundle ultra-fast & tiny
    tuples = []
    for e in final_edges:
        if e.get("seasonNote"):
            tuples.append([e["from"], e["to"], e["airline"], e.get("freqPerWeek", 0), e["seasonNote"]])
        elif e.get("freqPerWeek"):
            tuples.append([e["from"], e["to"], e["airline"], e["freqPerWeek"]])
        else:
            tuples.append([e["from"], e["to"], e["airline"]])

    with open(OUT / "routes.ts", "w", encoding="utf-8") as f:
        f.write("import type { RouteEdge } from '../types';\n\n")
        f.write("// Compiled from WhatFliesWhere MCP schedules (as of Dec 20, 2026).\n")
        f.write("// Tuple format: [from, to, airline, freqPerWeek?, seasonNote?]\n")
        f.write("type RawRoute = [string, string, string, number?, string?];\n\n")
        f.write("const RAW_ROUTES: RawRoute[] = ")
        f.write(json.dumps(tuples, ensure_ascii=False, separators=(",", ":")))
        f.write(";\n\n")
        f.write("export const ROUTES: RouteEdge[] = RAW_ROUTES.map(([from, to, airline, freq, season]) => ({\n")
        f.write("  from,\n")
        f.write("  to,\n")
        f.write("  airline,\n")
        f.write("  ...(freq ? { freqPerWeek: freq } : {}),\n")
        f.write("  ...(season ? { seasonNote: season } : {}),\n")
        f.write("}));\n")


if __name__ == "__main__":
    main()
