"""Generate HD textures for SoloLeveling_RP.

Replaces the v1.0.0 flat 3-7 colour stub PNGs (~340 B) with shaded textures
sized to each model's declared UV space:
  * 256x256 for Antares dragon + Statue of God (repacked UV atlases)
  * 128x128 for the other high-poly rigs (jinwoo, igris, beru, kasaka,
    architect, itarim_avatar + bosses that reuse them)
  * 64x64 for low-poly rigs (shadow_soldier_lowpoly, sung_jinah)
  * 128x128 weapon / utility item icons (was 32x32 stubs), supersampled 4x
  * custom UI panel/divider, gate barrier block texture, and PBR texture sets

Painting is bone-aware: the generator parses each .geo.json, reads the packed
box-UV footprint of every cube and paints panel shading, seams, trim and glow
accents per bone category (head/skin/hair, torso armour, wings, coils...).

Run from repo root:  python tools/relayout_geo_uvs.py && python tools/gen_hd_textures.py
"""
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
RP = ROOT / "SoloLeveling_RP"

HUD_PANEL = "textures/ui/sl_hud_panel"
HUD_DIVIDER = "textures/ui/sl_hud_divider"


def hx(s):
    s = s.lstrip("#")
    if len(s) == 8:
        return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4, 6))
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def shade(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c[:3])


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# entity stem -> palette dict
PALETTES = {
    "jinwoo":               dict(base="#14161f", dark="#050609", light="#2c3142", accent="#8b1c1c", glow="#00d9ff", skin="#f5e6d6", hair="#1a1a1a"),
    "igris":                dict(base="#5b6472", dark="#2d323d", light="#8b98ab", accent="#c22d2d", glow="#00d9ff", skin="#9aa7b8", hair="#c22d2d"),
    "kasaka":               dict(base="#16235a", dark="#0a1235", light="#2a7fff", accent="#4fe3ff", glow="#7b2cff", skin="#1e3d8f", hair="#0fffc4", scale=True),
    "beru":                 dict(base="#1a0f2e", dark="#08040f", light="#3d2566", accent="#7b2cff", glow="#b14cff", skin="#241040", hair="#0a0618"),
    "antares_ender_dragon": dict(base="#2a1214", dark="#0d0506", light="#7c1417", accent="#ff5a1e", glow="#ffb03a", skin="#4b0c0c", hair="#1c1a2e", scale=True),
    "architect":            dict(base="#d8d2c2", dark="#8a8474", light="#f2ecdc", accent="#b08a4a", glow="#00d9ff", skin="#e8e4d8", hair="#b08a4a"),
    "statue_of_god":        dict(base="#6b7280", dark="#3f454f", light="#9aa3b2", accent="#b08a4a", glow="#ff2a3a", skin="#7c8798", hair="#565e6b"),
    "itarim_avatar":        dict(base="#2a0a4a", dark="#10031f", light="#5b1ea8", accent="#7b2cff", glow="#00d9ff", skin="#3d1470", hair="#160a30"),
    "shadow_soldier":       dict(base="#151126", dark="#04040a", light="#332a55", accent="#7b2cff", glow="#7b2cff", skin="#0b0a14", hair="#04040a"),
    "sung_jinah":           dict(base="#1e2a4a", dark="#101831", light="#35497a", accent="#c03232", glow="#f5e6d6", skin="#f7e8da", hair="#2a1a12"),
    "baruka":               dict(base="#5b7ea6", dark="#27406b", light="#a9c9e8", accent="#dff2ff", glow="#6fb7ff", skin="#8fb4d9", hair="#dff2ff"),
    "tusk":                 dict(base="#3a2a5a", dark="#170f2b", light="#5b4390", accent="#c9973f", glow="#ff5a1e", skin="#4a7c3a", hair="#241040"),
    "baran":                dict(base="#c9cedb", dark="#7c8499", light="#eef2fa", accent="#b08a4a", glow="#00d9ff", skin="#aeb9c8", hair="#dbe4ee"),
    "cerberus":             dict(base="#241040", dark="#0d0618", light="#4b1a8a", accent="#8b1c1c", glow="#ff2a3a", skin="#33145c", hair="#12081f", scale=True),
    "rakan":                dict(base="#4a3320", dark="#241609", light="#7a5535", accent="#8b1c1c", glow="#ff5a1e", skin="#5c4028", hair="#170d05"),
    "sillad":               dict(base="#8fc3e8", dark="#3d6fb0", light="#dff2ff", accent="#ffffff", glow="#9adcff", skin="#b8ddf5", hair="#eaf7ff"),
    "thomas_andre":         dict(base="#33141c", dark="#14060a", light="#6b1f24", accent="#dbe4ee", glow="#ff5a1e", skin="#b08a6a", hair="#171a21"),
    "kang_taeshik":         dict(base="#2f3a26", dark="#141a0e", light="#4f613c", accent="#8b1c1c", glow="#e8c98a", skin="#e0bfa0", hair="#141414"),
    "goto_ryuji":           dict(base="#1c1a2e", dark="#0a0916", light="#4a4566", accent="#8b1c1c", glow="#dbe4ee", skin="#e8d0b8", hair="#c9cedb"),
    "cha_haein":            dict(base="#e8f0ff", dark="#aeb9c8", light="#ffffff", accent="#b08a4a", glow="#4fe3ff", skin="#f7e2cc", hair="#e8d28a"),
    "lee_joohee":           dict(base="#e8f2e8", dark="#9db8a2", light="#ffffff", accent="#4a9e5c", glow="#0fffc4", skin="#f7e8da", hair="#8a5aa8"),
    "song_chiyul":          dict(base="#2a4a4a", dark="#122222", light="#4f7a7a", accent="#e8c98a", glow="#f5e6d6", skin="#d9b48f", hair="#9aa0a8"),
    "yoo_jinho":            dict(base="#1e2a4a", dark="#0d1424", light="#35497a", accent="#c9973f", glow="#f5e6d6", skin="#f2ddc4", hair="#4a3320"),
    "woo_jinchul":          dict(base="#10121c", dark="#050609", light="#2c3142", accent="#8b1c1c", glow="#00d9ff", skin="#e0bfa0", hair="#0a0a0a"),
    "hwang_dongsoo":        dict(base="#4a2c1a", dark="#241408", light="#7a4a2c", accent="#c22d2d", glow="#e8c98a", skin="#b07a52", hair="#170d05"),
}

# client entity stem -> geo file whose UV footprints to paint for
GEO_FOR = {
    "antares_ender_dragon": "antares_ender_dragon", "architect": "architect",
    "baran": "architect", "beru": "beru", "cerberus": "kasaka",
    "igris": "igris", "itarim_avatar": "itarim_avatar", "kasaka": "kasaka",
    "rakan": "igris", "sillad": "architect", "statue_of_god": "statue_of_god",
    "thomas_andre": "igris", "jinwoo": "jinwoo", "sung_jinah": "sung_jinah",
}
DEFAULT_GEO = "shadow_soldier_lowpoly"


def geo_footprints(geo_stem):
    """Return (size, [(bone_name, x0, y0, x1, y1)], head_rect_or_None)."""
    p = RP / "models" / "entity" / f"{geo_stem}.geo.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    g = d["minecraft:geometry"][0]
    desc = g["description"]
    size = (desc["texture_width"], desc["texture_height"])
    rects = []
    head_rect = None
    for bone in g["bones"]:
        name = bone["name"]
        for cube in bone.get("cubes", []):
            uv = cube.get("uv")
            if not isinstance(uv, (list, tuple)):
                continue
            sx, sy, sz = cube["size"]
            w = max(1, round(2 * (sx + sz)))
            h = max(1, round(sy + sz))
            x0, y0 = int(uv[0]), int(uv[1])
            rects.append((name, x0, y0, x0 + w, y0 + h))
            if name.lower() == "head" and head_rect is None:
                head_rect = (x0, y0, x0 + w, y0 + h)
    return size, rects, head_rect


def bone_color(bone_name, pal):
    b = bone_name.lower()
    if "head" in b or "jaw" in b or "neck" in b:
        return hx(pal["skin"])
    if "wing" in b:
        return mix(hx(pal["dark"]), hx(pal["accent"]), 0.35)
    if "tail" in b or "coil" in b or "spine" in b:
        return mix(hx(pal["base"]), hx(pal["dark"]), 0.3)
    if "leg" in b:
        return mix(hx(pal["base"]), hx(pal["dark"]), 0.45)
    if "arm" in b:
        return mix(hx(pal["base"]), hx(pal["light"]), 0.25)
    if "cape" in b or "coat" in b or "cloak" in b or "plume" in b or "halo" in b or "crown" in b or "hood" in b:
        if "plume" in b or "coat" in b:
            return hx(pal["accent"])
        if "halo" in b or "crown" in b:
            return hx(pal["accent"])
        return hx(pal["dark"])
    if "hair" in b:
        return hx(pal["hair"])
    if "throne" in b:
        return mix(hx(pal["dark"]), hx(pal["light"]), 0.25)
    return hx(pal["base"])


# texture stems that are generated by the template-driven art pipeline
# (ec_art.py / ec_chars.py / ec_monsters.py) in addition to PALETTES keys
SHADOW_STEMS = ["shadow_igris", "shadow_beru", "shadow_tusk"]


def paint_entity(stem):
    """Paint a face-mapped pixel-art entity texture via the ec_art pipeline."""
    import sys
    here = str(Path(__file__).resolve().parent)
    if here not in sys.path:
        sys.path.insert(0, here)
    import ec_art
    import ec_chars  # noqa: F401  (registers humanoid + character painters)

    geo_stem = GEO_FOR.get(stem, DEFAULT_GEO)
    geo = ec_art.load_geo(geo_stem)
    W = geo["description"]["texture_width"]
    H = geo["description"]["texture_height"]
    cv = ec_art.Canvas(W, H)
    ec_chars.paint_character(cv, stem, geo)
    img = cv.to_image()
    out = RP / "textures" / "entity" / f"{stem}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, optimize=True)
    return out, (W, H)


# ---------------------------------------------------------------------------
# item icons (design space 64x64, rendered at 4x and downsampled to 128x128)
# ---------------------------------------------------------------------------
class SDraw:
    """Minimal ImageDraw adapter that scales design coordinates by S."""

    def __init__(self, dr, s):
        self.dr = dr
        self.s = s

    def _pts(self, xy):
        s = self.s
        return [(int(round(p[0] * s)), int(round(p[1] * s))) for p in xy]

    def _box(self, box):
        s = self.s
        return [int(round(box[0] * s)), int(round(box[1] * s)), int(round(box[2] * s)), int(round(box[3] * s))]

    def line(self, xy, fill=None, width=1):
        self.dr.line(self._pts(xy), fill=fill, width=max(1, int(round(width * self.s))))

    def polygon(self, xy, fill=None, outline=None):
        self.dr.polygon(self._pts(xy), fill=fill, outline=outline)

    def ellipse(self, box, fill=None, outline=None, width=1):
        self.dr.ellipse(self._box(box), fill=fill, outline=outline, width=max(1, int(round(width * self.s))))

    def rectangle(self, box, fill=None, outline=None, width=1):
        self.dr.rectangle(self._box(box), fill=fill, outline=outline, width=max(1, int(round(width * self.s))))

    def rounded_rectangle(self, box, radius, fill=None, outline=None, width=1):
        self.dr.rounded_rectangle(self._box(box), radius=radius * self.s, fill=fill, outline=outline,
                                  width=max(1, int(round(width * self.s))))


def diag_blade(dr, tip, guard_c, blade_c, edge_c, grip_c, gem_c, width=7, origin=(12, 52)):
    """Draw a diagonal blade from origin (pommel) toward tip."""
    ox, oy = origin
    tx, ty = tip
    dx, dy = tx - ox, ty - oy
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    px, py = -uy, ux  # perpendicular
    bx, by = ox + dx * 0.52, oy + dy * 0.52
    hw = width / 2
    # blade body
    dr.polygon([
        (bx + px * hw, by + py * hw), (tx + px * 1.4, ty + py * 1.4),
        (tx + ux * 3, ty + uy * 3), (tx - px * 1.4, ty - py * 1.4), (bx - px * hw, by - py * hw),
    ], fill=blade_c)
    # second tone bevel on the dark half
    dr.polygon([
        (bx, by), (tx, ty), (tx - px * 1.4, ty - py * 1.4), (bx - px * hw, by - py * hw),
    ], fill=shade(blade_c, 0.72))
    # fuller / edge shine
    dr.line([(bx + px * hw * 0.45, by + py * hw * 0.45), (tx - ux * 3, ty - uy * 3)], fill=edge_c, width=2)
    gx0, gy0 = ox + dx * 0.62, oy + dy * 0.62
    gx1, gy1 = ox + dx * 0.9, oy + dy * 0.9
    dr.line([(gx0, gy0), (gx1, gy1)], fill=gem_c, width=2)
    # guard
    gx, gy = bx, by
    gw = hw * 3.6
    dr.line([(gx - px * gw, gy - py * gw), (gx + px * gw, gy + py * gw)], fill=guard_c, width=4)
    dr.line([(gx - px * gw, gy - py * gw + 1), (gx + px * gw, gy + py * gw + 1)], fill=shade(guard_c, 1.4), width=1)
    dr.ellipse([gx - 4, gy - 4, gx + 4, gy + 4], fill=gem_c, outline=(240, 244, 255), width=1)
    # grip with wrap bands
    dr.line([(ox, oy), (gx, gy)], fill=grip_c, width=5)
    for t in (0.2, 0.3, 0.4, 0.48):
        wx, wy = ox + dx * t, oy + dy * t
        dr.line([(wx - px * 3, wy - py * 3), (wx + px * 3, wy + py * 3)], fill=shade(grip_c, 1.7), width=2)
    # pommel gem
    dr.ellipse([ox - 4, oy - 4, ox + 4, oy + 4], fill=gem_c, outline=(240, 244, 255), width=1)


def draw_item(stem, dr):
    silver, edge = hx("#b8c4d6"), hx("#eef4ff")
    if stem == "kasaka_fang":
        diag_blade(dr, (55, 5), hx("#4a0d2e"), hx("#4fe3ff"), hx("#d2fcff"), hx("#241040"), hx("#7b2cff"), width=9)
        dr.ellipse([43, 3, 51, 13], fill=hx("#0fffc4"))
        dr.ellipse([45, 5, 48, 9], fill=hx("#eafff8"))
    elif stem == "knight_killer":
        diag_blade(dr, (55, 6), hx("#b08a4a"), silver, edge, hx("#171a21"), hx("#7b2cff"), width=8)
        dr.polygon([(33, 26), (39, 22), (38, 30)], fill=hx("#7b2cff"))
    elif stem == "baruka_dagger":
        diag_blade(dr, (55, 6), hx("#27406b"), hx("#a9c9e8"), hx("#dff2ff"), hx("#101828"), hx("#6fb7ff"), width=7)
        dr.line([(48, 12), (54, 5)], fill=hx("#ffffff"), width=1)
    elif stem == "broken_hunter_dagger":
        diag_blade(dr, (48, 17), hx("#3d4656"), hx("#69758b"), hx("#b8c4d6"), hx("#2a2f3c"), hx("#8b1c1c"), width=8)
        dr.polygon([(42, 18), (49, 11), (45, 23)], fill=(0, 0, 0, 0))
        dr.line([(31, 34), (35, 30)], fill=hx("#8b1c1c"), width=2)
    elif stem == "demon_king_daggers":
        diag_blade(dr, (56, 6), hx("#4b0c0c"), hx("#2a2f3c"), hx("#ff5a1e"), hx("#171a21"), hx("#ff2a3a"), width=6, origin=(27, 53))
        diag_blade(dr, (9, 6), hx("#4b0c0c"), hx("#2a2f3c"), hx("#ffb03a"), hx("#171a21"), hx("#ff5a1e"), width=6, origin=(39, 53))
    elif stem == "demon_king_longsword":
        diag_blade(dr, (57, 3), hx("#7c1417"), hx("#171a21"), hx("#ff8a1e"), hx("#4b0c0c"), hx("#ff5a1e"), width=11)
        dr.ellipse([27, 29, 33, 35], fill=hx("#ffb03a"))
    elif stem == "kamish_wrath":
        diag_blade(dr, (55, 5), hx("#b08a4a"), hx("#c03232"), hx("#ffb03a"), hx("#4b0c0c"), hx("#ff5a1e"), width=12)
        dr.line([(20, 44), (50, 11)], fill=hx("#ff8a1e"), width=2)
    elif stem == "igris_greatsword":
        diag_blade(dr, (57, 3), hx("#dbe4ee"), hx("#171a21"), hx("#00d9ff"), hx("#0d0f18"), hx("#00d9ff"), width=12)
        dr.line([(20, 42), (52, 8)], fill=hx("#00d9ff"), width=2)
        dr.ellipse([27, 29, 33, 35], fill=hx("#00d9ff"))
    elif stem == "system_tablet":
        dr.rounded_rectangle([12, 4, 52, 59], 5, fill=hx("#0b0c10"), outline=hx("#00d9ff"), width=3)
        dr.rectangle([17, 10, 47, 45], fill=hx("#08222e"), outline=hx("#1c5a70"), width=1)
        for i, c in enumerate(("#00d9ff", "#7b2cff", "#4fe3ff")):
            dr.rectangle([20, 14 + i * 8, 44, 19 + i * 8], fill=hx(c))
            dr.line([(22, 16 + i * 8), (36, 16 + i * 8)], fill=(240, 250, 255), width=1)
        dr.rounded_rectangle([26, 46, 38, 54], 2, fill=hx("#00d9ff"))
        dr.rectangle([15, 57, 49, 59], fill=hx("#7b2cff"))
    elif stem == "training_mat":
        dr.rounded_rectangle([6, 20, 58, 44], 7, fill=hx("#24314f"), outline=hx("#00d9ff"), width=3)
        dr.rectangle([6, 24, 12, 40], fill=hx("#3a2a1a"))
        for x in (20, 30, 40, 50):
            dr.line([(x, 23), (x, 41)], fill=hx("#4fe3ff"), width=2)
        dr.line([(14, 32), (56, 32)], fill=hx("#7b2cff"), width=2)
    elif stem == "sprint_tracker_ring":
        dr.ellipse([12, 12, 52, 54], outline=hx("#b08a4a"), width=7)
        dr.ellipse([12, 12, 52, 54], outline=hx("#e8c98a"), width=2)
        dr.ellipse([22, 22, 42, 44], outline=hx("#e8c98a"), width=3)
        dr.polygon([(32, 4), (40, 16), (24, 16)], fill=hx("#00d9ff"))
        dr.rectangle([30, 18, 34, 28], fill=hx("#00d9ff"))
        dr.ellipse([27, 29, 37, 37], fill=hx("#7b2cff"))
    elif stem == "orb_of_avarice":
        for r, c in ((22, "#10031f"), (18, "#3a0a66"), (14, "#7b2cff"), (8, "#b58cff")):
            dr.ellipse([32 - r, 30 - r, 32 + r, 30 + r], fill=hx(c))
        dr.ellipse([23, 17, 30, 25], fill=hx("#e6d8ff"))
        dr.polygon([(24, 55), (40, 55), (32, 62)], fill=hx("#b08a4a"))
        dr.ellipse([28, 27, 36, 35], outline=hx("#00d9ff"), width=2)
    elif stem == "pov_toggle":
        dr.rounded_rectangle([8, 13, 56, 51], 8, fill=hx("#10121c"), outline=hx("#00d9ff"), width=3)
        dr.rectangle([14, 21, 32, 43], fill=hx("#0a2a38"), outline=hx("#00d9ff"), width=2)
        dr.rectangle([32, 21, 50, 43], fill=hx("#3a1208"), outline=hx("#ff5a1e"), width=2)
        dr.ellipse([25, 24, 39, 40], fill=hx("#ffffff"), outline=hx("#7b2cff"), width=2)
        dr.ellipse([29, 28, 35, 36], fill=hx("#0b0c10"))
    elif stem == "instant_dungeon_key":
        # ornate gate key with glowing crystal teeth
        dr.ellipse([10, 8, 30, 28], outline=hx("#b08a4a"), width=6)
        dr.ellipse([10, 8, 30, 28], outline=hx("#ffd98a"), width=2)
        dr.line([(20, 28), (48, 55)], fill=hx("#d8c08a"), width=6)
        dr.line([(22, 28), (49, 53)], fill=hx("#fff0c0"), width=1)
        dr.polygon([(40, 48), (52, 48), (50, 56)], fill=hx("#00d9ff"))
        dr.polygon([(34, 42), (42, 38), (43, 46)], fill=hx("#00d9ff"))
        dr.ellipse([44, 51, 56, 61], fill=hx("#7b2cff"), outline=hx("#4fe3ff"), width=2)
    elif stem == "elixir_of_life":
        # crystal vial with rose-gold life elixir
        dr.rounded_rectangle([22, 6, 42, 16], 3, fill=hx("#b08a4a"), outline=hx("#ffe0a0"), width=2)
        dr.rounded_rectangle([20, 14, 44, 22], 2, fill=hx("#8a8474"))
        dr.rounded_rectangle([18, 20, 46, 58], 10, fill=hx("#2a0e1a"), outline=hx("#ffd7e6"), width=3)
        dr.rounded_rectangle([23, 34, 41, 54], 6, fill=hx("#e83a6a"))
        dr.rounded_rectangle([26, 36, 34, 52], 4, fill=hx("#ff8fb0"))
        dr.ellipse([26, 24, 30, 28], fill=hx("#ffffff"))
        dr.ellipse([35, 29, 38, 32], fill=hx("#ffd0e0"))
        dr.ellipse([24, 58, 40, 62], fill=hx("#e83a6a"))
    else:
        raise ValueError(stem)


ITEMS = [
    "kasaka_fang", "knight_killer", "baruka_dagger", "broken_hunter_dagger",
    "demon_king_daggers", "demon_king_longsword", "kamish_wrath", "igris_greatsword",
    "system_tablet", "training_mat", "sprint_tracker_ring", "orb_of_avarice",
    "pov_toggle", "instant_dungeon_key", "elixir_of_life",
]

# PBR arrays: [metalness, emissive, roughness] 0-255
ITEM_PBR = {
    "kasaka_fang": [170, 120, 60], "knight_killer": [200, 70, 55], "baruka_dagger": [190, 90, 55],
    "broken_hunter_dagger": [150, 10, 110], "demon_king_daggers": [170, 200, 55],
    "demon_king_longsword": [180, 220, 50], "kamish_wrath": [190, 235, 45], "igris_greatsword": [210, 170, 50],
    "system_tablet": [90, 230, 40], "training_mat": [15, 70, 170], "sprint_tracker_ring": [160, 120, 75],
    "orb_of_avarice": [40, 220, 35], "pov_toggle": [30, 180, 90],
    "instant_dungeon_key": [170, 210, 55], "elixir_of_life": [20, 230, 30],
}


def paint_item(stem):
    S = 4
    canvas = Image.new("RGBA", (64 * S, 64 * S), (0, 0, 0, 0))
    dr = SDraw(ImageDraw.Draw(canvas), S)
    draw_item(stem, dr)
    img = canvas.resize((128, 128), Image.Resampling.LANCZOS)
    # harden alpha edges slightly so transparent background stays clean
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 0 if a < 8 else a)
    out = RP / "textures" / "items" / f"{stem}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, optimize=True)
    return out


def generate_item_metadata():
    # item_texture.json — canonical atlas map
    atlas = {
        "resource_pack_name": "solo_leveling",
        "texture_name": "atlas.items",
        "texture_data": {
            f"sl_{stem}": {"textures": f"textures/items/{stem}"} for stem in ITEMS
        },
    }
    (RP / "textures" / "item_texture.json").write_text(json.dumps(atlas, indent=2) + "\n", encoding="utf-8")
    # texture_set.json for every icon so no item lacks PBR metadata
    for stem in ITEMS:
        m, e, r = ITEM_PBR[stem]
        ts = {
            "format_version": "1.16.100",
            "minecraft:texture_set": {
                "color": stem,
                "metalness_emissive_roughness": [m, e, r],
            },
        }
        (RP / "textures" / "items" / f"{stem}.texture_set.json").write_text(json.dumps(ts, indent=2) + "\n", encoding="utf-8")


# ---------------------------------------------------------------------------
# UI + block textures
# ---------------------------------------------------------------------------
def paint_ui_and_block():
    # --- HUD panel (stretches cleanly; 128x64 with 2px border) ---
    W, H = 128, 64
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    dr.rounded_rectangle([0, 0, W - 1, H - 1], radius=9, fill=(7, 12, 24, 232))
    # subtle vertical gradient inside
    grad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(H):
        t = y / (H - 1)
        col = (int(10 + 8 * t), int(18 + 10 * t), int(36 + 18 * t), int(80 * (1 - t)))
        gd.line([(4, y), (W - 5, y)], fill=col)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle([4, 4, W - 5, H - 5], radius=7, fill=255)
    img.paste(grad, (0, 0), Image.composite(grad.split()[3], Image.new("L", (W, H), 0), mask))
    dr = ImageDraw.Draw(img)
    dr.rounded_rectangle([1, 1, W - 2, H - 2], radius=9, outline=(0, 217, 255, 235), width=2)
    dr.rounded_rectangle([4, 4, W - 5, H - 5], radius=7, outline=(123, 44, 255, 150), width=1)
    # top-left / bottom-right corner notches for a System-window feel
    dr.line([(12, 2), (38, 2)], fill=(220, 250, 255, 255), width=2)
    dr.line([(W - 38, H - 3), (W - 12, H - 3)], fill=(177, 76, 255, 255), width=2)
    # faint scanlines
    for y in range(10, H - 8, 5):
        dr.line([(8, y), (W - 9, y)], fill=(255, 255, 255, 8))
    out = RP / "textures" / "ui" / "sl_hud_panel.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, optimize=True)

    # --- HUD divider ---
    W2, H2 = 128, 4
    div = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    dd = ImageDraw.Draw(div)
    for x in range(W2):
        t = x / (W2 - 1)
        c = mix((0, 217, 255), (177, 76, 255), t)
        a = int(235 * (1 - abs(2 * t - 1) ** 2 * 0.55))
        dd.line([(x, 1), (x, 2)], fill=c + (a,))
    (RP / "textures" / "ui" / "sl_hud_divider.png").write_bytes(b"")
    div.save(RP / "textures" / "ui" / "sl_hud_divider.png", optimize=True)

    # --- gate barrier block texture (opaque, tileable) ---
    B = 32
    blk = Image.new("RGBA", (B, B), (0, 0, 0, 255))
    bd = ImageDraw.Draw(blk)
    for y in range(B):
        for x in range(B):
            # subtle diagonal gradient in deep indigo
            t = (x + y) / (2 * B - 2)
            blk.putpixel((x, y), (int(12 + 18 * t), int(8 + 10 * t), int(36 + 34 * t), 255))
    # hexagonal-lattice energy lines (tileable)
    lines = [(0, 8, 8, 0), (8, 0, 16, 8), (16, 8, 24, 0), (24, 0, 32, 8),
             (0, 24, 8, 16), (8, 16, 16, 24), (16, 24, 24, 16), (24, 16, 32, 24),
             (0, 8, 0, 24), (32, 8, 32, 24), (16, 8, 16, 16), (16, 16, 16, 24), (8, 0, 8, 8), (24, 0, 24, 8)]
    for x0, y0, x1, y1 in lines:
        bd.line([(x0, y0), (x1, y1)], fill=(0, 190, 255, 255), width=1)
        bd.line([(x0, y0 + 1), (x1, y1 + 1)], fill=(80, 50, 200, 255), width=1)
    for cx, cy in ((8, 8), (24, 8), (8, 24), (24, 24), (16, 16)):
        bd.ellipse([cx - 1, cy - 1, cx + 1, cy + 1], fill=(195, 245, 255, 255))
    outb = RP / "textures" / "blocks" / "gate_barrier.png"
    outb.parent.mkdir(parents=True, exist_ok=True)
    blk.save(outb, optimize=True)
    (RP / "textures" / "blocks" / "gate_barrier.texture_set.json").write_text(json.dumps({
        "format_version": "1.16.100",
        "minecraft:texture_set": {
            "color": "gate_barrier",
            "metalness_emissive_roughness": [60, 180, 70],
        },
    }, indent=2) + "\n", encoding="utf-8")
    terrain = {
        "resource_pack_name": "solo_leveling",
        "texture_name": "atlas.terrain",
        "texture_data": {
            "sl_gate_barrier": {"textures": "textures/blocks/gate_barrier"},
        },
    }
    (RP / "textures" / "terrain_texture.json").write_text(json.dumps(terrain, indent=2) + "\n", encoding="utf-8")


def main():
    print("entity textures:")
    for stem in sorted(PALETTES) + SHADOW_STEMS:
        if stem in SHADOW_STEMS:
            GEO_FOR[stem] = {"shadow_igris": "igris", "shadow_beru": "beru", "shadow_tusk": "shadow_soldier_lowpoly"}[stem]
        out, size = paint_entity(stem)
        print(f"  {out.name:28s} {size[0]}x{size[1]}  {out.stat().st_size:6d} B")
    print("item textures:")
    for stem in ITEMS:
        out = paint_item(stem)
        print(f"  {out.name:28s} (128, 128)  {out.stat().st_size:6d} B")
    generate_item_metadata()
    paint_ui_and_block()
    print(f"wrote item_texture.json + {len(ITEMS)} texture_set.json files, UI panel/divider, gate barrier block texture + terrain_texture.json")


if __name__ == "__main__":
    main()
