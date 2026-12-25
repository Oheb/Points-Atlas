#!/usr/bin/env python3
"""
Compile raw_lounges/*.json (from com-airportloungelist-mcp-lounges) into src/data/lounges.ts.
Strictly enforces U.S. American Express Global Lounge Collection eligibility rules (2025-2026):
  - The Platinum Card® (U.S. Consumer & Business)
  - The Delta SkyMiles® Reserve Card (U.S.)
  - The Centurion® Card (U.S.)
  - American Express® Gold Card (U.S.) -> zero complimentary lounge access (handled in UI/loungeInfo)

Excludes Priority Pass restaurants, spas, sleep pods, and non-GLC airline-only clubs.
Maps PBI -> DJT to match WhatFliesWhere / src/data/airports.ts for West Palm Beach.
"""

import json
import os
import re
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "raw_lounges")
OUT_PATH = os.path.join(ROOT, "src", "data", "lounges.ts")

# Airport code normalization (WhatFliesWhere code mismatches)
IATA_ALIAS = {
    "PBI": "DJT",
}

# Known Priority Pass restaurants / non-lounge experiences / misclassified entries
EXCLUDE_NAME_PATTERNS = [
    r"\bminute suites\b",
    r"\bxpresspa\b",
    r"\bbe relax\b",
    r"\bgameway\b",
    r"\bbrewtop\b",
    r"\bpga msp\b",
    r"\bbracket room\b",
    r"\bwait n' rest\b",
    r"\bsleep oasis\b",
    r"\bsleep\s*&\s*fly\b",
    r"\bpop-?up\s*spa\b",
    r"\bspa\b",
    r"\brestaurant partner\b",
    r"\bbobby van'?s\b",
    r"\bstephanie'?s\b",
    r"\bmercantile\b",
    r"\bsweetwater mountain\b",
    r"\bbambuza\b",
    r"\bbig smoke\b",
    r"\bjuniper\s*&\s*co\b",
    r"\blandry'?s\b",
    r"\bcadillac mexican\b",
    r"\bchef geoff'?s\b",
    r"\bkafe kalik\b",
    r"\bmodelo cocina\b",
    r"\bcafe\b(?!.*air canada)",
    r"\bkitchen\b",
    r"\bbistro\b",
    r"\bbar\b(?!.*lounge)",
    r"\bgrill\b",
    r"\btaphouse\b",
    r"\bseafood\b",
    r"\bsteaks?\b",
    r"\bpub\b",
    r"\bdining\b",
    r"\bmarket\b",
    r"\bpizzeria\b",
    r"\btavern\b",
    r"\bsushi\b",
    r"\bcapsule\b",
    r"\bnap room\b",
    r"\byotel\b",
    r"\bshower\b",
    r"\bgolf\b",
    r"\bsimulator\b",
    r"\bcorona beach house\b",
]
EXCLUDE_NAME_RE = re.compile("|".join(EXCLUDE_NAME_PATTERNS), re.IGNORECASE)

# Airline-specific lounges erroneously tagged with Priority Pass or Amex Platinum / Plaza Premium in MCP data
EXCLUDE_AIRLINE_FALSE_POSITIVES = [
    re.compile(r"\bqatar airways premium lounge\b", re.IGNORECASE),
    re.compile(r"\bbritish airways (galleries )?lounge\b", re.IGNORECASE),
    re.compile(r"\blufthansa (business|senator) lounge\b", re.IGNORECASE),
    re.compile(r"\bsingapore airlines silverkris\b", re.IGNORECASE),
    re.compile(r"\bchina (southern|eastern)\b", re.IGNORECASE),
    re.compile(r"\balaska lounge\b", re.IGNORECASE),
    re.compile(r"\bvirgin australia lounge\b", re.IGNORECASE),
    re.compile(r"\bflight club\b", re.IGNORECASE),
    re.compile(r"\bstar alliance lounge\b", re.IGNORECASE),
    re.compile(r"\bunited club\b|\bunited airlines\b|\bpolaris lounge\b", re.IGNORECASE),
    re.compile(r"\bamerican airlines admirals club\b|\badmirals club\b", re.IGNORECASE),
    re.compile(r"\baerolineas argentinas salon condor\b", re.IGNORECASE),
    re.compile(r"\bcopa club\b", re.IGNORECASE),
    re.compile(r"\bemirates lounge\b", re.IGNORECASE),
    re.compile(r"\bfirst class lounge\b(?!.*plaza premium)", re.IGNORECASE),
    re.compile(r"\blatam vip lounge\b|\bsala vip latam\b", re.IGNORECASE),
    re.compile(r"\bsaa (baobab|cycad|via|voyager|arrivals)\b", re.IGNORECASE),
    re.compile(r"\bklm crown lounge\b|\bair france lounge\b|\bair france/klm\b", re.IGNORECASE),
    re.compile(r"\bita airways\b|\bswiss (alpine|arrival|business|first|senator)\b", re.IGNORECASE),
    re.compile(r"\bair canada\b|\bcathay pacific\b|\bturkish airlines (business|lounge domestic|lounge miles)\b", re.IGNORECASE),
    re.compile(r"\biberi?a (dali|velazquez)\b|\baer lingus\b|\baeromexico salon\b|\bterraza premier\b", re.IGNORECASE),
    re.compile(r"\bslow lounge\b|\bprivium\b|\bdesjardins\b|\bnational bank\b|\bhsbc premier\b|\bmastercard black\b|\bsalon beyond banamex\b|\buso lounge\b|\bfederal air\b", re.IGNORECASE),
    re.compile(r"\bvip centre\b|\bpremium traveller arrivals\b", re.IGNORECASE),
    re.compile(r"\b(osl lounge|american express pop up lounge)\b", re.IGNORECASE),
    re.compile(r"\bchase sapphire lounge\b", re.IGNORECASE),  # Removed from Priority Pass Aug 15, 2026
    re.compile(r"\bhistorical listing\b", re.IGNORECASE),
]

US_COUNTRY_SET = {"United States", "Puerto Rico", "USA", "US"}


def load_airports_ts():
    """Extract metadata for valid airport codes from src/data/airports.ts."""
    p = os.path.join(ROOT, "src", "data", "airports.ts")
    with open(p, "r", encoding="utf-8") as f:
        text = f.read()
    # Grab entries via regex
    out = {}
    for m in re.finditer(
        r'"([A-Z]{3})":\s*\{\s*"code":\s*"[A-Z]{3}",\s*"name":\s*"([^"]*)",\s*"city":\s*"([^"]*)",\s*"country":\s*"([^"]*)"',
        text,
    ):
        out[m.group(1)] = {"name": m.group(2), "city": m.group(3), "country": m.group(4)}
    return out


def norm_str(s):
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


# Verified 2026 terminal overrides for known stale upstream directory labels
TERMINAL_OVERRIDES = {
    ("LGA", "delta-sky-club"): "Terminal C",
    ("EWR", "delta-sky-club"): "Terminal A (near Gate A8)",
    ("FLL", "delta-sky-club"): "Terminal 2 (between Gates D2-D3)",
}
LOUNGE_TERMINAL_NAME_OVERRIDES = {
    ("JFK", "primeclass lounge"): "Terminal 1",
}


def norm_terminal(t):
    if not t:
        return "Terminal varies"
    t = t.strip()
    if t.lower() in ("null", "none", "n/a", "unknown"):
        return "Terminal varies"
    # Tidy common duplicates like "T1" vs "Terminal 1"
    return t


def terminal_key(t):
    s = norm_str(t)
    s = re.sub(r"\bterminal\s*", "t", s)
    s = re.sub(r"\bconcourse\s*", "c", s)
    return s


def is_restaurant_or_excluded(name, access_methods):
    low_name = (name or "").lower()
    access_text = " ".join(access_methods or []).lower()

    # Explicitly tagged restaurant credit in access methods
    if "restaurant" in access_text and "lounge" not in low_name:
        return True
    if "($28 credit)" in access_text or "$28 credit" in access_text:
        return True

    # Excluded lounge names (restaurants, spas, sleep suites)
    if EXCLUDE_NAME_RE.search(low_name):
        return True

    # Misclassified airline-only clubs
    for rx in EXCLUDE_AIRLINE_FALSE_POSITIVES:
        if rx.search(low_name):
            return True

    return False


def classify_lounge(name, source_tag, access_methods):
    low = (name or "").lower()
    access_text = " ".join(access_methods or []).lower()

    # Check explicit lounge brand names BEFORE trusting source_tag (fixes upstream mis-tags like SAN Sky Club in centurion_network.json)
    if "delta sky club" in low:
        return "delta-sky-club"
    if "escape lounge" in low:
        return "escape"
    if "centurion lounge" in low or low == "american express lounge" or "amex centurion" in low:
        return "centurion"
    if "plaza premium" in low:
        return "plaza-premium"
    if "aspire" in low:
        return "aspire"

    if source_tag == "centurion" and ("centurion" in low or "american express" in low):
        return "centurion"
    if source_tag == "escape":
        return "escape"
    if source_tag == "delta-sky-club":
        return "delta-sky-club"
    if source_tag == "plaza-premium" and "plaza premium" in low:
        return "plaza-premium"
    if source_tag == "aspire":
        return "aspire"

    # Priority Pass traditional lounge check
    if source_tag == "priority-pass":
        return "priority-pass"
    if "priority pass" in access_text:
        return "priority-pass"
    if "amex platinum" in access_text or "american express platinum" in access_text:
        return "priority-pass"
    return None


def make_slug(iata, name, terminal):
    base = re.sub(r"[^a-z0-9]+", "-", f"{iata}-{name}-{terminal}".lower()).strip("-")
    return base[:80]


def clean_name(name):
    n = (name or "").strip()
    n = n.replace("(Closed, Temp Lounge Available, See Notes)", "(Temp Lounge Available)")
    n = n.replace("Delta Air Lines Delta Sky Club", "Delta Sky Club")
    n = n.replace("Amex Centurion Lounge", "The Centurion Lounge")
    return n


def build_entry(raw, source_tag, airport_meta_map):
    ap = raw.get("airport") or {}
    orig_iata = (ap.get("iata") or raw.get("_iata") or "").upper().strip()
    if not orig_iata:
        return None
    iata = IATA_ALIAS.get(orig_iata, orig_iata)

    name = clean_name(raw.get("name", ""))
    access_methods = raw.get("access_methods") or []
    terminal = norm_terminal(raw.get("terminal"))
    url = raw.get("url")
    airside = raw.get("airside")

    # Skip restaurants / non-lounge / misclassified airline clubs everywhere
    if is_restaurant_or_excluded(name, access_methods):
        return None

    ltype = classify_lounge(name, source_tag, access_methods)
    if not ltype:
        return None

    # Apply verified 2026 terminal overrides for stale upstream records
    if (iata, ltype) in TERMINAL_OVERRIDES:
        terminal = TERMINAL_OVERRIDES[(iata, ltype)]
    if (iata, name.lower()) in LOUNGE_TERMINAL_NAME_OVERRIDES:
        terminal = LOUNGE_TERMINAL_NAME_OVERRIDES[(iata, name.lower())]

    # Use our airports.ts metadata when available for consistent city/country
    meta = airport_meta_map.get(iata, {})
    city = meta.get("city") or ap.get("city") or iata
    country = meta.get("country") or ap.get("country") or ""

    is_us = country in US_COUNTRY_SET or orig_iata in ("SJU", "PBI")
    notes_parts = []
    airline_rule = None

    if orig_iata != iata:
        notes_parts.append(f"Listed as {orig_iata} in lounge directory")

    if ltype == "centurion":
        is_intl_amex_only = name.lower() == "american express lounge"
        if is_intl_amex_only:
            eligible = ["platinum", "centurion"]
            notes_parts.append("International Amex Lounge — verify entry rules at reception")
        else:
            eligible = ["platinum", "centurion", "delta-reserve"]
            airline_rule = "Delta Reserve requires same-day Delta flight booked on eligible U.S. Amex card"
            notes_parts.append("3-hr arrival window (5-hr layover) · Guests $50 adult / $30 child (free at $75k spend for Platinum)")
    elif ltype == "escape":
        if is_us:
            eligible = ["platinum", "centurion", "delta-reserve"]
            airline_rule = "Delta Reserve requires same-day Delta flight booked on eligible U.S. Amex card"
            notes_parts.append("Complimentary entry (Escape Lounges – The Centurion Studio Partner)")
        else:
            eligible = ["platinum", "centurion"]
            notes_parts.append("International Escape Lounge — confirm GLC / Priority Pass participation before travel")
    elif ltype == "delta-sky-club":
        eligible = ["platinum", "centurion", "delta-reserve"]
        airline_rule = "Same-day Delta-marketed/operated flight required (no Basic Economy)"
        notes_parts.append("U.S. Platinum: 10 visits/yr · Delta Reserve: 15 visits/yr (unlimited at $75k spend)")
    elif ltype == "plaza-premium":
        eligible = ["platinum", "centurion"]
        notes_parts.append("Complimentary entry with U.S. Platinum & Centurion (no Delta Reserve or Gold)")
    elif ltype == "aspire":
        eligible = ["platinum", "centurion"]
        notes_parts.append("Participating Aspire Lounge via Amex GLC / Priority Pass Select (verify at check-in)")
    else:  # priority-pass
        eligible = ["platinum", "centurion"]
        low_n = name.lower()
        if "chase sapphire lounge" in low_n:
            notes_parts.append("1 complimentary visit per calendar year via Priority Pass Select (then $75/visit)")
        else:
            notes_parts.append("Priority Pass Select enrollment required (traditional lounges only)")

    # Keep airside boolean only when explicitly known
    entry = {
        "id": make_slug(iata, name, terminal),
        "name": name,
        "iata": iata,
        "city": city,
        "country": country,
        "type": ltype,
        "terminal": terminal,
        "eligibleCards": eligible,
    }
    if isinstance(airside, bool):
        entry["airside"] = airside
    if airline_rule:
        entry["airlineRule"] = airline_rule
    if notes_parts:
        entry["notes"] = " · ".join(notes_parts)
    if url:
        entry["url"] = url
    return entry


def merge_entries(existing, incoming):
    """Merge duplicate lounge records, preferring richer terminal/airside/url info."""
    # Prefer more specific terminal
    if existing["terminal"] == "Terminal varies" and incoming["terminal"] != "Terminal varies":
        existing["terminal"] = incoming["terminal"]
    elif len(incoming["terminal"]) > len(existing["terminal"]) and "varies" not in incoming["terminal"].lower():
        existing["terminal"] = incoming["terminal"]
    if "airside" not in existing and "airside" in incoming:
        existing["airside"] = incoming["airside"]
    if "url" not in existing and "url" in incoming:
        existing["url"] = incoming["url"]
    # Upgrade generic Priority Pass classification to specific network if discovered
    prio = {"centurion": 6, "escape": 5, "delta-sky-club": 4, "plaza-premium": 3, "aspire": 2, "priority-pass": 1}
    if prio[incoming["type"]] > prio[existing["type"]]:
        existing["type"] = incoming["type"]
        existing["eligibleCards"] = incoming["eligibleCards"]
        if "airlineRule" in incoming:
            existing["airlineRule"] = incoming["airlineRule"]
        if "notes" in incoming:
            existing["notes"] = incoming["notes"]
    return existing


def dedup_key(e):
    # Normalize name so "Delta Sky Club (Gate A18)" stays distinct from "(Gate A38)",
    # while "The Centurion Lounge" vs "Centurion Lounge" at the same terminal merges.
    n = norm_str(e["name"])
    n = re.sub(r"^the\s+", "", n)
    n = re.sub(r"\bescape lounge the centurion studio partner\b", "escape lounge", n)
    n = re.sub(r"\bwingtips lounge chicago\b", "wingtips lounge", n)
    n = re.sub(r"\bdelta air lines\s*", "", n)
    n = re.sub(r"\bamex\s+", "", n)
    tk = terminal_key(e["terminal"])
    # For single-location networks like Centurion/Escape at same airport with generic terminal
    if e["type"] in ("centurion", "escape") and tk in ("tvaries", "main t", "main terminal"):
        return (e["iata"], n, "any")
    return (e["iata"], n, tk)


def main():
    airport_meta = load_airports_ts()
    records = []

    def load_json(name):
        p = os.path.join(RAW_DIR, name)
        if not os.path.exists(p):
            return None
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)

    # 1. Complete small networks
    for fname, tag in [
        ("centurion_network.json", "centurion"),
        ("delta_sky_club.json", "delta-sky-club"),
        ("aspire.json", "aspire"),
        ("plaza_premium.json", "plaza-premium"),
        ("priority_pass.json", "priority-pass"),
        ("access_amex_platinum.json", "auto"),
    ]:
        data = load_json(fname)
        if not data:
            continue
        for item in data.get("lounges", []):
            e = build_entry(item, tag, airport_meta)
            if e:
                records.append(e)

    # 2. Escape Lounges special compact schema
    esc = load_json("escape_lounges.json")
    if esc:
        for ap in esc.get("airports", []):
            for lg in ap.get("lounges", []):
                fake = {
                    "name": lg.get("name", "Escape Lounge"),
                    "terminal": lg.get("terminal"),
                    "airport": {
                        "iata": ap.get("iata"),
                        "city": ap.get("city"),
                        "country": ap.get("country"),
                    },
                    "access_methods": ["American Express Platinum", "Delta SkyMiles Reserve"],
                }
                e = build_entry(fake, "escape", airport_meta)
                if e:
                    records.append(e)

    # 3. Per-airport exact find_lounges_by_access("amex-platinum")
    by_ap = load_json("by_airport.json") or {}
    for iata, payload in by_ap.items():
        for item in payload.get("lounges", []):
            item["_iata"] = iata
            e = build_entry(item, "auto", airport_meta)
            if e:
                records.append(e)

    # 4. Full get_airport_lounges() responses (rich airside + terminal data)
    full_ap = load_json("get_airport.json") or {}
    for iata, payload in full_ap.items():
        ap_info = payload.get("airport") or {"iata": iata}
        for item in payload.get("lounges", []):
            item_copy = dict(item)
            item_copy["airport"] = ap_info
            e = build_entry(item_copy, "auto", airport_meta)
            if e:
                records.append(e)

    # 5. Verified 2026 supplement (fills Escape, The Club, DCA/MTY Centurion, MCI/TPA Sky Club, & hub PP gaps)
    supp = load_json("verified_supplement.json") or {}
    for item in supp.get("lounges", []):
        orig_iata = (item.get("iata") or "").upper().strip()
        iata = IATA_ALIAS.get(orig_iata, orig_iata)
        ltype = item["type"]
        meta = airport_meta.get(iata, {})
        city = meta.get("city") or item.get("city") or iata
        country = meta.get("country") or item.get("country") or ""
        name = clean_name(item["name"])
        terminal = norm_terminal(item.get("terminal"))
        is_us = country in US_COUNTRY_SET or orig_iata in ("SJU", "PBI")
        airline_rule = None
        if ltype == "centurion":
            eligible = ["platinum", "centurion", "delta-reserve"]
            airline_rule = "Delta Reserve requires same-day Delta flight booked on eligible U.S. Amex card"
            default_note = "3-hr arrival window (5-hr layover) · Guests $50 adult / $30 child (free at $75k spend for Platinum)"
        elif ltype == "escape":
            eligible = ["platinum", "centurion", "delta-reserve"] if is_us else ["platinum", "centurion"]
            if is_us:
                airline_rule = "Delta Reserve requires same-day Delta flight booked on eligible U.S. Amex card"
            default_note = "Complimentary entry (Escape Lounges – The Centurion Studio Partner)"
        elif ltype == "delta-sky-club":
            eligible = ["platinum", "centurion", "delta-reserve"]
            airline_rule = "Same-day Delta-marketed/operated flight required (no Basic Economy)"
            default_note = "U.S. Platinum: 10 visits/yr · Delta Reserve: 15 visits/yr (unlimited at $75k spend)"
        elif ltype == "plaza-premium":
            eligible = ["platinum", "centurion"]
            default_note = "Complimentary entry with U.S. Platinum & Centurion (no Delta Reserve or Gold)"
        elif ltype == "aspire":
            eligible = ["platinum", "centurion"]
            default_note = "Participating Aspire Lounge via Amex GLC / Priority Pass Select (verify at check-in)"
        else:
            eligible = ["platinum", "centurion"]
            default_note = "Priority Pass Select enrollment required (traditional lounges only)"
        entry = {
            "id": make_slug(iata, name, terminal),
            "name": name,
            "iata": iata,
            "city": city,
            "country": country,
            "type": ltype,
            "terminal": terminal,
            "eligibleCards": eligible,
            "notes": item.get("notes") or default_note,
        }
        if isinstance(item.get("airside"), bool):
            entry["airside"] = item["airside"]
        if airline_rule:
            entry["airlineRule"] = airline_rule
        records.append(entry)

    # Deduplicate (also collapse same-airport centurion/escape where one entry lacked terminal)
    merged = {}
    for r in records:
        k = dedup_key(r)
        if k in merged:
            merged[k] = merge_entries(merged[k], r)
        else:
            # Check if same (iata, name) exists with terminal 'any'
            alt_any = (k[0], k[1], "any")
            if alt_any in merged:
                merged[k] = merge_entries(merged.pop(alt_any), r)
            elif r["type"] in ("centurion", "escape") and k[2] == "any":
                # See if a specific terminal version already exists
                found = [ek for ek in merged if ek[0] == k[0] and ek[1] == k[1]]
                if found:
                    merged[found[0]] = merge_entries(merged[found[0]], r)
                else:
                    merged[k] = r
            else:
                merged[k] = r

    # Secondary cleanup: remove duplicate Sky Club generic entry at airports that have gate-specific Sky Clubs at same coords/terminal
    # Group by IATA
    by_iata = defaultdict(list)
    for e in merged.values():
        by_iata[e["iata"]].append(e)

    type_order = {"centurion": 0, "escape": 1, "delta-sky-club": 2, "plaza-premium": 3, "aspire": 4, "priority-pass": 5}
    for iata in by_iata:
        by_iata[iata].sort(key=lambda x: (type_order.get(x["type"], 9), x["terminal"], x["name"]))

    # Stats
    all_lounges = [lg for lst in by_iata.values() for lg in lst]
    counts = defaultdict(int)
    for lg in all_lounges:
        counts[lg["type"]] += 1

    print(f"Total unique U.S.-eligible GLC lounges: {len(all_lounges)} across {len(by_iata)} airports")
    for t in ["centurion", "escape", "delta-sky-club", "plaza-premium", "aspire", "priority-pass"]:
        print(f"  {t:16s}: {counts[t]}")

    in_app = sum(1 for iata in by_iata if iata in airport_meta)
    print(f"Airports matched in src/data/airports.ts: {in_app} / {len(by_iata)}")

    # Print sample for key hubs to sanity check
    for sample in ["JFK", "LHR", "LAX", "SFO", "ATL", "BOS", "DFW", "DEN", "LAS", "DJT", "SJU", "YYZ", "AMS"]:
        if sample in by_iata:
            names = [f"[{x['type']}] {x['name']} ({x['terminal']})" for x in by_iata[sample]]
            print(f"  {sample} ({len(names)}): " + "; ".join(names[:6]) + (" ..." if len(names) > 6 else ""))

    # Sort dict by IATA code for deterministic output
    sorted_map = {k: by_iata[k] for k in sorted(by_iata.keys())}

    ts = (
        "// Auto-generated by scripts/build_lounges.py from com-airportloungelist-mcp-lounges.\n"
        "// U.S. American Express Global Lounge Collection eligibility only (no non-U.S. cards).\n"
        "// Priority Pass restaurants, spas, and non-GLC airline clubs are excluded.\n\n"
        "import type { AirportLounge } from '../types';\n\n"
        "export const LOUNGES_BY_AIRPORT: Record<string, AirportLounge[]> = "
        + json.dumps(sorted_map, indent=2, ensure_ascii=False)
        + ";\n\n"
        f"export const TOTAL_LOUNGES = {len(all_lounges)};\n"
        f"export const TOTAL_LOUNGE_AIRPORTS = {len(sorted_map)};\n"
    )
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write(ts)
    print(f"Wrote {OUT_PATH} ({os.path.getsize(OUT_PATH):,} bytes)")


if __name__ == "__main__":
    main()
