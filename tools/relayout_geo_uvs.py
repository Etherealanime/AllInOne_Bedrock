"""Repack box-UV rectangles for every rigged entity geometry so that:
  * no cube footprint overflows the texture canvas, and
  * no two cubes share the same texture region.

The v1.0.0 export had overlapping UVs (e.g. Statue of God body/head over the
throne, four limbs sharing one rectangle) and several footprints ran past the
declared 128x128 canvas.  Packing gives every cube a clean rectangle, which lets
``gen_hd_textures.py`` paint each bone accurately.  When the total area cannot
fit the original canvas (Antares dragon, Statue of God throne) the geometry is
upgraded to 256x256.

Run from repo root:  python tools/relayout_geo_uvs.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GEO_DIR = ROOT / "SoloLeveling_RP" / "models" / "entity"

# unused Blender showcase exports - left untouched, not referenced by any entity
SKIP = {"igris_blender.geo.json", "dungeon_gate_blender.geo.json", "kasaka_fang_blender.geo.json"}

PAD = 1


def footprint(cube):
    sx, sy, sz = cube["size"]
    return max(1, round(2 * (sx + sz))), max(1, round(sy + sz))


def pack(items, W, H):
    """Shelf-pack [(bone, cube, w, h)] into W x H. Returns assignments or None."""
    order = sorted(range(len(items)), key=lambda i: (-items[i][3], -items[i][2], i))
    placed = {}
    x = y = shelf_h = 0
    for idx in order:
        _, _, w, h = items[idx]
        if w > W:
            return None
        if x + w > W:
            x = 0
            y += shelf_h + PAD
            shelf_h = 0
        if y + h > H:
            return None
        placed[idx] = (x, y)
        x += w + PAD
        shelf_h = max(shelf_h, h)
    return placed


def relayout(path):
    doc = json.loads(path.read_text(encoding="utf-8"))
    changed = False
    notes = []
    for geo in doc["minecraft:geometry"]:
        desc = geo["description"]
        W, H = int(desc["texture_width"]), int(desc["texture_height"])
        entries = []
        for bone in geo["bones"]:
            for cube in bone.get("cubes", []):
                if not isinstance(cube.get("uv"), list):
                    continue
                w, h = footprint(cube)
                entries.append((bone["name"], cube, w, h))
        if not entries:
            continue

        before = [(e[1]["uv"][0], e[1]["uv"][1], e[2], e[3]) for e in entries]
        placed = pack(entries, W, H)
        if placed is None:
            W, H = 256, 256
            placed = pack(entries, W, H)
            if placed is None:
                raise RuntimeError(f"{path.name}: cannot pack {desc['identifier']} even at 256x256")
            desc["texture_width"], desc["texture_height"] = W, H
            notes.append(f"canvas -> {W}x{H}")
            changed = True
        for i, (_, cube, _, _) in enumerate(entries):
            nx, ny = placed[i]
            cube["uv"] = [nx, ny]
        after = [(e[1]["uv"][0], e[1]["uv"][1], e[2], e[3]) for e in entries]
        if before != after:
            changed = True
        # verify unique, in-bounds
        seen = set()
        for i, (_, _, w, h) in enumerate(entries):
            x0, y0 = after[i][0], after[i][1]
            assert 0 <= x0 and x0 + w <= W and 0 <= y0 and y0 + h <= H, (path.name, desc["identifier"], entries[i][0])
            for yy in range(y0, y0 + h):
                for xx in range(x0, x0 + w):
                    assert (xx, yy) not in seen, f"overlap in {path.name} at {xx},{yy}"
                    seen.add((xx, yy))
    if changed:
        path.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return changed, notes


def main():
    for path in sorted(GEO_DIR.glob("*.geo.json")):
        if path.name in SKIP:
            print(f"  skip {path.name} (unused showcase export)")
            continue
        changed, notes = relayout(path)
        doc = json.loads(path.read_text(encoding="utf-8"))
        desc = doc["minecraft:geometry"][0]["description"]
        print(f"  {path.name:34s} {desc['texture_width']}x{desc['texture_height']} changed={changed} {' '.join(notes)}")


if __name__ == "__main__":
    main()
