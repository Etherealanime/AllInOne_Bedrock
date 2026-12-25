"""Offline validator for the Pinterest reference pack (no network required).

Run from repo root:  python tools/validate_references.py
Checks:
  * assets/pinterest_refs/asset_map.json covers every SoloLeveling_RP visual asset
  * every mapped asset has explicit pin ID + URL + element taken
  * every stub has a reason + exact next Pinterest query
  * queries.json lists all 27 queries and selected pin IDs referenced by the map
  * sub-1 KB PNG flags match the actual PNG byte sizes
Exit code 0 on success, 1 on any error.
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RP = ROOT / "SoloLeveling_RP"
REFS = ROOT / "assets" / "pinterest_refs"


def expected_assets():
    assets = set()
    for p in (RP / "textures" / "items").glob("*.png"):
        assets.add(("item-icon", f"textures/items/{p.name}"))
    for p in (ROOT / "SoloLeveling_BP" / "entities").glob("*.json"):
        assets.add(("entity-texture", f"textures/entity/{p.stem}.png"))
    for p in (RP / "textures" / "ui").glob("*.png"):
        assets.add(("ui-texture", f"textures/ui/{p.name}"))
    for p in (RP / "textures" / "blocks").glob("*.png"):
        assets.add(("block-texture", f"textures/blocks/{p.name}"))
    for p in (RP / "fogs").glob("*.json"):
        assets.add(("fog-definition", f"fogs/{p.name}"))
    for p in (RP / "particles").glob("*.particle.json"):
        assets.add(("particle-definition", f"particles/{p.name}"))
    return assets


def png_meta(path):
    b = path.read_bytes()
    if len(b) < 24 or b[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"not a PNG: {path}")
    w, h = struct.unpack(">II", b[16:24])
    return w, h, len(b)


def main():
    errors = []
    try:
        amap = json.loads((REFS / "asset_map.json").read_text(encoding="utf-8"))
        qlog = json.loads((REFS / "queries.json").read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        print(f"ERROR cannot load reference JSON: {exc}")
        return 1

    queries = {q["slug"]: q for q in qlog.get("queries", [])}
    if len(queries) != 27:
        errors.append(f"queries.json has {len(queries)} queries, expected 27")
    if qlog.get("total_pins_indexed") != sum(q.get("pins_fetched", 0) for q in queries.values()):
        errors.append("queries.json total_pins_indexed does not match sum of pins_fetched")

    expected = expected_assets()
    seen = {}
    referenced_pins = set()
    mapped = stubs = sub1k = pin_refs = 0

    for entry in amap.get("assets", []):
        asset = entry.get("asset")
        if asset in seen:
            errors.append(f"duplicate asset entry: {asset}")
        seen[asset] = entry
        status = entry.get("status")
        if status not in ("mapped", "stub"):
            errors.append(f"{asset}: invalid status {status!r}")
        path = RP / asset
        if not path.exists():
            errors.append(f"{asset}: file missing at {path}")
            continue
        if entry.get("category") not in {c for c, _ in expected}:
            errors.append(f"{asset}: invalid category {entry.get('category')!r}")
        if path.suffix == ".png":
            try:
                w, h, size = png_meta(path)
            except ValueError as exc:
                errors.append(f"{asset}: {exc}")
                continue
            if entry.get("bytes") != size or entry.get("width") != w or entry.get("height") != h:
                errors.append(f"{asset}: cached PNG metadata is stale (actual {w}x{h}, {size} bytes)")
            if bool(entry.get("sub_1kb")) != (size < 1024):
                errors.append(f"{asset}: sub_1kb flag does not match actual size {size}")
            if size < 1024:
                sub1k += 1
        if status == "mapped":
            mapped += 1
            pins = entry.get("pins") or []
            if not pins:
                errors.append(f"{asset}: mapped but has no pins")
            for pin in pins:
                for key in ("query_slug", "query", "pin_number", "pin_id", "url", "element_taken"):
                    if not pin.get(key):
                        errors.append(f"{asset}: pin missing {key}")
                if not str(pin.get("url", "")).startswith("https://www.pinterest.com/pin/"):
                    errors.append(f"{asset}: bad pin URL {pin.get('url')!r}")
                slug = pin.get("query_slug")
                if slug not in queries:
                    errors.append(f"{asset}: pin references unknown query slug {slug!r}")
                elif not any(sp.get("pin_id") == pin.get("pin_id") for sp in queries[slug]["selected_pins"]):
                    errors.append(f"{asset}: pin {pin.get('pin_id')} not listed in queries.json selected_pins for {slug}")
                referenced_pins.add((slug, pin.get("pin_id")))
                pin_refs += 1
        else:
            stubs += 1
            if entry.get("pins"):
                errors.append(f"{asset}: stub should not carry mapped pins")
            if not entry.get("suggested_query"):
                errors.append(f"{asset}: stub missing suggested_query")
            if not entry.get("notes"):
                errors.append(f"{asset}: stub missing reason notes")

    exp_keys = {f"{c}|{a}" for c, a in expected}
    got_keys = {f"{e.get('category')}|{a}" for a, e in seen.items()}
    for missing in sorted(exp_keys - got_keys):
        errors.append(f"asset_map missing: {missing}")
    for extra in sorted(got_keys - exp_keys):
        errors.append(f"asset_map has unknown/extra asset: {extra}")

    for slug, q in queries.items():
        for sp in q.get("selected_pins", []):
            if (slug, sp.get("pin_id")) not in referenced_pins:
                errors.append(f"queries.json selected pin {slug} {sp.get('pin_id')} is not used by any asset")

    checklist = (REFS / "stub_checklist.md").read_text(encoding="utf-8")
    for entry in seen.values():
        if entry.get("status") == "stub":
            short = entry["asset"].replace("textures/items/", "items/").replace("textures/entity/", "entity/")
            if short not in checklist:
                errors.append(f"stub_checklist.md missing stub row for {short}")

    for err in errors:
        print(f"ERROR {err}")
    print(
        f"references: assets={len(seen)} mapped={mapped} stubs={stubs} pin_refs={pin_refs} "
        f"queries={len(queries)} sub_1kb={sub1k} errors={len(errors)}"
    )
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
