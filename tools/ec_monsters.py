"""Monster / boss painters for the template-driven entity art pipeline."""
import random

from ec_art import (
    Canvas, FACE_TEMPLATES, HAIR_TEMPLATES, TORSO_TEMPLATES, ARM_TEMPLATES,
    LEG_TEMPLATES, make_pal, iter_cubes, ramp, hx, mixc, shade, pick, sym,
    _paint_back, _paint_side, _paint_top, _paint_bottom,
)
from ec_chars import paint_scales, paint_plates, paint_cracks, paint_hair_block, paint_igris


def line(cv, x0, y0, x1, y1, col, alpha=None):
    """Bresenham line."""
    x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    dx, dy = abs(x1 - x0), abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx - dy
    while True:
        cv.px(x0, y0, col, alpha=alpha)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 > -dy:
            err -= dy
            x0 += sx
        if e2 < dx:
            err += dx
            y0 += sy


def ellipse_ring(cv, cx, cy, rx, ry, col, thickness=1, alpha=None):
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            d = ((x - cx) / max(1e-6, rx)) ** 2 + ((y - cy) / max(1e-6, ry)) ** 2
            if (1 - thickness / max(rx, ry, 1)) <= d <= 1.0 + thickness / max(rx, ry, 1):
                cv.px(x, y, col, alpha=alpha)


# ===========================================================================
# Beru / Shadow Beru (beru geometry)
# ===========================================================================
BERU = dict(
    chitin=ramp("#5a5a7a", "#8a8aa8", "#b8b8d4", "#e4e4f8"),
    carapace=ramp("#0a0614", "#160e28", "#241840", "#34245c", "#4a3480"),
    glow=ramp("#5a1a9a", "#8a2ad0", "#b14cff", "#e0b0ff"),
    wing=ramp("#1a0a3a", "#3a1a6a", "#5a2a9a", "#7b2cff", "#a86aff"),
    eye=dict(lash="#0a0614", white="#8a2ad0", iris="#e0b0ff", glow="#ffffff"),
    claw=ramp("#1a1028", "#2e2044", "#4a3a68", "#6a5a90"),
)

SHADOW_BERU = dict(
    chitin=ramp("#1a1030", "#2a1c4a", "#3e2c6a", "#5a4490"),
    carapace=ramp("#07050e", "#0f0a1c", "#18102c", "#241840", "#34245c"),
    glow=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#c9a0ff"),
    wing=ramp("#0a0618", "#1a0e3a", "#2e1a5a", "#4a2a8a", "#6a44b8"),
    eye=dict(lash="#05040a", white="#5a2aa0", iris="#c9a0ff", glow="#ffffff"),
    claw=ramp("#0a0814", "#161228", "#241e40", "#3a3260"),
)


def paint_beru(cv, geo, C=BERU):
    pal = make_pal(dict(
        skin=C["chitin"], hair=C["chitin"], eye=C["eye"],
        main=C["carapace"], second=C["carapace"], trim=C["glow"],
        accent=C["glow"], belt=C["carapace"],
    ))
    pal["G"] = C["eye"]["glow"]
    pal["g"] = C["glow"][2]
    pal["w"] = C["glow"][1]
    pal["i"] = C["glow"][3]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            if sx > 5:
                front = [
                    "cCCCCCCc", "CCjCCjCC", "cCCCCCCc", "kkkCCkkk",
                    "kwgCCgwk", "kCCCCCCk", "kcCCCCck", "kkcCCckk",
                ]
                cv.fit_stamp(faces["front"], front, pal)
                side = [
                    "cCCCCCCc", "CCjCCjCC", "cCCCCCCc", "kkkkkkkk",
                    "kkkkkgwk", "kCCCCCCk", "kcCCCCck", "kkcCCckk",
                ]
                cv.fit_stamp(faces["right"], side, pal)
                cv.fit_stamp(faces["left"], side, pal, flip=True)
                back = [
                    "cCCCCCCc", "CCjCCjCC", "cCCCCCCc", "kkkkkkkk",
                    "kCCCCCCk", "kkkkkkkk", "kcCCCCck", "kkkkkkkk",
                ]
                cv.fit_stamp(faces["back"], back, pal)
                top = [
                    "cCCCCCCc", "CCjCCjCC", "cCCCCCCc", "kkkkkkkk",
                    "cCCCCCCc", "CCjCCjCC", "cCCCCCCc", "kkkkkkkk",
                ]
                cv.fit_stamp(faces["top"], top, pal)
                _paint_bottom(cv, faces["bottom"], pal, C["carapace"])
            else:
                # mandibles: dark with pale tips
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["carapace"], 0.2, 0.7)
                    cv.rect(fx, fy + fh - 1, fw, 1, C["chitin"][3])
                for face in ("top", "bottom"):
                    fx, fy, fw, fh = faces[face]
                    cv.rect(fx, fy, fw, fh, C["carapace"][1])
        elif bone_name == "body":
            if sx < 9.5:
                # abdomen: dark carapace with pale plate bands
                for face in ("front", "back"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["carapace"], 0.5, 0.2)
                    for j in range(1, fh, 3):
                        cv.rect(fx + 1, fy + j, fw - 2, 1, C["chitin"][2])
                        cv.rect(fx + 1, fy + j + 1, fw - 2, 1, C["carapace"][0])
                    cv.rect(fx, fy, 1, fh, C["carapace"][0])
                    cv.rect(fx + fw - 1, fy, 1, fh, C["carapace"][0])
                for face in ("right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["carapace"], 0.45, 0.2)
                    for j in range(1, fh, 3):
                        cv.rect(fx, fy + j, fw, 1, C["chitin"][1])
                _paint_top(cv, faces["top"], pal, C["carapace"])
                _paint_bottom(cv, faces["bottom"], pal, C["carapace"])
            else:
                # thorax: pale chitin chest with dark carapace + glowing core
                rows = [
                    sym("cCCCC"),
                    sym("CCkkC"),
                    sym("cCkCC"),
                    sym("CCkCg"),
                    sym("cCkCg"),
                    sym("CCkCC"),
                    sym("cCCkk"),
                    sym("ccCCC"),
                ]
                cv.fit_stamp(faces["front"], rows, pal)
                bx, by, bw, bh = faces["back"]
                cv.vgrad(bx, by, bw, bh, C["carapace"], 0.6, 0.25)
                cv.rect(bx + bw // 2 - 1, by + 1, 2, bh - 2, C["glow"][2])
                cv.rect(bx + bw // 2, by + 1, 1, bh - 2, C["glow"][3])
                for j in range(1, bh, 2):
                    cv.rect(bx + 1, by + j, 2, 1, C["chitin"][1])
                    cv.rect(bx + bw - 3, by + j, 2, 1, C["chitin"][1])
                for face, flip in (("right", False), ("left", True)):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["chitin"], 0.7, 0.35)
                    cv.rect(fx, fy, fw, 1, C["carapace"][1])
                    cv.rect(fx, fy + fh - 1, fw, 1, C["carapace"][1])
                    cv.rect(fx + (fw - 1 if flip else 0), fy + 1, 1, fh - 2, C["carapace"][1])
                _paint_top(cv, faces["top"], pal, C["chitin"])
                _paint_bottom(cv, faces["bottom"], pal, C["carapace"])
        elif bone_name.startswith("wing"):
            flip = bone_name == "wing_right"
            for face in ("front", "back"):
                x, y, w, h = faces[face]
                for j in range(h):
                    for i in range(w):
                        t = 0.2 + 0.55 * (i / max(1, w - 1)) + 0.25 * (j / max(1, h - 1))
                        cv.px(x + i, y + j, pick(C["wing"], t), alpha=190)
                # veins radiate from the wing base (top-right on front, mirrored for right wing)
                bx = x + (0 if flip else w - 1)
                by = y
                for k in range(1, 6):
                    tx = x + (w - 1 if flip else 0)
                    ty = y + (h - 1) * k // 6
                    line(cv, bx, by, tx, ty, C["carapace"][0], alpha=230)
                line(cv, bx, by, x + (w - 1 if flip else 0), y + h - 1, C["carapace"][0], alpha=230)
                # tattered lower edge
                for i in range(0, w, 3):
                    cv.clear(x + i, y + h - 2, 1, 2)
                for i in range(1, w, 5):
                    cv.clear(x + i, y + h - 3, 1, 3)
                # leading edge highlight
                cv.rect(x, y, w, 1, C["chitin"][2], alpha=230)
            for face in ("right", "left", "top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["carapace"][1], alpha=230)
        elif bone_name in ("rightArm", "leftArm"):
            rows = [
                "cCCc", "cCCc", "cCCc", "cCCc", "cCCc", "cCCc",
                "kCCk", "kCCk", "kCCk", "kCCk", "kCCk", "kCCk", "kkkk",
            ]
            for face in ("front", "back", "right", "left"):
                cv.fit_stamp(faces[face], rows, pal)
            _paint_top(cv, faces["top"], pal, C["chitin"])
            _paint_bottom(cv, faces["bottom"], pal, C["carapace"])
        elif bone_name in ("rightLeg", "leftLeg"):
            rows = [
                "kkkk", "kCCk", "kCCk", "kCCk", "kkkk", "kCCk",
                "kCCk", "kCCk", "kkkk", "kCCk", "kCCk", "kCCk", "kkkk",
            ]
            for face in ("front", "back", "right", "left"):
                cv.fit_stamp(faces[face], rows, pal)
            _paint_top(cv, faces["top"], pal, C["carapace"])
            _paint_bottom(cv, faces["bottom"], pal, C["carapace"])


# ===========================================================================
# Kasaka / Cerberus (kasaka geometry)
# ===========================================================================
KASAKA = dict(
    scales=ramp("#0a1235", "#16235a", "#1e3a8a", "#2a7fff", "#4fe3ff"),
    belly=ramp("#2a4a6a", "#4a7a9a", "#7ab0d0", "#b0dcf0", "#e0f8ff"),
    glow=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#b14cff", "#e0b0ff"),
    eye=dict(lash="#050818", white="#7b2cff", iris="#e0b0ff", glow="#ffffff"),
    fang=ramp("#8a9ab0", "#b8c8d8", "#e0eef8", "#ffffff"),
    dark=ramp("#050818", "#0a1028", "#101a3a", "#18244e"),
)

CERBERUS = dict(
    scales=ramp("#10061c", "#1e0c34", "#32165a", "#4a2288", "#6a34b8"),
    belly=ramp("#2a1038", "#4a1a58", "#6a2a78", "#9a4aa8", "#c87ad8"),
    glow=ramp("#5a0a12", "#8a1018", "#c01820", "#ff2a3a", "#ff8a7a"),
    eye=dict(lash="#050208", white="#c01820", iris="#ff8a7a", glow="#ffffff"),
    fang=ramp("#8a7a90", "#b8a8c0", "#e0d0e8", "#fff0ff"),
    dark=ramp("#050208", "#0a0410", "#12081c", "#1c0c2c"),
)


def paint_kasaka(cv, geo, C=KASAKA):
    pal = make_pal(dict(
        skin=C["scales"], hair=C["scales"], eye=C["eye"],
        main=C["scales"], second=C["belly"], trim=C["glow"],
        accent=C["glow"], belt=C["dark"],
    ))
    pal["G"] = C["eye"]["glow"]
    pal["g"] = C["glow"][3]
    pal["w"] = C["glow"][2]
    pal["i"] = C["glow"][4]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            front = [
                sym("bBBBBB"),
                sym("bBBBBB"),
                sym("bBBBBB"),
                sym("bBgGGB"),
                sym("bBBgGB"),
                sym("bBBBBB"),
                sym("bBkBBk"),
                sym("bkkkkk"),
            ]
            cv.fit_stamp(faces["front"], front, pal)
            # top: snout scales + brow ridges
            tx, ty, tw, th = faces["top"]
            paint_scales(cv, faces["top"], C["scales"], 3, 3)
            cv.rect(tx, ty, tw, 2, C["scales"][1])
            cv.rect(tx + 2, ty + 2, 2, th - 4, C["scales"][4])
            cv.rect(tx + tw - 4, ty + 2, 2, th - 4, C["scales"][4])
            cv.rect(tx + tw // 2 - 1, ty + th - 5, 2, 3, C["dark"][0])
            # sides: scales + eye glow at the front edge
            for face, flip in (("right", False), ("left", True)):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
                fx, fy, fw, fh = faces[face]
                ex = fx + (fw - 3 if flip else 1)
                cv.rect(ex, fy + 3, 2, 2, C["glow"][3])
                cv.px(ex + (1 if flip else 0), fy + 3, C["eye"]["glow"])
            paint_scales(cv, faces["back"], C["scales"], 3, 3)
            _paint_bottom(cv, faces["bottom"], pal, C["belly"])
        elif bone_name == "jaw":
            front = ["kkkkkkkkkk", "kWWkkkkWWk", "kkkkkkkkkk"]
            cv.fit_stamp(faces["front"], front, pal)
            # top of jaw: dark mouth floor + tongue
            tx, ty, tw, th = faces["top"]
            cv.rect(tx, ty, tw, th, C["dark"][0])
            cv.rect(tx + 2, ty + 2, tw - 4, th - 4, C["glow"][1])
            cv.rect(tx + 3, ty + 3, tw - 6, th - 6, C["glow"][2])
            paint_scales(cv, faces["bottom"], C["belly"], 3, 3)
            for face in ("right", "left"):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
            paint_scales(cv, faces["back"], C["scales"], 3, 3)
        elif bone_name == "frill":
            for face in ("front", "back"):
                x, y, w, h = faces[face]
                paint_scales(cv, faces[face], C["scales"], 3, 3)
                # cobra-hood eye-spot markings
                for cx in (x + w // 4, x + 3 * w // 4):
                    cy = y + h // 2
                    ellipse_ring(cv, cx, cy, 3.2, 3.2, C["glow"][3], 1)
                    ellipse_ring(cv, cx, cy, 1.6, 1.6, C["glow"][4], 1)
                    cv.px(cx, cy, C["eye"]["glow"])
                cv.rect(x, y, w, 1, C["scales"][4])
                cv.rect(x, y + h - 1, w, 1, C["dark"][0])
            for face in ("right", "left", "top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["scales"][1])
        elif bone_name in ("fangs",) or (bone_name == "head" and sx < 3):
            for face in ("front", "back", "right", "left"):
                fx, fy, fw, fh = faces[face]
                cv.vgrad(fx, fy, fw, fh, C["fang"], 0.9, 0.4)
            for face in ("top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["fang"][3])
        elif bone_name == "coil_base":
            # big base coil: scales everywhere, belly plates on the underside/front
            for face in ("top", "back"):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
            for face in ("right", "left"):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy + fh - 2, fw, 2, C["belly"][2])
                cv.rect(fx, fy + fh - 1, fw, 1, C["belly"][1])
            fx, fy, fw, fh = faces["front"]
            paint_scales(cv, faces["front"], C["scales"], 3, 3)
            # belly band across the lower centre
            cv.rect(fx + fw // 4, fy + fh - 3, fw // 2, 3, C["belly"][2])
            cv.rect(fx + fw // 4, fy + fh - 3, fw // 2, 1, C["belly"][4])
            paint_plates(cv, faces["bottom"], C["belly"], 3)
        elif bone_name == "tail":
            for face in ("top", "back"):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
            for face in ("right", "left"):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
                fx, fy, fw, fh = faces[face]
                # cyan bands along the tail
                for i in range(2, fw, 5):
                    cv.rect(fx + i, fy, 1, fh, C["scales"][4])
            paint_scales(cv, faces["front"], C["scales"], 3, 3)
            paint_plates(cv, faces["bottom"], C["belly"], 3)
        else:
            # spine_mid / neck / generic scaled body cube
            for face in ("front", "back", "right", "left", "top"):
                paint_scales(cv, faces[face], C["scales"], 3, 3)
            fx, fy, fw, fh = faces["front"]
            # lighter belly plates down the centre of the front
            bw = max(4, fw // 2)
            paint_plates(cv, (fx + (fw - bw) // 2, fy + 1, bw, fh - 2), C["belly"], 3)
            paint_plates(cv, faces["bottom"], C["belly"], 3)


# ===========================================================================
# Antares dragon (256x256)
# ===========================================================================
ANTARES = dict(
    scales=ramp("#12060a", "#2a0c10", "#4a1014", "#7c1417", "#b81c1c"),
    belly=ramp("#3a1a0a", "#6a2a0c", "#a04a12", "#e07a1a", "#ffb03a"),
    glow=ramp("#8a2a0a", "#c94a12", "#ff5a1e", "#ffb03a", "#ffe0a0"),
    horn=ramp("#120c10", "#241a20", "#3e2e32", "#6a4a3a", "#a06a4a"),
    wing=ramp("#1a0608", "#3a0a0e", "#5a1014", "#8a1a1a", "#c02a1a"),
    eye=dict(lash="#0a0406", white="#ffb03a", iris="#ffe0a0", glow="#ffffff"),
    dark=ramp("#080406", "#12060a", "#1e0a0e", "#2a0c10"),
)


def paint_antares(cv, geo):
    C = ANTARES
    pal = make_pal(dict(
        skin=C["scales"], hair=C["scales"], eye=C["eye"],
        main=C["scales"], second=C["belly"], trim=C["glow"],
        accent=C["glow"], belt=C["dark"],
    ))
    pal["G"] = C["eye"]["glow"]
    pal["g"] = C["glow"][3]
    pal["w"] = C["glow"][2]
    pal["i"] = C["glow"][4]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            if sx > 10:
                front = [
                    sym("rRRRRRR"),
                    sym("rRRRRRR"),
                    sym("rRRRRRR"),
                    sym("rRRgGGR"),
                    sym("rRRRgGR"),
                    sym("rRRRRRR"),
                    sym("rRRkRRk"),
                    sym("rRRRRRR"),
                    sym("rkkkkkk"),
                    sym("rkWWWWk"),
                    sym("rkkkkkk"),
                    sym("rrrrrrr"),
                ]
                cv.fit_stamp(faces["front"], front, pal)
                # top: snout scales + horn bases
                tx, ty, tw, th = faces["top"]
                paint_scales(cv, faces["top"], C["scales"], 4, 4)
                cv.rect(tx, ty, tw, 3, C["scales"][1])
                for hx0 in (tx + 1, tx + tw - 5):
                    cv.rect(hx0, ty + 2, 4, th - 6, C["horn"][2])
                    cv.rect(hx0 + 1, ty + 2, 2, th - 6, C["horn"][3])
                cv.rect(tx + tw // 2 - 1, ty + th - 6, 2, 5, C["dark"][0])
                # sides: scales + glowing eye at the front edge
                for face, flip in (("right", False), ("left", True)):
                    paint_scales(cv, faces[face], C["scales"], 4, 4)
                    fx, fy, fw, fh = faces[face]
                    ex = fx + (fw - 5 if flip else 1)
                    cv.rect(ex, fy + 4, 4, 2, C["glow"][3])
                    cv.rect(ex + (2 if flip else 0), fy + 4, 2, 2, C["eye"]["glow"])
                    cv.rect(ex, fy + 6, 4, 1, C["dark"][0])
                paint_scales(cv, faces["back"], C["scales"], 4, 4)
                _paint_bottom(cv, faces["bottom"], pal, C["belly"])
            else:
                # horns
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["horn"], 0.25, 0.85)
                    cv.rect(fx, fy, 1, fh, C["horn"][3])
                for face in ("top", "bottom"):
                    fx, fy, fw, fh = faces[face]
                    cv.rect(fx, fy, fw, fh, C["horn"][2])
        elif bone_name == "body":
            if sx > 15:
                # main torso 20x16x36
                fx, fy, fw, fh = faces["front"]
                paint_scales(cv, faces["front"], C["scales"], 4, 4)
                # glowing belly strip down the centre
                bw = 8
                paint_plates(cv, (fx + (fw - bw) // 2, fy + 1, bw, fh - 2), C["belly"], 3)
                cv.rect(fx + (fw - bw) // 2 - 1, fy, 1, fh, C["dark"][0])
                cv.rect(fx + (fw + bw) // 2, fy, 1, fh, C["dark"][0])
                # back: scales + dorsal ridge
                paint_scales(cv, faces["back"], C["scales"], 4, 4)
                bx, by, bw2, bh2 = faces["back"]
                cv.rect(bx + bw2 // 2 - 1, by, 2, bh2, C["glow"][2])
                cv.rect(bx + bw2 // 2, by, 1, bh2, C["glow"][3])
                # sides 36x16: scales + dorsal spines along the top edge
                for face, flip in (("right", False), ("left", True)):
                    paint_scales(cv, faces[face], C["scales"], 4, 4)
                    sx0, sy0, sw, sh = faces[face]
                    for i in range(2, sw, 5):
                        cv.rect(sx0 + i, sy0, 2, 3, C["glow"][2])
                        cv.rect(sx0 + i, sy0, 1, 2, C["glow"][4])
                # top 20x36: scales + central spine row
                paint_scales(cv, faces["top"], C["scales"], 4, 4)
                tx, ty, tw, th = faces["top"]
                for j in range(1, th, 4):
                    cv.rect(tx + tw // 2 - 1, ty + j, 2, 2, C["glow"][2])
                    cv.rect(tx + tw // 2, ty + j, 1, 2, C["glow"][4])
                paint_plates(cv, faces["bottom"], C["belly"], 3)
            else:
                # chest plate 10x10x3
                rows = [
                    sym("rRRRR"),
                    sym("rRBBB"),
                    sym("rRBGG"),
                    sym("rRBGG"),
                    sym("rRBGG"),
                    sym("rRBGG"),
                    sym("rRBGG"),
                    sym("rRBBB"),
                    sym("rRBBB"),
                    sym("rrrrr"),
                ]
                cv.fit_stamp(faces["front"], rows, pal)
                for face in ("back", "right", "left", "top", "bottom"):
                    paint_scales(cv, faces[face], C["scales"], 4, 4)
        elif bone_name == "neck":
            for face in ("front", "back", "right", "left", "top"):
                paint_scales(cv, faces[face], C["scales"], 4, 4)
            fx, fy, fw, fh = faces["front"]
            bw = max(4, fw // 2)
            paint_plates(cv, (fx + (fw - bw) // 2, fy + 1, bw, fh - 2), C["belly"], 3)
            tx, ty, tw, th = faces["top"]
            for j in range(1, th, 4):
                cv.rect(tx + tw // 2 - 1, ty + j, 2, 2, C["glow"][2])
            paint_plates(cv, faces["bottom"], C["belly"], 3)
        elif bone_name == "tail":
            for face in ("front", "back", "right", "left", "top"):
                paint_scales(cv, faces[face], C["scales"], 4, 4)
            tx, ty, tw, th = faces["top"]
            for j in range(1, th, 4):
                cv.rect(tx + tw // 2 - 1, ty + j, 2, 2, C["glow"][2])
            # glowing tip
            for face in ("front", "back", "right", "left"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy + fh - 3, fw, 3, C["glow"][2])
                cv.rect(fx, fy + fh - 2, fw, 1, C["glow"][4])
            paint_plates(cv, faces["bottom"], C["belly"], 3)
        elif bone_name.startswith("wing"):
            flip = bone_name == "wing_right"
            if sy > 2:
                # wing arm bone
                for face in ("front", "back", "right", "left"):
                    paint_scales(cv, faces[face], C["scales"], 4, 4)
                fx, fy, fw, fh = faces["front"]
                cv.rect(fx, fy, fw, 1, C["glow"][2])
                for face in ("top", "bottom"):
                    paint_scales(cv, faces[face], C["scales"], 4, 4)
            else:
                # wing membrane 34x22
                for face in ("front", "back"):
                    x, y, w, h = faces[face]
                    for j in range(h):
                        for i in range(w):
                            t = 0.15 + 0.5 * (i / max(1, w - 1)) + 0.3 * (j / max(1, h - 1))
                            cv.px(x + i, y + j, pick(C["wing"], t), alpha=235)
                    bx = x + (0 if flip else w - 1)
                    by = y
                    for k in range(1, 7):
                        tx = x + (w - 1 if flip else 0)
                        ty = y + (h - 1) * k // 7
                        line(cv, bx, by, tx, ty, C["glow"][1], alpha=255)
                        line(cv, bx, by + 1, tx, ty + 1, C["dark"][0], alpha=255)
                    # tattered lower edge
                    for i in range(0, w, 4):
                        cv.clear(x + i, y + h - 2, 2, 2)
                    for i in range(2, w, 7):
                        cv.clear(x + i, y + h - 4, 2, 4)
                    cv.rect(x, y, w, 1, C["glow"][2], alpha=255)
                for face in ("right", "left", "top", "bottom"):
                    fx, fy, fw, fh = faces[face]
                    cv.rect(fx, fy, fw, fh, C["dark"][1], alpha=255)


# ===========================================================================
# Statue of God (256x256)
# ===========================================================================
STATUE = dict(
    stone=ramp("#1e222c", "#323846", "#4a5262", "#667082", "#8892a6"),
    moss=ramp("#162a16", "#24421e", "#365e2a", "#4e7a38"),
    glow=ramp("#5a0a12", "#8a1018", "#c01820", "#ff2a3a", "#ff9a8a"),
    gold=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040", "#f0d070"),
    dark=ramp("#0c0e14", "#14161e", "#1e222c", "#2a2e3a"),
    eye=dict(lash="#0c0e14", white="#c01820", iris="#ff9a8a", glow="#ffffff"),
)


def paint_statue(cv, geo):
    C = STATUE
    pal = make_pal(dict(
        skin=C["stone"], hair=C["stone"], eye=C["eye"],
        main=C["stone"], second=C["stone"], trim=C["gold"],
        accent=C["glow"], belt=C["dark"],
    ))
    pal["G"] = C["eye"]["glow"]
    pal["g"] = C["glow"][3]
    pal["w"] = C["glow"][2]
    pal["i"] = C["glow"][4]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            front = [
                sym("SSSSSSSS"),
                sym("SSSSSSSS"),
                sym("SSsSSSSS"),
                sym("SSSSSSSS"),
                sym("ssssssss"),
                sym("sSSKKKSS"),
                sym("sSSgGGSs"),
                sym("sSSgGGSs"),
                sym("sSSSSSSS"),
                sym("sSSSsSSS"),
                sym("sSSSssSS"),
                sym("sSSSSSSS"),
                sym("sSKKKKKK"),
                sym("sSKWKWKW"),
                sym("sSKWKWKW"),
                sym("sSKKKKKK"),
                sym("sSSSSSSS"),
                sym("ssSSSSSS"),
            ]
            cv.fit_stamp(faces["front"], front, pal)
            # sides: stone with ear block + cracks
            for face, flip in (("right", False), ("left", True)):
                fx, fy, fw, fh = faces[face]
                cv.vgrad(fx, fy, fw, fh, C["stone"], 0.7, 0.3)
                cv.rect(fx + (fw - 4 if flip else 2), fy + 6, 2, 5, C["stone"][1])
                cv.rect(fx + (fw - 3 if flip else 2), fy + 6, 1, 5, C["stone"][3])
                paint_cracks(cv, faces[face], C["stone"][0], seed=11 + flip, n=3)
                cv.rect(fx, fy, fw, 1, C["stone"][4])
            bx, by, bw, bh = faces["back"]
            cv.vgrad(bx, by, bw, bh, C["stone"], 0.55, 0.25)
            paint_cracks(cv, faces["back"], C["stone"][0], seed=5, n=6)
            # moss at the base of the back
            for i in range(0, bw, 3):
                cv.rect(bx + i, by + bh - 2 - (i % 3), 2, 2 + (i % 3), C["moss"][2])
            paint_cracks(cv, faces["top"], C["stone"][0], seed=7, n=4)
            _paint_bottom(cv, faces["bottom"], pal, C["stone"])
        elif bone_name == "body":
            if sx > 20:
                # torso 24x30
                fx, fy, fw, fh = faces["front"]
                cv.vgrad(fx, fy, fw, fh, C["stone"], 0.75, 0.35)
                # carved pectorals
                for cx in (fx + 6, fx + fw - 7):
                    ellipse_ring(cv, cx, fy + 7, 5, 4, C["stone"][0], 1)
                    cv.rect(cx - 3, fy + 5, 6, 1, C["stone"][4])
                # sternum + abs
                cv.rect(fx + fw // 2, fy + 2, 1, fh - 4, C["stone"][0])
                for j in range(14, 26, 4):
                    cv.rect(fx + 7, fy + j, fw - 14, 1, C["stone"][0])
                    cv.rect(fx + 7, fy + j + 1, fw - 14, 1, C["stone"][3])
                cv.rect(fx + fw // 2 - 1, fy + 14, 2, 12, C["stone"][0])
                # carved belt
                cv.rect(fx, fy + fh - 4, fw, 4, C["stone"][1])
                cv.rect(fx, fy + fh - 4, fw, 1, C["stone"][4])
                cv.rect(fx + fw // 2 - 2, fy + fh - 3, 4, 2, C["gold"][2])
                paint_cracks(cv, faces["front"], C["stone"][0], seed=3, n=5)
                # moss patches
                for (mx, my, mw, mh) in ((2, 24, 4, 4), (18, 20, 4, 5), (10, 27, 5, 3)):
                    cv.rect(fx + mx, fy + my, mw, mh, C["moss"][2])
                    cv.rect(fx + mx, fy + my, mw, 1, C["moss"][3])
                # back
                bx, by, bw, bh = faces["back"]
                cv.vgrad(bx, by, bw, bh, C["stone"], 0.55, 0.25)
                cv.rect(bx + bw // 2, by + 2, 1, bh - 4, C["stone"][0])
                for j in range(6, bh - 4, 6):
                    cv.rect(bx + 4, by + j, bw - 8, 1, C["stone"][0])
                paint_cracks(cv, faces["back"], C["stone"][0], seed=9, n=7)
                for face in ("right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["stone"], 0.6, 0.3)
                    paint_cracks(cv, faces[face], C["stone"][0], seed=13, n=4)
                _paint_top(cv, faces["top"], pal, C["stone"])
                _paint_bottom(cv, faces["bottom"], pal, C["stone"])
            else:
                # waist / hips 28x10x14
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["stone"], 0.7, 0.3)
                    cv.rect(fx, fy + fh - 3, fw, 3, C["stone"][1])
                    cv.rect(fx, fy + fh - 3, fw, 1, C["stone"][4])
                    paint_cracks(cv, faces[face], C["stone"][0], seed=17, n=3)
                _paint_top(cv, faces["top"], pal, C["stone"])
                _paint_bottom(cv, faces["bottom"], pal, C["stone"])
        elif bone_name == "throne_base":
            if sy > 30:
                # tall throne back 36x62x10
                fx, fy, fw, fh = faces["front"]
                cv.vgrad(fx, fy, fw, fh, C["stone"], 0.65, 0.3)
                # side pillars
                for px in (fx + 1, fx + fw - 6):
                    cv.rect(px, fy, 5, fh, C["stone"][1])
                    cv.rect(px, fy, 1, fh, C["stone"][4])
                    cv.rect(px + 4, fy, 1, fh, C["stone"][0])
                    for j in range(4, fh, 8):
                        cv.rect(px + 1, fy + j, 3, 2, C["stone"][3])
                # carved relief panels
                for j in range(6, fh - 8, 14):
                    cv.rect(fx + 8, fy + j, fw - 16, 1, C["stone"][0])
                    cv.rect(fx + 8, fy + j + 1, fw - 16, 1, C["stone"][4])
                    ellipse_ring(cv, fx + fw // 2, fy + j + 7, 5, 4, C["gold"][1], 1)
                    cv.rect(fx + fw // 2 - 1, fy + j + 6, 2, 3, C["gold"][2])
                # top arch
                cv.rect(fx, fy, fw, 2, C["stone"][4])
                paint_cracks(cv, faces["front"], C["stone"][0], seed=21, n=10)
                for (mx, my, mw, mh) in ((3, 52, 6, 8), (26, 44, 6, 10), (14, 57, 8, 4)):
                    cv.rect(fx + mx, fy + my, mw, mh, C["moss"][2])
                    cv.rect(fx + mx, fy + my, mw, 1, C["moss"][3])
                for face in ("back", "right", "left"):
                    fx2, fy2, fw2, fh2 = faces[face]
                    cv.vgrad(fx2, fy2, fw2, fh2, C["stone"], 0.5, 0.25)
                    paint_cracks(cv, faces[face], C["stone"][0], seed=23, n=6)
                _paint_top(cv, faces["top"], pal, C["stone"])
                _paint_bottom(cv, faces["bottom"], pal, C["stone"])
            elif sy > 15:
                # throne armrests 6x26x20
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["stone"], 0.7, 0.3)
                    cv.rect(fx, fy, fw, 2, C["stone"][4])
                    cv.rect(fx, fy + fh - 2, fw, 2, C["stone"][0])
                    paint_cracks(cv, faces[face], C["stone"][0], seed=27, n=3)
                _paint_top(cv, faces["top"], pal, C["stone"])
                _paint_bottom(cv, faces["bottom"], pal, C["stone"])
            else:
                # throne base 36x12x28: stone blocks + steps
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["stone"], 0.75, 0.3)
                    for j in range(0, fh, 4):
                        cv.rect(fx, fy + j, fw, 1, C["stone"][0])
                        cv.rect(fx, fy + j + 1, fw, 1, C["stone"][4])
                    for i in range(0, fw, 8):
                        cv.rect(fx + i, fy, 1, fh, C["stone"][0])
                    paint_cracks(cv, faces[face], C["stone"][0], seed=31, n=5)
                _paint_top(cv, faces["top"], pal, C["stone"])
                _paint_bottom(cv, faces["bottom"], pal, C["stone"])
        elif bone_name == "crown":
            if sx > 10:
                # gold crown 18x8x16
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["gold"], 0.85, 0.4)
                    # crown points
                    for i in range(0, fw, 4):
                        cv.rect(fx + i, fy, 2, 3, C["gold"][4])
                        cv.rect(fx + i, fy + 3, 2, 1, C["gold"][1])
                    # gems
                    for i in range(2, fw, 6):
                        cv.rect(fx + i, fy + 4, 2, 2, C["glow"][3])
                        cv.px(fx + i, fy + 4, C["eye"]["glow"])
                    cv.rect(fx, fy + fh - 1, fw, 1, C["gold"][0])
                _paint_top(cv, faces["top"], pal, C["gold"])
                _paint_bottom(cv, faces["bottom"], pal, C["gold"])
            else:
                # crown orb 6x6x4
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["gold"], 0.9, 0.4)
                    cv.rect(fx + fw // 2 - 1, fy + fh // 2 - 1, 2, 2, C["glow"][3])
                _paint_top(cv, faces["top"], pal, C["gold"])
                _paint_bottom(cv, faces["bottom"], pal, C["gold"])
        elif bone_name in ("rightArm", "leftArm"):
            # stone arms 8x22x10
            for face in ("front", "back", "right", "left"):
                fx, fy, fw, fh = faces[face]
                cv.vgrad(fx, fy, fw, fh, C["stone"], 0.75, 0.35)
                # carved bracelet
                cv.rect(fx, fy + fh - 6, fw, 2, C["gold"][2])
                cv.rect(fx, fy + fh - 6, fw, 1, C["gold"][4])
                cv.rect(fx, fy + fh - 4, fw, 1, C["stone"][0])
                paint_cracks(cv, faces[face], C["stone"][0], seed=37, n=3)
            _paint_top(cv, faces["top"], pal, C["stone"])
            _paint_bottom(cv, faces["bottom"], pal, C["stone"])


# ===========================================================================
# Architect / Baran / Sillad (architect geometry)
# ===========================================================================
ARCHITECT = dict(
    robe=ramp("#5a5a6a", "#8a8a9a", "#b8b8c8", "#e0e0ec", "#ffffff"),
    gold=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040", "#f0d070"),
    glow=ramp("#0a5a7a", "#0a9ac0", "#00d9ff", "#7af0ff", "#e0fbff"),
    skin=ramp("#7a7a8a", "#a0a0b0", "#c8c8d8", "#e8e8f4"),
    hair=ramp("#9a9aaa", "#c8c8d8", "#e8e8f4", "#ffffff"),
    eye=dict(lash="#1a1a2a", white="#00d9ff", iris="#e0fbff", glow="#ffffff"),
    style="robe",
)

BARAN = dict(
    robe=ramp("#2a2a36", "#4a4a5a", "#7a7a8c", "#b0b0c0", "#e8e8f4"),
    gold=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040", "#f0d070"),
    glow=ramp("#5a0a12", "#8a1018", "#c01820", "#ff2a3a", "#ff9a8a"),
    skin=ramp("#3a2a2a", "#5a4040", "#7a5a5a", "#9a7a7a"),
    hair=ramp("#8a8a9a", "#b8b8c8", "#e0e0ec", "#ffffff"),
    eye=dict(lash="#0a0608", white="#c01820", iris="#ff9a8a", glow="#ffffff"),
    style="armor",
)

SILLAD = dict(
    robe=ramp("#3a5a7a", "#5a8ab0", "#8ac0e0", "#c0e4f8", "#f0fbff"),
    gold=ramp("#2a4a6a", "#4a7aa0", "#7ab0d8", "#b0dcf8", "#e8f8ff"),
    glow=ramp("#0a5a7a", "#0a9ac0", "#00d9ff", "#7af0ff", "#e0fbff"),
    skin=ramp("#8a9ab0", "#b0c0d4", "#d0e0f0", "#f0f8ff"),
    hair=ramp("#9ab0c8", "#c8dcf0", "#e8f4ff", "#ffffff"),
    eye=dict(lash="#1a2a3a", white="#00d9ff", iris="#e0fbff", glow="#ffffff"),
    style="armor",
)


def paint_architect(cv, geo, C=ARCHITECT):
    pal = make_pal(dict(
        skin=C["skin"], hair=C["hair"], eye=C["eye"],
        main=C["robe"], second=C["robe"], trim=C["gold"],
        accent=C["glow"], belt=C["gold"],
    ))
    pal["G"] = C["eye"]["glow"]
    pal["g"] = C["glow"][3]
    pal["w"] = C["glow"][2]
    pal["i"] = C["glow"][4]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            front = [
                sym("HHHH", "H"),
                sym("HjHH", "H"),
                sym("HHHH", "H"),
                sym("HHHH", "H"),
                sym("sSSS", "S"),
                sym("sees", "s"),
                sym("swis", "s"),
                sym("sSSS", "S"),
                sym("sSSS", "s"),
                sym("sSSS", "s"),
            ]
            cv.fit_stamp(faces["front"], front, pal)
            for face, flip in (("right", False), ("left", True)):
                paint_hair_block(cv, faces[face], C["hair"], seed=4)
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy + 5, fw, fh - 5, C["skin"][1])
                cv.rect(fx + (fw - 2 if flip else 0), fy + 5, 2, fh - 5, C["hair"][1])
            paint_hair_block(cv, faces["back"], C["hair"], seed=5)
            paint_hair_block(cv, faces["top"], C["hair"], seed=6, vertical=False)
            _paint_bottom(cv, faces["bottom"], pal, C["skin"])
        elif bone_name == "body":
            if sy > 18:
                # upper robe / armour 12x22
                if C["style"] == "robe":
                    rows = [
                        sym("kkkkkk"),
                        sym("klllll"),
                        sym("klTTTT"),
                        sym("klmmmm"),
                        sym("klmggm"),
                        sym("klmmmm"),
                        sym("klmggm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("klmmmm"),
                        sym("kTTTTT"),
                        sym("kkkkkk"),
                    ]
                else:
                    rows = [
                        sym("kkkkkk"),
                        sym("kTTTTT"),
                        sym("kmnnnm"),
                        sym("kmnnnm"),
                        sym("kmnGGn"),
                        sym("kmnGGn"),
                        sym("kmnnnm"),
                        sym("kmnnnm"),
                        sym("kmnnnm"),
                        sym("kmnnnm"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kllnnl"),
                        sym("kTTTTT"),
                        sym("kkkkkk"),
                    ]
                cv.fit_stamp(faces["front"], rows, pal)
                _paint_back(cv, faces["back"], pal, C["robe"], top_trim=C["gold"][2], bottom_belt=True)
                _paint_side(cv, faces["right"], pal, C["robe"])
                _paint_side(cv, faces["left"], pal, C["robe"], flip=True)
                _paint_top(cv, faces["top"], pal, C["robe"])
                _paint_bottom(cv, faces["bottom"], pal, C["robe"])
            else:
                # lower robe 14x16
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["robe"], 0.7, 0.35)
                    for i in range(1, fw - 1, 3):
                        cv.rect(fx + i, fy + 1, 1, fh - 3, C["robe"][1])
                        cv.rect(fx + i + 1, fy + 1, 1, fh - 3, C["robe"][3])
                    cv.rect(fx, fy + fh - 2, fw, 2, C["gold"][2])
                    cv.rect(fx, fy + fh - 2, fw, 1, C["gold"][4])
                    cv.rect(fx, fy, fw, 1, C["robe"][0])
                _paint_top(cv, faces["top"], pal, C["robe"])
                _paint_bottom(cv, faces["bottom"], pal, C["robe"])
        elif bone_name == "halo":
            for face in ("front", "back"):
                x, y, w, h = faces[face]
                cv.clear(x, y, w, h)
                cx, cy = x + w / 2 - 0.5, y + h / 2 - 0.5
                ellipse_ring(cv, cx, cy, w / 2 - 1.5, h / 2 - 1.5, C["gold"][3], 2)
                ellipse_ring(cv, cx, cy, w / 2 - 1.5, h / 2 - 1.5, C["gold"][4], 1)
                ellipse_ring(cv, cx, cy, w / 2 - 4.5, h / 2 - 4.5, C["glow"][3], 1)
                # rays
                for k in range(8):
                    import math
                    a = k * math.pi / 4
                    line(cv, cx + math.cos(a) * (w / 2 - 5), cy + math.sin(a) * (h / 2 - 5),
                         cx + math.cos(a) * (w / 2 - 2), cy + math.sin(a) * (h / 2 - 2), C["gold"][4])
            for face in ("right", "left", "top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["gold"][2])
        elif bone_name.startswith("wing"):
            # feathered wing planes
            for face in ("front", "back"):
                x, y, w, h = faces[face]
                cv.clear(x, y, w, h)
                # feather rows: scalloped white feathers with gold edges
                for j in range(h):
                    for i in range(w):
                        row = j // 3
                        off = (row % 2) * 2
                        fx_ = (i + off) % 4
                        if fx_ == 0:
                            col = C["robe"][2]
                        elif fx_ == 1:
                            col = C["robe"][4]
                        elif fx_ == 2:
                            col = C["robe"][3]
                        else:
                            col = C["robe"][1]
                        cv.px(x + i, y + j, col, alpha=255)
                # gold leading edge + tips
                cv.rect(x, y, w, 1, C["gold"][3])
                cv.rect(x, y, 1, h, C["gold"][2])
                # feather tip cut-outs along the bottom
                for i in range(0, w, 4):
                    cv.clear(x + i, y + h - 2, 2, 2)
                for i in range(2, w, 4):
                    cv.clear(x + i, y + h - 1, 1, 1)
            for face in ("right", "left", "top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["robe"][2])
        elif bone_name in ("rightArm", "leftArm"):
            rows = [
                "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
                "klmk", "klmk", "klmk", "klmk", "klmk", "klmk",
                "kTTk", "klmk", "klmk", "sSSs", "sSSs",
            ]
            for face in ("front", "back", "right", "left"):
                cv.fit_stamp(faces[face], rows, pal)
            _paint_top(cv, faces["top"], pal, C["robe"])
            _paint_bottom(cv, faces["bottom"], pal, C["skin"])


# ===========================================================================
# Itarim Avatar (itarim_avatar geometry)
# ===========================================================================
ITARIM = dict(
    body=ramp("#0a0414", "#160a28", "#261240", "#3a1c60", "#5a2a8a"),
    glow=ramp("#0a5a7a", "#0a9ac0", "#00d9ff", "#7af0ff", "#e0fbff"),
    accent=ramp("#3a1a6a", "#5a2aa0", "#7b2cff", "#b14cff", "#e0b0ff"),
    crown=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040", "#f0d070"),
    skin=ramp("#1a0a30", "#2a1448", "#3e2068", "#5a3488"),
    eye=dict(lash="#05020a", white="#00d9ff", iris="#e0fbff", glow="#ffffff"),
)


def paint_itarim(cv, geo):
    C = ITARIM
    pal = make_pal(dict(
        skin=C["skin"], hair=C["skin"], eye=C["eye"],
        main=C["body"], second=C["accent"], trim=C["glow"],
        accent=C["accent"], belt=C["body"],
    ))
    pal["G"] = C["eye"]["glow"]
    pal["g"] = C["glow"][3]
    pal["w"] = C["glow"][2]
    pal["i"] = C["glow"][4]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            if sx > 10:
                front = [
                    sym("kkkkkk"),
                    sym("kllllk"),
                    sym("klmmmk"),
                    sym("klmggm"),
                    sym("klmggm"),
                    sym("klmmmm"),
                    sym("klmmmm"),
                    sym("klmmmm"),
                    sym("klmmmm"),
                    sym("klmmmm"),
                    sym("klmmmm"),
                    sym("klmmmm"),
                    sym("kkkkkk"),
                ]
                cv.fit_stamp(faces["front"], front, pal)
                # third eye on the forehead
                fx, fy, fw, fh = faces["front"]
                cv.rect(fx + fw // 2 - 1, fy + 3, 2, 2, C["glow"][3])
                cv.px(fx + fw // 2, fy + 3, C["eye"]["glow"])
                for face, flip in (("right", False), ("left", True)):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["body"], 0.55, 0.25)
                    cv.rect(fx, fy, fw, 1, C["accent"][2])
                    cv.rect(fx, fy + fh - 1, fw, 1, C["body"][0])
                    cv.rect(fx + (fw - 2 if flip else 0), fy + 4, 2, 2, C["glow"][3])
                bx, by, bw, bh = faces["back"]
                cv.vgrad(bx, by, bw, bh, C["body"], 0.5, 0.2)
                cv.rect(bx + bw // 2 - 1, by + 1, 2, bh - 2, C["accent"][2])
                cv.rect(bx + bw // 2, by + 1, 1, bh - 2, C["accent"][3])
                _paint_top(cv, faces["top"], pal, C["body"])
                _paint_bottom(cv, faces["bottom"], pal, C["body"])
            else:
                # crown 16x6x4
                for face in ("front", "back", "right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["crown"], 0.85, 0.4)
                    for i in range(0, fw, 4):
                        cv.rect(fx + i, fy, 2, 2, C["crown"][4])
                    for i in range(2, fw, 6):
                        cv.rect(fx + i, fy + 3, 2, 2, C["glow"][3])
                        cv.px(fx + i, fy + 3, C["eye"]["glow"])
                _paint_top(cv, faces["top"], pal, C["crown"])
                _paint_bottom(cv, faces["bottom"], pal, C["crown"])
        elif bone_name == "body":
            if sx > 15:
                # torso 20x28
                fx, fy, fw, fh = faces["front"]
                cv.vgrad(fx, fy, fw, fh, C["body"], 0.6, 0.25)
                # glowing rune lines
                cv.rect(fx + fw // 2 - 1, fy + 2, 2, fh - 4, C["glow"][3])
                cv.rect(fx + fw // 2, fy + 2, 1, fh - 4, C["eye"]["glow"])
                for j in range(4, fh - 2, 5):
                    cv.rect(fx + 3, fy + j, fw - 6, 1, C["accent"][2])
                    cv.rect(fx + 3, fy + j + 1, fw - 6, 1, C["body"][0])
                cv.rect(fx, fy, 1, fh, C["body"][0])
                cv.rect(fx + fw - 1, fy, 1, fh, C["body"][0])
                # back
                bx, by, bw, bh = faces["back"]
                cv.vgrad(bx, by, bw, bh, C["body"], 0.5, 0.2)
                cv.rect(bx + bw // 2 - 1, by + 2, 2, bh - 4, C["accent"][2])
                cv.rect(bx + bw // 2, by + 2, 1, bh - 4, C["accent"][3])
                for j in range(4, bh - 2, 5):
                    cv.rect(bx + 3, by + j, bw - 6, 1, C["accent"][1])
                for face in ("right", "left"):
                    fx, fy, fw, fh = faces[face]
                    cv.vgrad(fx, fy, fw, fh, C["body"], 0.55, 0.25)
                    cv.rect(fx, fy, fw, 1, C["accent"][2])
                    cv.rect(fx, fy + fh - 1, fw, 1, C["body"][0])
                _paint_top(cv, faces["top"], pal, C["body"])
                _paint_bottom(cv, faces["bottom"], pal, C["body"])
            else:
                # chest core 14x12x2
                rows = [
                    sym("kkkkkkk"),
                    sym("kllllll"),
                    sym("klmmmmm"),
                    sym("klmAAAm"),
                    sym("klmAGGg"),
                    sym("klmAGGg"),
                    sym("klmAGGg"),
                    sym("klmAGGg"),
                    sym("klmAAAm"),
                    sym("klmmmmm"),
                    sym("kllllll"),
                    sym("kkkkkkk"),
                ]
                cv.fit_stamp(faces["front"], rows, pal)
                for face in ("back", "right", "left", "top", "bottom"):
                    fx, fy, fw, fh = faces[face]
                    cv.rect(fx, fy, fw, fh, C["body"][1])
        elif bone_name.startswith("arm"):
            # six arms 6x22x6 / 6x20x6
            rows = [
                "kkllk", "kllmk", "kllmk", "kllmk", "kllmk", "kllmk",
                "kllmk", "kllmk", "kllmk", "kllmk", "kllmk", "kllmk",
                "kllmk", "kllmk", "kllmk", "kllmk", "kllmk", "kllmk",
                "kllmk", "kllmk", "kllmk", "kkkkk",
            ]
            # 6-wide arm: dark with glowing rune bands
            rows = [
                "kkllkk", "kllllk", "kllllk", "kllllk", "kllllk", "kllllk",
                "kllllk", "kllllk", "kllllk", "kllllk", "kllllk", "kllllk",
                "kllllk", "kllllk", "kllllk", "kllllk", "kllllk", "kllllk",
                "kllllk", "kllllk", "kllllk", "kkkkkk",
            ]
            for face in ("front", "back", "right", "left"):
                fx, fy, fw, fh = faces[face]
                cv.fit_stamp(faces[face], rows, pal)
                cv.rect(fx + 1, fy + 6, fw - 2, 1, C["glow"][3])
                cv.rect(fx + 1, fy + 12, fw - 2, 1, C["accent"][2])
                cv.rect(fx + 1, fy + fh - 4, fw - 2, 2, C["glow"][2])
                cv.rect(fx + 1, fy + fh - 4, fw - 2, 1, C["eye"]["glow"])
            _paint_top(cv, faces["top"], pal, C["body"])
            _paint_bottom(cv, faces["bottom"], pal, C["body"])
        elif bone_name in ("rightLeg", "leftLeg"):
            rows = [
                "kklllk", "kllllk", "kllllk", "kllllk", "kllllk", "kllllk",
                "kllllk", "kllllk", "kllllk", "kllllk", "kllllk", "kllllk",
                "kllllk", "kllllk", "kllllk", "kllllk", "kllllk", "kllllk",
                "kllllk", "kllllk", "kllllk", "kllllk", "kllllk", "kkkkkk",
            ]
            for face in ("front", "back", "right", "left"):
                fx, fy, fw, fh = faces[face]
                cv.fit_stamp(faces[face], rows, pal)
                cv.rect(fx + 1, fy + 8, fw - 2, 2, C["glow"][3])
                cv.rect(fx + 1, fy + 8, fw - 2, 1, C["eye"]["glow"])
                cv.rect(fx + 1, fy + 16, fw - 2, 1, C["accent"][2])
            _paint_top(cv, faces["top"], pal, C["body"])
            _paint_bottom(cv, faces["bottom"], pal, C["body"])


# ===========================================================================
# Rakan / Thomas Andre (igris geometry variants)
# ===========================================================================
RAKAN = dict(
    armor=ramp("#1a1008", "#33200e", "#5a3a1a", "#8a5a2a", "#b87a3a"),
    trim=ramp("#3a2a1a", "#6a5030", "#a08050", "#d8b880"),
    dark=ramp("#0a0604", "#140c08", "#1e120a", "#2a1a10", "#3a2418"),
    cape=ramp("#120a06", "#241408", "#3a2010", "#52301a", "#6a4024"),
    plume=ramp("#120a06", "#241408", "#3a2010", "#52301a", "#6a4024"),
    gold=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040"),
    glow="#ff5a1e", glow_hi="#ffd0a0",
    skin=ramp("#2a1a10", "#4a3018", "#6a4a24", "#8a6a34"),
    hair=ramp("#120a06", "#241408", "#3a2010", "#52301a"),
    eye=dict(lash="#0a0604", white="#ff5a1e", iris="#ffd0a0", glow="#ffffff"),
    main=ramp("#0a0604", "#140c08", "#1e120a", "#2a1a10", "#3a2418"),
    second=ramp("#1a1008", "#33200e", "#5a3a1a", "#8a5a2a"),
    accent=ramp("#3a2410", "#a07028", "#d0a040"),
    belt=ramp("#0a0604", "#140c08", "#1e120a"),
    bare_head=True,
)

ANDRE = dict(
    armor=ramp("#1a0608", "#33100e", "#5a1a18", "#8a2a22", "#b83a2a"),
    trim=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040"),
    dark=ramp("#08080c", "#101018", "#181822", "#22222e", "#2e2e3c"),
    cape=ramp("#120406", "#24080a", "#3a0c10", "#521016", "#6a141c"),
    plume=ramp("#6a4a1a", "#a0782a", "#d0a040", "#f0c860", "#fff0a0"),
    gold=ramp("#3a2410", "#6a4418", "#a07028", "#d0a040"),
    glow="#ff8a1e", glow_hi="#ffe0a0",
    skin=ramp("#6a4a32", "#8a6244", "#a87a56", "#c89a72"),
    hair=ramp("#6a4a1a", "#a0782a", "#d0a040", "#f0c860"),
    eye=dict(lash="#0a0604", white="#ffb03a", iris="#ffe0a0", glow="#ffffff"),
    main=ramp("#08080c", "#101018", "#181822", "#22222e", "#2e2e3c"),
    second=ramp("#1a0608", "#33100e", "#5a1a18", "#8a2a22"),
    accent=ramp("#3a2410", "#a07028", "#d0a040"),
    belt=ramp("#08080c", "#101018", "#181822"),
    bare_head=True,
)


def paint_igris_variant(cv, geo, C):
    """Igris rig with a bare head (Rakan, Thomas Andre)."""
    if not C.get("bare_head"):
        paint_igris(cv, geo, C)
        return
    pal = make_pal(C)
    pal["G"] = C["glow"]
    pal["K"] = C["dark"][0]
    pal["r"] = C["armor"][2]
    pal["R"] = C["armor"][3]
    for bone_name, cube, faces in iter_cubes(geo):
        sx, sy, sz = cube["size"]
        if bone_name == "head":
            cv.fit_stamp(faces["front"], FACE_TEMPLATES["male_swept"], pal)
            cv.fit_stamp(faces["right"], HAIR_TEMPLATES["short"]["side"], pal)
            cv.fit_stamp(faces["left"], HAIR_TEMPLATES["short"]["side"], pal, flip=True)
            cv.fit_stamp(faces["back"], HAIR_TEMPLATES["short"]["back"], pal)
            cv.fit_stamp(faces["top"], HAIR_TEMPLATES["short"]["top"], pal)
            _paint_bottom(cv, faces["bottom"], pal, C["skin"])
        elif bone_name == "plume":
            # treat the plume cubes as a mane / hair tuft
            for face in ("front", "back", "right", "left"):
                paint_hair_block(cv, faces[face], C["hair"], seed=7)
            for face in ("top", "bottom"):
                fx, fy, fw, fh = faces[face]
                cv.rect(fx, fy, fw, fh, C["hair"][1])
        elif bone_name == "body" and sx < 10.5:
            # bare/armoured torso: use the humanoid torso template
            rows = TORSO_TEMPLATES["armor"] if C is ANDRE else TORSO_TEMPLATES["bare"]
            cv.fit_stamp(faces["front"], rows, pal)
            _paint_back(cv, faces["back"], pal, C["armor"], top_trim=C["armor"][0], bottom_belt=True)
            _paint_side(cv, faces["right"], pal, C["armor"])
            _paint_side(cv, faces["left"], pal, C["armor"], flip=True)
            _paint_top(cv, faces["top"], pal, C["armor"])
            _paint_bottom(cv, faces["bottom"], pal, C["armor"])
        else:
            # reuse the igris painter for this single cube by painting a mini geo
            mini = {"bones": [{"name": bone_name, "cubes": [cube]}]}
            paint_igris(cv, mini, C)


# ===========================================================================
# registry
# ===========================================================================
MONSTER_PAINTERS = {
    "beru": lambda cv, geo: paint_beru(cv, geo, BERU),
    "shadow_beru": lambda cv, geo: paint_beru(cv, geo, SHADOW_BERU),
    "kasaka": lambda cv, geo: paint_kasaka(cv, geo, KASAKA),
    "cerberus": lambda cv, geo: paint_kasaka(cv, geo, CERBERUS),
    "antares_ender_dragon": paint_antares,
    "statue_of_god": paint_statue,
    "architect": lambda cv, geo: paint_architect(cv, geo, ARCHITECT),
    "baran": lambda cv, geo: paint_architect(cv, geo, BARAN),
    "sillad": lambda cv, geo: paint_architect(cv, geo, SILLAD),
    "itarim_avatar": paint_itarim,
    "rakan": lambda cv, geo: paint_igris_variant(cv, geo, RAKAN),
    "thomas_andre": lambda cv, geo: paint_igris_variant(cv, geo, ANDRE),
}
