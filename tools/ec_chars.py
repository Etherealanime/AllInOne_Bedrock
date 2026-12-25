"""Character definitions for the template-driven entity art pipeline.

Each character is an original pixel-art design built from the reusable
templates in ``ec_art.py`` (faces, torsos, limbs, hair) plus custom painters
for the large boss rigs.  Palettes are hue-shifted ramps; no external art is
used.
"""
from ec_art import (
    Canvas, FACE_TEMPLATES, FACE_JINAH, TORSO_TEMPLATES, ARM_TEMPLATES,
    LEG_TEMPLATES, HAIR_TEMPLATES, make_pal, paint_humanoid, iter_cubes,
    ramp, hx, mixc, shade, pick, sym,
    _paint_back, _paint_side, _paint_top, _paint_bottom,
)


# ===========================================================================
# shared helpers
# ===========================================================================
def paint_hair_block(cv, rect, hair, seed=0, vertical=True):
    """Hair-textured block: mid base, strand clusters, top-left highlight."""
    x, y, w, h = rect
    cv.vgrad(x, y, w, h, hair, 0.72, 0.3)
    if vertical:
        for i in range(w):
            k = (i + seed) % 4
            if k == 0:
                cv.rect(x + i, y + 1, 1, h - 2, hair[1])
            elif k == 2:
                cv.rect(x + i, y + 1, 1, h - 2, hair[2])
        for i in range(0, w, 3):
            cv.px(x + i, y + h - 1, hair[0])
    cv.rect(x, y, w, 1, hair[3])
    cv.rect(x, y, 1, h, hair[2])
    cv.rect(x + w - 1, y, 1, h, hair[0])


def paint_scales(cv, rect, rmp, sw=3, sh=3, phase=0, alpha=None):
    """Staggered fish-scale pattern with top-left highlight / bottom shadow."""
    x, y, w, h = rect
    for j in range(h):
        row = j // sh
        off = (row % 2) * (sw // 2)
        for i in range(w):
            cx = (i + off + phase) % sw
            cy = j % sh
            if cy == sh - 1:
                t = 0.12
            elif cy == 0:
                t = 0.9 if cx == 0 else 0.62
            else:
                t = 0.42 if cx < sw - 1 else 0.26
            cv.px(x + i, y + j, pick(rmp, t), alpha=alpha)


def paint_plates(cv, rect, rmp, step=3, horizontal=True, alpha=None):
    """Segmented armour / belly plates."""
    x, y, w, h = rect
    if horizontal:
        for j in range(h):
            band = j // step
            t = 0.72 if j % step == 0 else (0.2 if j % step == step - 1 else 0.48)
            cv.rect(x, y + j, w, 1, pick(rmp, t), alpha=alpha)
        for i in range(0, w, 4):
            cv.rect(x + i, y, 1, h, pick(rmp, 0.25), alpha=alpha)
    else:
        for i in range(w):
            t = 0.72 if i % step == 0 else (0.2 if i % step == step - 1 else 0.48)
            cv.rect(x + i, y, 1, h, pick(rmp, t), alpha=alpha)


def paint_cracks(cv, rect, col, seed=0, n=4):
    """Deterministic stone cracks."""
    x, y, w, h = rect
    import random
    rng = random.Random(seed)
    for _ in range(n):
        cx = rng.randint(x + 1, x + w - 2)
        cy = rng.randint(y + 1, y + h - 3)
        length = rng.randint(3, max(4, min(w, h) // 2))
        for k in range(length):
            if 0 <= cx < x + w and 0 <= cy < y + h:
                cv.px(cx, cy, col)
            cx += rng.choice((-1, 0, 1))
            cy += 1


# ===========================================================================
# low-poly humanoid configs (shadow_soldier_lowpoly geometry)
# ===========================================================================
LOWPOLY = {
    "shadow_soldier": dict(
        skin=ramp("#07060d", "#0f0d1c", "#1a1730", "#262244"),
        hair=ramp("#05040a", "#0c0a16", "#161228", "#221c3e"),
        eye=dict(lash="#05040a", white="#7b2cff", iris="#b58cff", glow="#e0ccff"),
        main=ramp("#0a0814", "#141126", "#1f1a3a", "#2c2652", "#3a3270"),
        second=ramp("#0a0814", "#141126", "#1f1a3a", "#2c2652"),
        trim=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#b58cff"),
        accent=ramp("#2a0a4a", "#5a1ea8", "#9b5cff"),
        belt=ramp("#05040a", "#0f0d1c", "#1a1730"),
        face="shadow", hair_style="spiky", torso="shadow", arm="shadow", leg="shadow",
    ),
    "baruka": dict(
        skin=ramp("#5a7fa8", "#7fa8cc", "#a8cce8", "#d4ecff"),
        hair=ramp("#7a9cc0", "#a8c8e8", "#d0e8ff", "#f0f8ff"),
        eye=dict(lash="#1a2a4a", white="#e8f4ff", iris="#ff3a4a", glow="#ff6a7a"),
        main=ramp("#1a2a4a", "#27406b", "#3a5a8a", "#5b7ea6", "#8fb4d9"),
        second=ramp("#6a8aa8", "#9ab8d0", "#c8e0f0", "#eef8ff"),
        trim=ramp("#4a6a8a", "#7a9cc0", "#b8d8f0", "#ffffff"),
        accent=ramp("#0a1a3a", "#1a3a6a", "#4a8ad0"),
        belt=ramp("#0a1424", "#1a2a4a", "#2a4060"),
        face="elf", hair_style="long", torso="armor", arm="armor", leg="armor",
    ),
    "tusk": dict(
        skin=ramp("#2a4a1a", "#3f6a2a", "#5a8a3a", "#7aaa50"),
        hair=ramp("#12081f", "#241040", "#3a1a6a", "#5a2a9a"),
        eye=dict(lash="#0a0610", white="#ffb03a", iris="#ff5a1e", glow="#ffd06a"),
        main=ramp("#170f2b", "#2a1a4a", "#3a2a5a", "#5b4390", "#7a5ab8"),
        second=ramp("#2a1a0a", "#4a3010", "#6a4a1a", "#8a6a2a"),
        trim=ramp("#6a4a1a", "#a0782a", "#c9973f", "#f0c060"),
        accent=ramp("#8a2a0a", "#c94a1a", "#ff5a1e"),
        belt=ramp("#1a1008", "#2a1a0a", "#4a3010"),
        tusk=ramp("#8a7a5a", "#c8b890", "#f0e4c0", "#ffffff"),
        face="orc", hair_style="spiky", torso="robe", arm="robe", leg="robe",
    ),
    "shadow_tusk": dict(
        skin=ramp("#120a24", "#1f1438", "#2e2050", "#40306a"),
        hair=ramp("#0a0614", "#140e26", "#1f1638", "#2e2050"),
        eye=dict(lash="#05040a", white="#7b2cff", iris="#b58cff", glow="#e0ccff"),
        main=ramp("#0a0614", "#140e26", "#1f1638", "#2e2050", "#40306a"),
        second=ramp("#0a0614", "#140e26", "#1f1638", "#2e2050"),
        trim=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#b58cff"),
        accent=ramp("#2a0a4a", "#5a1ea8", "#9b5cff"),
        belt=ramp("#05040a", "#0f0d1c", "#1a1730"),
        tusk=ramp("#5a4a8a", "#8a7ab8", "#b8a8e0", "#e0d8ff"),
        face="orc", hair_style="spiky", torso="shadow", arm="shadow", leg="shadow",
    ),
    "kang_taeshik": dict(
        skin=ramp("#8a6a52", "#b08a6a", "#d0aa88", "#e8c8a8"),
        hair=ramp("#140a20", "#241436", "#3a2058", "#52307a"),
        eye=dict(lash="#0a0610", white="#e8e8f0", iris="#8a2a2a", glow="#ff5a5a"),
        main=ramp("#0a0c0a", "#141a14", "#1f2a1f", "#2f3a2a", "#3f4a36"),
        second=ramp("#0e1a10", "#1a2f1c", "#2a4a2c", "#3f6a3c"),
        trim=ramp("#1a1a1a", "#2f2f2f", "#4a4a4a", "#6a6a6a"),
        accent=ramp("#4a0a0a", "#8a1c1c", "#c22d2d"),
        belt=ramp("#050505", "#0f0f0f", "#1a1a1a"),
        face="masked", hair_style="short", torso="suit", arm="sleeve", leg="pants",
    ),
    "goto_ryuji": dict(
        skin=ramp("#8a6a52", "#b08a6a", "#d0aa88", "#e8c8a8"),
        hair=ramp("#4a4a52", "#6a6a72", "#8a8a92", "#b0b0b8"),
        eye=dict(lash="#1a1a20", white="#f0f0f5", iris="#3a3a4a", glow="#6a6a8a"),
        main=ramp("#0c0e14", "#161a24", "#222838", "#30384c", "#404a62"),
        second=ramp("#8a8a92", "#b0b0b8", "#d0d0d8", "#f0f0f5"),
        trim=ramp("#1a1a20", "#2f2f3a", "#4a4a5a", "#6a6a7a"),
        accent=ramp("#2a0a0a", "#5a1a1a", "#8a2a2a"),
        belt=ramp("#050505", "#0f0f0f", "#1a1a1a"),
        face="male_swept", hair_style="short", torso="suit", arm="sleeve", leg="pants",
    ),
    "cha_haein": dict(
        skin=ramp("#b08a72", "#d8b090", "#f0d0b0", "#ffe8d0"),
        hair=ramp("#8a6a2a", "#b08a3a", "#d8b050", "#f0d070"),
        eye=dict(lash="#2a1a0a", white="#fff8e8", iris="#c9973f", glow="#ffd070"),
        main=ramp("#6a6a7a", "#9a9aaa", "#c8c8d8", "#e8e8f0", "#ffffff"),
        second=ramp("#6a4a1a", "#a0782a", "#c9973f", "#f0c060"),
        trim=ramp("#8a6a2a", "#c9973f", "#e8c060", "#fff0a0"),
        accent=ramp("#6a0a0a", "#a01c1c", "#d02d2d"),
        belt=ramp("#2a1a0a", "#4a3010", "#6a4a1a"),
        face="female_soft", hair_style="long", torso="armor", arm="armor", leg="armor",
    ),
    "hwang_dongsoo": dict(
        skin=ramp("#6a4a32", "#8a6244", "#a87a56", "#c89a72"),
        hair=ramp("#120a06", "#241408", "#3a2010", "#52301a"),
        eye=dict(lash="#0a0604", white="#f0e0c0", iris="#c94a1a", glow="#ff8a3a"),
        main=ramp("#1a0e08", "#2f1a10", "#4a2c1a", "#6a4024", "#8a5a34"),
        second=ramp("#2a0a0a", "#4a1010", "#6a1a1a", "#8a2a2a"),
        trim=ramp("#3a2a1a", "#5a4028", "#7a5a3a", "#9a7a52"),
        accent=ramp("#6a1a0a", "#a02a10", "#d04a1a"),
        belt=ramp("#0a0604", "#1a0e08", "#2f1a10"),
        face="male_swept", hair_style="spiky", torso="bare", arm="fur", leg="pants",
    ),
    "lee_joohee": dict(
        skin=ramp("#b08a72", "#d8b090", "#f0d0b0", "#ffe8d0"),
        hair=ramp("#3a1a2a", "#5a2a3a", "#7a3a4a", "#9a4a5a"),
        eye=dict(lash="#1a0a10", white="#fff0f0", iris="#5a8a5a", glow="#8aca8a"),
        main=ramp("#6a7a6a", "#9ab09a", "#c8dcc8", "#e8f2e8", "#ffffff"),
        second=ramp("#1a3a1a", "#2a5a2a", "#3a8a3a", "#4a9e5c"),
        trim=ramp("#2a4a2a", "#4a7a4a", "#6aa06a", "#9ac89a"),
        accent=ramp("#1a4a2a", "#2a7a3a", "#4ac06a"),
        belt=ramp("#2a3a2a", "#4a5a4a", "#6a7a6a"),
        face="female_soft", hair_style="long", torso="robe", arm="robe", leg="robe",
    ),
    "song_chiyul": dict(
        skin=ramp("#8a6a52", "#b08a6a", "#d0aa88", "#e8c8a8"),
        hair=ramp("#3a3a3a", "#5a5a5a", "#7a7a7a", "#9a9a9a"),
        eye=dict(lash="#1a1a1a", white="#f0f0e8", iris="#4a4a3a", glow="#8a8a6a"),
        main=ramp("#0e1a1a", "#162a2a", "#224040", "#2a4a4a", "#3a6a6a"),
        second=ramp("#1a1a14", "#2f2f24", "#4a4a36", "#6a6a4a"),
        trim=ramp("#4a3a1a", "#7a5a2a", "#a0783a", "#c9973f"),
        accent=ramp("#6a4a1a", "#a0782a", "#e8c98a"),
        belt=ramp("#0a0a08", "#1a1a14", "#2f2f24"),
        beard=ramp("#3a3a3a", "#6a6a6a", "#8a8a8a", "#b0b0b0"),
        face="old_beard", hair_style="short", torso="suit", arm="sleeve", leg="pants",
    ),
    "yoo_jinho": dict(
        skin=ramp("#b08a72", "#d8b090", "#f0d0b0", "#ffe8d0"),
        hair=ramp("#2a1a0a", "#4a3010", "#6a4a1a", "#8a6a2a"),
        eye=dict(lash="#1a1008", white="#f8f0e0", iris="#4a6a8a", glow="#7aa0c8"),
        main=ramp("#0a0e1a", "#141c30", "#1e2a4a", "#2a3a60", "#3a4e7a"),
        second=ramp("#8a8a92", "#b0b0b8", "#d0d0d8", "#f0f0f5"),
        trim=ramp("#6a4a1a", "#a0782a", "#c9973f", "#f0c060"),
        accent=ramp("#6a4a1a", "#c9973f", "#f0c060"),
        belt=ramp("#0a0a0a", "#1a1a1a", "#2a2a2a"),
        face="male_bangs", hair_style="short", torso="suit", arm="sleeve", leg="pants",
    ),
    "woo_jinchul": dict(
        skin=ramp("#8a6a52", "#b08a6a", "#d0aa88", "#e8c8a8"),
        hair=ramp("#08080c", "#12121a", "#1e1e2a", "#2c2c3c"),
        eye=dict(lash="#0a0a0e", white="#f0f0f5", iris="#3a3a4a", glow="#6a6a8a"),
        main=ramp("#08080c", "#101018", "#181822", "#22222e", "#2e2e3c"),
        second=ramp("#8a8a92", "#b0b0b8", "#d0d0d8", "#f0f0f5"),
        trim=ramp("#1a1a20", "#2f2f3a", "#4a4a5a", "#6a6a7a"),
        accent=ramp("#4a0a0a", "#8a1c1c", "#c22d2d"),
        belt=ramp("#050505", "#0f0f0f", "#1a1a1a"),
        face="male_swept", hair_style="short", torso="suit", arm="sleeve", leg="pants",
    ),
}


# ===========================================================================
# Sung Jinwoo (jinwoo geometry)
# ===========================================================================
JINWOO = dict(
    skin=ramp("#b99a86", "#d9b8a0", "#f0d2ba", "#ffe6d2"),
    hair=ramp("#07080d", "#10121c", "#1c2030", "#2e3448"),
    eye=dict(lash="#0a0810", white="#e8eaf2", iris="#5a3fc0", glow="#9b7cff"),
    main=ramp("#07080d", "#0e1018", "#171a26", "#232838", "#343a50"),
    second=ramp("#0a0c14", "#141826", "#1e2438", "#2c3450"),
    trim=ramp("#3a3f52", "#6a7088", "#a8b0c8", "#e0e6f5"),
    accent=ramp("#2a1050", "#5a2aa0", "#9b5cff"),
    belt=ramp("#050608", "#101218", "#1c202a"),
    mouth="#8a5a52", nose="#c4a08a",
)


def paint_jinwoo(cv, geo):
    pal = make_pal(JINWOO)
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            if sx < 8.5:
                cv.fit_stamp(faces["front"], FACE_TEMPLATES["male_bangs"], pal)
                cv.fit_stamp(faces["right"], HAIR_TEMPLATES["spiky"]["side"], pal)
                cv.fit_stamp(faces["left"], HAIR_TEMPLATES["spiky"]["side"], pal, flip=True)
                cv.fit_stamp(faces["back"], HAIR_TEMPLATES["spiky"]["back"], pal)
                cv.fit_stamp(faces["top"], HAIR_TEMPLATES["spiky"]["top"], pal)
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["skin"])
            else:
                # outer hair volume: bangs + side strands on the front, full hair elsewhere
                fx, fy, fw, fh = faces["front"]
                cv.stamp(fx, fy, ["HHHHHHHHH", "HjHHHHHjH", "HHhHHHhHH"], pal)
                for j in range(3, fh):
                    cv.px(fx, fy + j, pal["H"])
                    cv.px(fx + fw - 1, fy + j, pal["H"])
                    cv.px(fx + 1, fy + j, pal["h"])
                    cv.px(fx + fw - 2, fy + j, pal["h"])
                for face in ("right", "left", "back", "top"):
                    paint_hair_block(cv, faces[face], JINWOO["hair"], seed=1)
                cv.clear(*faces["bottom"])
        elif bone_name == "body":
            if sx < 8.5:
                cv.fit_stamp(faces["front"], TORSO_TEMPLATES["shirt"], pal)
                _paint_back(cv, faces["back"], pal, JINWOO["main"], top_trim=JINWOO["main"][0], bottom_belt=True)
                _paint_side(cv, faces["right"], pal, JINWOO["main"])
                _paint_side(cv, faces["left"], pal, JINWOO["main"], flip=True)
                _paint_top(cv, faces["top"], pal, JINWOO["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["main"])
            else:
                rows = [
                    "kkkkkkkkk",
                    "klllwlllk",
                    "klmmwmmlk",
                    "klmmAmmlk",
                    "klmmAmmlk",
                    "klmmAmmlk",
                    "klmmAmmlk",
                    "klmmAmmlk",
                    "klmmAmmlk",
                    "klllwlllk",
                    "kbbddddbk",
                    "kkkkkkkkk",
                ]
                cv.fit_stamp(faces["front"], rows, pal)
                bx, by, bw, bh = faces["back"]
                cv.vgrad(bx, by, bw, bh, JINWOO["main"], 0.6, 0.25)
                cv.rect(bx, by, 1, bh, pal["k"])
                cv.rect(bx + bw - 1, by, 1, bh, pal["m"])
                cv.rect(bx + bw // 2, by + 1, 1, bh - 4, pal["k"])
                cv.rect(bx + bw // 2 - 1, by + bh - 4, 3, 3, pal["a"])
                cv.rect(bx + bw // 2, by + bh - 4, 1, 3, pal["A"])
                cv.rect(bx, by, bw, 1, pal["k"])
                cv.rect(bx, by + bh - 1, bw, 1, pal["k"])
                for face, flip in (("right", False), ("left", True)):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, JINWOO["main"], 0.55, 0.3)
                    cv.rect(fx, fy, fw, 1, pal["k"])
                    cv.rect(fx, fy + fh - 1, fw, 1, pal["k"])
                    cv.rect(fx, fy + fh // 2, fw, 1, pal["A"])
                _paint_top(cv, faces["top"], pal, JINWOO["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["main"])
        elif bone_name == "cloak_hood":
            cv.fit_stamp(faces["front"], ["kkkkkkkkkk", "kllAAAAllk", "kkllAAAAlk"], pal)
            _paint_back(cv, faces["back"], pal, JINWOO["main"], top_trim=JINWOO["main"][0])
            _paint_side(cv, faces["right"], pal, JINWOO["main"])
            _paint_side(cv, faces["left"], pal, JINWOO["main"], flip=True)
            _paint_top(cv, faces["top"], pal, JINWOO["main"])
            _paint_bottom(cv, faces["bottom"], pal, JINWOO["main"])
        elif bone_name.startswith("coat_tail"):
            for face in ("front", "back"):
                fx, fy, fw, fh = faces[face]
                cv.vgrad(fx, fy, fw, fh, JINWOO["main"], 0.55, 0.2)
                if fw >= 4:
                    for i in range(1, fw - 1, 3):
                        cv.rect(fx + i, fy + 1, 1, fh - 2, pal["k"])
                        cv.rect(fx + i + 1, fy + 1, 1, fh - 2, pal["m"])
                    cv.rect(fx, fy + fh - 2, fw, 2, pal["a"])
                    cv.rect(fx, fy + fh - 2, fw, 1, pal["A"])
                    cv.clear(fx + fw // 2 - 1, fy + fh - 4, 2, 4)
                    cv.rect(fx + fw // 2 - 2, fy + fh - 4, 1, 4, pal["A"])
                    cv.rect(fx + fw // 2 + 1, fy + fh - 4, 1, 4, pal["A"])
                else:
                    cv.rect(fx, fy, fw, 1, pal["k"])
                    cv.rect(fx, fy + fh - 2, fw, 2, pal["A"])
            for face in ("right", "left", "top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, JINWOO["main"][1])
                cv.rect(fx, fy, fw, 1, pal["k"])
        elif bone_name in ("rightArm", "leftArm"):
            if sx < 4.5:
                cv.fit_stamp(faces["front"], ARM_TEMPLATES["sleeve"], pal)
                cv.fit_stamp(faces["back"], ARM_TEMPLATES["sleeve"], pal)
                cv.fit_stamp(faces["right"], ARM_TEMPLATES["sleeve"], pal)
                cv.fit_stamp(faces["left"], ARM_TEMPLATES["sleeve"], pal)
                _paint_top(cv, faces["top"], pal, JINWOO["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["skin"])
            else:
                rows = ["kkkkk", "klllk", "klmAk", "klllk", "kkkkk"]
                for face in ("front", "back", "right", "left"):
                    cv.fit_stamp(faces[face], rows, pal)
                _paint_top(cv, faces["top"], pal, JINWOO["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["main"])
        elif bone_name in ("rightLeg", "leftLeg"):
            if sy > 8:
                cv.fit_stamp(faces["front"], LEG_TEMPLATES["pants"], pal)
                cv.fit_stamp(faces["back"], LEG_TEMPLATES["pants"], pal)
                cv.fit_stamp(faces["right"], LEG_TEMPLATES["pants"], pal)
                cv.fit_stamp(faces["left"], LEG_TEMPLATES["pants"], pal)
                _paint_top(cv, faces["top"], pal, JINWOO["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["main"])
            else:
                rows = ["kkkkk", "klllk", "klmlk", "klllk", "kuuuk", "kkkkk"]
                for face in ("front", "back", "right", "left"):
                    cv.fit_stamp(faces[face], rows, pal)
                _paint_top(cv, faces["top"], pal, JINWOO["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINWOO["main"])


# ===========================================================================
# Igris / Shadow Igris (igris geometry)
# ===========================================================================
IGRIS = dict(
    armor=ramp("#2a0608", "#5a0c10", "#8a1418", "#b81c22", "#e02a30"),
    trim=ramp("#3a3f4a", "#6a7280", "#a8b0c0", "#e0e6f0"),
    dark=ramp("#08080c", "#101018", "#181822", "#22222e", "#2e2e3c"),
    cape=ramp("#1a0406", "#3a080c", "#5a0c12", "#7a1018", "#9a141c"),
    plume=ramp("#5a0a10", "#8a1018", "#c01820", "#e82a30", "#ff5a5a"),
    gold=ramp("#4a3010", "#7a5018", "#b08028", "#e0b040"),
    glow="#ff2a2a", glow_hi="#ffb0a0",
    skin=ramp("#2a0608", "#5a0c10", "#8a1418", "#b81c22"),
    hair=ramp("#5a0a10", "#8a1018", "#c01820", "#e82a30"),
    eye=dict(lash="#08080c", white="#ff2a2a", iris="#ffb0a0", glow="#ffd0c0"),
    main=ramp("#08080c", "#101018", "#181822", "#22222e", "#2e2e3c"),
    second=ramp("#2a0608", "#5a0c10", "#8a1418", "#b81c22"),
    accent=ramp("#4a3010", "#b08028", "#e0b040"),
    belt=ramp("#08080c", "#101018", "#181822"),
)

SHADOW_IGRIS = dict(
    armor=ramp("#0a0814", "#141026", "#1f1a3a", "#2e2656", "#40367a"),
    trim=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#b58cff"),
    dark=ramp("#05040a", "#0a0814", "#12101f", "#1a1730", "#262244"),
    cape=ramp("#07050e", "#0f0a1c", "#18102c", "#221840", "#2e2058"),
    plume=ramp("#5a0a10", "#8a1018", "#c01820", "#e82a30", "#ff5a5a"),
    gold=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#b58cff"),
    glow="#b58cff", glow_hi="#f0e0ff",
    skin=ramp("#0a0814", "#141026", "#1f1a3a", "#2e2656"),
    hair=ramp("#5a0a10", "#8a1018", "#c01820", "#e82a30"),
    eye=dict(lash="#05040a", white="#b58cff", iris="#f0e0ff", glow="#ffffff"),
    main=ramp("#05040a", "#0a0814", "#12101f", "#1a1730", "#262244"),
    second=ramp("#0a0814", "#141026", "#1f1a3a", "#2e2656"),
    accent=ramp("#3a1a6a", "#7b2cff", "#b58cff"),
    belt=ramp("#05040a", "#0a0814", "#12101f"),
)


def paint_igris(cv, geo, C=IGRIS):
    pal = make_pal(C)
    pal["G"] = C["glow"]
    pal["K"] = C["dark"][0]
    pal["r"] = C["armor"][2]
    pal["R"] = C["armor"][3]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            cv.fit_stamp(faces["front"], FACE_TEMPLATES["helmet"], pal)
            # sides: helmet plates + ear guard
            side_rows = [
                "rRRRRRRr", "RRrRRrRR", "RRRRRRRR", "rrrrrrrr",
                "rRRRRRRr", "rRuuuuRr", "rRRRRRRr", "rRRRRRRr", "rrrrrrrr",
            ]
            cv.fit_stamp(faces["right"], side_rows, pal)
            cv.fit_stamp(faces["left"], side_rows, pal, flip=True)
            back_rows = [
                "rRRRRRRr", "RRrRRrRR", "RRRRRRRR", "rrrrrrrr",
                "rRRRRRRr", "rRRRRRRr", "rRuuuuRr", "rRRRRRRr", "rrrrrrrr",
            ]
            cv.fit_stamp(faces["back"], back_rows, pal)
            # top: crest ridge
            tx, ty, tw, th = faces["top"]
            cv.vgrad(tx, ty, tw, th, C["armor"], 0.8, 0.4)
            cv.rect(tx + tw // 2 - 1, ty, 2, th, C["plume"][2])
            cv.rect(tx + tw // 2, ty, 1, th, C["plume"][3])
            cv.rect(tx, ty, 1, th, C["armor"][1])
            cv.rect(tx + tw - 1, ty, 1, th, C["armor"][1])
            _paint_bottom(cv, faces["bottom"], pal, C["dark"])
        elif bone_name == "body":
            if sx < 10.5:
                # dark under-armour with segmented abdominal plates
                fx, fy, fw, fh = faces["front"]
                cv.vgrad(fx, fy, fw, fh, C["dark"], 0.55, 0.3)
                for j in range(0, fh, 2):
                    cv.rect(fx + 1, fy + j, fw - 2, 1, C["dark"][0])
                    cv.rect(fx + 1, fy + j + 1, fw - 2, 1, C["dark"][2])
                cv.rect(fx, fy, 1, fh, C["dark"][0])
                cv.rect(fx + fw - 1, fy, 1, fh, C["dark"][0])
                _paint_back(cv, faces["back"], pal, C["dark"], top_trim=C["dark"][0], bottom_belt=True)
                _paint_side(cv, faces["right"], pal, C["dark"])
                _paint_side(cv, faces["left"], pal, C["dark"], flip=True)
                _paint_top(cv, faces["top"], pal, C["dark"])
                _paint_bottom(cv, faces["bottom"], pal, C["dark"])
            else:
                # crimson cuirass 11x9
                rows = [
                    sym("rrrrr", "r"),
                    sym("rTTTT", "T"),
                    sym("rRMMn", "n"),
                    sym("rRMMT", "T"),
                    sym("rRMMT", "G"),
                    sym("rRMMT", "T"),
                    sym("rRMMn", "n"),
                    sym("rRMMn", "n"),
                    sym("rrrrr", "r"),
                ]
                cv.fit_stamp(faces["front"], rows, pal)
                # back: crimson backplate with spine ridge
                bx, by, bw, bh = faces["back"]
                cv.vgrad(bx, by, bw, bh, C["armor"], 0.65, 0.3)
                cv.rect(bx, by, bw, 1, C["armor"][0])
                cv.rect(bx, by + bh - 1, bw, 1, C["armor"][0])
                cv.rect(bx + bw // 2, by + 1, 1, bh - 2, C["trim"][2])
                cv.rect(bx + bw // 2 - 1, by + 1, 1, bh - 2, C["armor"][1])
                cv.rect(bx + bw // 2 + 1, by + 1, 1, bh - 2, C["armor"][4])
                for j in range(2, bh - 1, 2):
                    cv.rect(bx + 2, by + j, 2, 1, C["armor"][1])
                    cv.rect(bx + bw - 4, by + j, 2, 1, C["armor"][1])
                _paint_side(cv, faces["right"], pal, C["armor"])
                _paint_side(cv, faces["left"], pal, C["armor"], flip=True)
                _paint_top(cv, faces["top"], pal, C["armor"])
                _paint_bottom(cv, faces["bottom"], pal, C["armor"])
        elif bone_name == "cape":
            # back face is what the player sees from behind
            bx, by, bw, bh = faces["back"]
            cv.vgrad(bx, by, bw, bh, C["cape"], 0.8, 0.25)
            for i in range(1, bw - 1, 3):
                cv.rect(bx + i, by + 2, 1, bh - 4, C["cape"][1])
                cv.rect(bx + i + 1, by + 2, 1, bh - 4, C["cape"][3])
            cv.rect(bx, by, bw, 1, C["gold"][2])
            cv.rect(bx, by + 1, bw, 1, C["gold"][1])
            for i in range(0, bw, 2):
                cv.clear(bx + i, by + bh - 2, 1, 2)
            for i in range(1, bw, 4):
                cv.clear(bx + i, by + bh - 3, 1, 3)
            fx, fy, fw, fh = faces["front"]
            cv.vgrad(fx, fy, fw, fh, C["cape"], 0.35, 0.12)
            for i in range(1, fw - 1, 3):
                cv.rect(fx + i, fy + 2, 1, fh - 4, C["cape"][0])
            for i in range(0, fw, 2):
                cv.clear(fx + i, fy + fh - 2, 1, 2)
            for face in ("right", "left", "top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["cape"][1])
        elif bone_name == "plume":
            for face in ("front", "back", "right", "left"):
                fx, fy, fw, fh = faces[face]
                cv.vgrad(fx, fy, fw, fh, C["plume"], 0.85, 0.35)
                for i in range(0, fw, 2):
                    cv.rect(fx + i, fy + 1, 1, fh - 2, C["plume"][1])
                cv.rect(fx, fy, 1, fh, C["plume"][4])
            for face in ("top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["plume"][2])
        elif bone_name in ("rightArm", "leftArm"):
            if sy > 10:
                # armoured sleeve 5x14
                rows = [
                    "ttttt", "mnnnm", "mnnnm", "rRRRr", "rRRRr", "rRRRr",
                    "rRRRr", "rRRRr", "rRRRr", "rRRRr", "ttttt", "mnnnm", "mnnnm", "kkkkk",
                ]
                for face in ("front", "back", "right", "left"):
                    cv.fit_stamp(faces[face], rows, pal)
                _paint_top(cv, faces["top"], pal, C["armor"])
                _paint_bottom(cv, faces["bottom"], pal, C["dark"])
            else:
                # pauldron 7x6
                rows = [
                    "ttttttt",
                    "mnnnnnm",
                    "rRRRRRr",
                    "rRuuuRr",
                    "rRRRRRr",
                    "rrrrrrr",
                ]
                for face in ("front", "back", "right", "left"):
                    cv.fit_stamp(faces[face], rows, pal)
                _paint_top(cv, faces["top"], pal, C["armor"])
                _paint_bottom(cv, faces["bottom"], pal, C["dark"])
        elif bone_name in ("rightLeg", "leftLeg"):
            rows = [
                "rRRRr", "rRRRr", "rRRRr", "rRRRr", "ttttt", "mnnnm",
                "rRRRr", "rRRRr", "rRRRr", "ttttt", "mnnnm", "mnnnm", "mnnnm", "kkkkk",
            ]
            for face in ("front", "back", "right", "left"):
                cv.fit_stamp(faces[face], rows, pal)
            _paint_top(cv, faces["top"], pal, C["armor"])
            _paint_bottom(cv, faces["bottom"], pal, C["dark"])


# ===========================================================================
# Sung Jinah (sung_jinah geometry: 7x7 head, 6x10 torso, 2.5-wide limbs)
# ===========================================================================
JINAH = dict(
    skin=ramp("#b98f7a", "#dcb49c", "#f2d2bc", "#ffe8d8"),
    hair=ramp("#2a160c", "#4a2a16", "#6e4222", "#96603a"),
    eye=dict(lash="#1a0e08", white="#fbf4ec", iris="#6a4424", glow="#b08050"),
    main=ramp("#10162a", "#1a2440", "#26345a", "#36487a", "#4a60a0"),
    second=ramp("#8a8a92", "#b8b8c0", "#dcdce4", "#f6f6fa"),
    trim=ramp("#5a0c14", "#8a141e", "#c0202c", "#e83a48"),
    accent=ramp("#5a0c14", "#c0202c", "#e83a48"),
    belt=ramp("#0a0a10", "#16161e", "#24242e"),
    mouth="#a05a58", nose="#c49a86",
)


def paint_jinah(cv, geo):
    pal = make_pal(JINAH)
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            if sx < 7.5:
                cv.fit_stamp(faces["front"], FACE_JINAH, pal)
                # sides: hair + cheek
                side = [
                    "HHHHHHH", "HjHHHjH", "HHHHHHH", "HHHHHHH",
                    "HHHHHHH", "HHsSSSH", "HHsSSSH",
                ]
                cv.fit_stamp(faces["right"], side, pal)
                cv.fit_stamp(faces["left"], side, pal, flip=True)
                back = [
                    "HHHHHHH", "HjHHHjH", "HHjHjHH", "HHHHHHH",
                    "HHjHjHH", "HHHHHHH", "HhHHHhH",
                ]
                cv.fit_stamp(faces["back"], back, pal)
                top = [
                    "HHHHHHH", "HjHHHjH", "HHjHjHH", "HHHHHHH",
                    "HHjHjHH", "HHHHHHH", "HjHHHjH",
                ]
                cv.fit_stamp(faces["top"], top, pal)
                _paint_bottom(cv, faces["bottom"], pal, JINAH["skin"])
            else:
                # hair cap: full hair on top/back/sides, fringe on front
                fx, fy, fw, fh = faces["front"]
                cv.stamp(fx, fy, ["HHHHHHHH", "HjHHHHjH", "HHhHHhHH"], pal)
                for face in ("right", "left", "back", "top"):
                    paint_hair_block(cv, faces[face], JINAH["hair"], seed=2)
                cv.clear(*faces["bottom"])
        elif bone_name == "body":
            if sy > 8:
                rows = [
                    "kkkkkk",
                    "kllwlk"[:6],
                    "klAAmk",
                    "klwwmk",
                    "klwwmk",
                    "klwwmk",
                    "klwwmk",
                    "klwwmk",
                    "klwwmk",
                    "kttttk",
                ]
                # 6-wide uniform: vest sides, white shirt centre, red ribbon
                rows = [
                    "kkkkkk",
                    "klwwlk",
                    "klAAlk",
                    "klwwlk",
                    "klwwlk",
                    "klwwlk",
                    "klwwlk",
                    "klwwlk",
                    "klwwlk",
                    "kttttk",
                ]
                cv.fit_stamp(faces["front"], rows, pal)
                _paint_back(cv, faces["back"], pal, JINAH["main"], top_trim=JINAH["main"][0], bottom_belt=True)
                _paint_side(cv, faces["right"], pal, JINAH["main"])
                _paint_side(cv, faces["left"], pal, JINAH["main"], flip=True)
                _paint_top(cv, faces["top"], pal, JINAH["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINAH["main"])
            else:
                # pleated skirt
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, JINAH["main"], 0.7, 0.3)
                    for i in range(0, fw, 2):
                        cv.rect(fx + i, fy + 1, 1, fh - 1, JINAH["main"][1])
                    cv.rect(fx, fy, fw, 1, JINAH["main"][0])
                _paint_top(cv, faces["top"], pal, JINAH["main"])
                _paint_bottom(cv, faces["bottom"], pal, JINAH["main"])
        elif bone_name.startswith("hair_tail"):
            for face in ("front", "back", "right", "left"):
                paint_hair_block(cv, faces[face], JINAH["hair"], seed=3)
            for face in ("top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, JINAH["hair"][1])
        elif bone_name in ("rightArm", "leftArm"):
            rows = ["kllk"[:3], "klmk"[:3], "klmk"[:3], "sSSs"[:3], "sSSs"[:3], "sSSs"[:3],
                    "sSSs"[:3], "sSSs"[:3], "sSSs"[:3], "sSSs"[:3], "sSSs"[:3], "sSSs"[:3]]
            # 3-wide arm: sleeve top, bare forearm
            rows = ["klk", "kmk", "kmk", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs"]
            for face in ("front", "back", "right", "left"):
                cv.fit_stamp(faces[face], rows, pal)
            _paint_top(cv, faces["top"], pal, JINAH["main"])
            _paint_bottom(cv, faces["bottom"], pal, JINAH["skin"])
        elif bone_name in ("rightLeg", "leftLeg"):
            rows = ["sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "sSs", "ttt", "bBb", "bbb"]
            for face in ("front", "back", "right", "left"):
                cv.fit_stamp(faces[face], rows, pal)
            _paint_top(cv, faces["top"], pal, JINAH["skin"])
            _paint_bottom(cv, faces["bottom"], pal, JINAH["belt"])


# ===========================================================================
# dispatcher
# ===========================================================================
def paint_character(cv, stem, geo):
    if stem in LOWPOLY:
        paint_humanoid(cv, geo, LOWPOLY[stem])
    elif stem == "jinwoo":
        paint_jinwoo(cv, geo)
    elif stem == "igris":
        paint_igris(cv, geo, IGRIS)
    elif stem == "shadow_igris":
        paint_igris(cv, geo, SHADOW_IGRIS)
    elif stem == "sung_jinah":
        paint_jinah(cv, geo)
    else:
        from ec_monsters import MONSTER_PAINTERS
        MONSTER_PAINTERS[stem](cv, geo)
