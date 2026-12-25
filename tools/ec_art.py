"""Template-driven HD pixel-art pipeline for Solo Leveling entity textures.

Every rigged geometry in ``SoloLeveling_RP/models/entity`` uses Bedrock box-UV
cubes.  This module resolves the six faces of each cube (top / bottom / right
/ front / left / back) and paints them from reusable ASCII pixel-art templates
(humanoid face, torso, limbs, hair, armour, scales, wings...) filled with
per-character hue-shifted palettes.

Design rules (Blockbench Minecraft style guide):
  * light comes from the top-left; top/front faces are brighter than bottom/back
  * discrete colour ramps, no noisy speckle, no pillow shading
  * crisp 1:1 texels (no mixels), transparent atlas space stays transparent
  * every character gets a distinct silhouette read: face, outfit, trim, glow

Run from repo root:  python tools/gen_hd_textures.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RP = ROOT / "SoloLeveling_RP"


# ---------------------------------------------------------------------------
# colour helpers
# ---------------------------------------------------------------------------
def hx(s):
    s = s.lstrip("#")
    if len(s) == 6:
        return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), int(s[6:8], 16))


def ramp(*hexes):
    """Colour ramp ordered dark -> light."""
    return [hx(h) for h in hexes]


def mixc(a, b, t):
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(4))


def shade(c, f):
    return (
        max(0, min(255, int(round(c[0] * f)))),
        max(0, min(255, int(round(c[1] * f)))),
        max(0, min(255, int(round(c[2] * f)))),
        c[3] if len(c) > 3 else 255,
    )


def pick(rmp, t):
    t = max(0.0, min(1.0, t))
    return rmp[min(len(rmp) - 1, int(round(t * (len(rmp) - 1))))]


def sym(half, center=""):
    """Mirror a half-row around an optional centre column."""
    return half + center + half[::-1]


# ---------------------------------------------------------------------------
# pixel canvas
# ---------------------------------------------------------------------------
class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), dtype=np.uint8)

    @staticmethod
    def _c(col):
        return hx(col) if isinstance(col, str) else col

    def px(self, x, y, col, alpha=None):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            c = self._c(col)
            self.a[y, x, :3] = c[:3]
            self.a[y, x, 3] = c[3] if alpha is None else alpha

    def rect(self, x, y, w, h, col, alpha=None):
        c = self._c(col)
        x0, y0 = max(0, int(x)), max(0, int(y))
        x1, y1 = min(self.w, int(x + w)), min(self.h, int(y + h))
        if x1 <= x0 or y1 <= y0:
            return
        self.a[y0:y1, x0:x1, :3] = c[:3]
        self.a[y0:y1, x0:x1, 3] = c[3] if alpha is None else alpha

    def clear(self, x, y, w, h):
        x0, y0 = max(0, int(x)), max(0, int(y))
        x1, y1 = min(self.w, int(x + w)), min(self.h, int(y + h))
        if x1 > x0 and y1 > y0:
            self.a[y0:y1, x0:x1, 3] = 0

    def stamp(self, x, y, rows, pal, flip=False):
        for j, row in enumerate(rows):
            if flip:
                row = row[::-1]
            for i, ch in enumerate(row):
                if ch in pal:
                    self.px(x + i, y + j, pal[ch])

    def fit_stamp(self, rect, rows, pal, flip=False):
        """Stamp a template centred inside rect=(x, y, w, h)."""
        x, y, w, h = rect
        th, tw = len(rows), len(rows[0])
        ox = x + max(0, (w - tw) // 2)
        oy = y + max(0, (h - th) // 2)
        self.stamp(ox, oy, rows, pal, flip)

    def vgrad(self, x, y, w, h, rmp, top=0.0, bottom=1.0):
        for j in range(h):
            t = top + (bottom - top) * (j / max(1, h - 1))
            self.rect(x, y + j, w, 1, pick(rmp, t))

    def hgrad(self, x, y, w, h, rmp, left=0.0, right=1.0):
        for i in range(w):
            t = left + (right - left) * (i / max(1, w - 1))
            self.rect(x + i, y, 1, h, pick(rmp, t))

    def outline(self, x, y, w, h, col):
        self.rect(x, y, w, 1, col)
        self.rect(x, y + h - 1, w, 1, col)
        self.rect(x, y, 1, h, col)
        self.rect(x + w - 1, y, 1, h, col)

    def dither(self, x, y, w, h, c1, c2, phase=0):
        for j in range(h):
            for i in range(w):
                self.px(x + i, y + j, c1 if (i + j + phase) % 2 == 0 else c2)

    def to_image(self):
        return Image.fromarray(self.a, "RGBA")


# ---------------------------------------------------------------------------
# geometry helpers
# ---------------------------------------------------------------------------
def load_geo(stem):
    p = RP / "models" / "entity" / f"{stem}.geo.json"
    return json.loads(p.read_text(encoding="utf-8"))["minecraft:geometry"][0]


def box_faces(uv, size):
    """Resolve the six box-UV faces of a cube -> {face: (x, y, w, h)}.

    Net layout (Blockbench): [right][front][left][back] with [top][bottom]
    above the front/left cells.  Fractional cube sizes round at the face
    boundaries so the footprint always stays inside the packed rectangle.
    """
    u, v = float(uv[0]), float(uv[1])
    sx, sy, sz = size
    xs = [u, u + sz, u + sz + sx, u + 2 * sz + sx, u + 2 * sz + 2 * sx]
    ys = [v, v + sz, v + sz + sy]
    X = [int(round(x)) for x in xs]
    Y = [int(round(y)) for y in ys]
    return {
        "right":  (X[0], Y[1], X[1] - X[0], Y[2] - Y[1]),
        "front":  (X[1], Y[1], X[2] - X[1], Y[2] - Y[1]),
        "left":   (X[2], Y[1], X[3] - X[2], Y[2] - Y[1]),
        "back":   (X[3], Y[1], X[4] - X[3], Y[2] - Y[1]),
        "top":    (X[1], Y[0], X[2] - X[1], Y[1] - Y[0]),
        "bottom": (X[2], Y[0], X[3] - X[2], Y[1] - Y[0]),
    }


def iter_cubes(geo):
    for bone in geo["bones"]:
        for cube in bone.get("cubes", []):
            if isinstance(cube.get("uv"), (list, tuple)):
                yield bone["name"], cube, box_faces(cube["uv"], cube["size"])


# ---------------------------------------------------------------------------
# reusable ASCII templates
# ---------------------------------------------------------------------------
# Palette letters
#   skin   s shadow  S mid  c light  C highlight
#   hair   h dark    H mid  j light  J highlight
#   eyes   e lash    w white  i iris  g glow
#   main   k darkest l dark   m mid   n light  o highlight
#   second p darkest q dark   r mid   t light
#   trim   t dark    T mid    u light U highlight   (t reused only where no second ramp)
#   accent a dark    A mid    Z light
#   belt   b dark    B mid    d light
#   misc   M mouth   N nose   f/F beard  x/X mask  v/V tusk  G glow

FACE_TEMPLATES = {
    # 8x8 male face with bangs (Jinwoo, Jinho, Jinchul, Goto, Woo...)
    "male_bangs": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "HHHHHHHH",
        "seessees",
        "swissiws",
        "sSSNNSSs",
        "sSSMMSSs",
    ],
    # 8x8 male face, swept-back hair / exposed forehead (Jinwoo alt, Andre)
    "male_swept": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HhHHHHhH",
        "sSSSSSSs",
        "seessees",
        "swissiws",
        "sSSNNSSs",
        "sSSMMSSs",
    ],
    # 8x8 female face, soft eyes, hair framing the cheeks
    "female_soft": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "HHHHHHHH",
        "HeesseeH",
        "HwissiwH",
        "HSSssSSH",
        "HSSMMSSH",
    ],
    # 8x8 veteran with beard and moustache
    "old_beard": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "sSSSSSSs",
        "seessees",
        "swissiws",
        "sFFFFFFs",
        "sFFMMFFs",
    ],
    # 8x8 masked assassin (Kang Taeshik)
    "masked": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "xxxxxxxx",
        "xeexxeex",
        "xwixxiwx",
        "xxxxxxxx",
        "xxxxxxxx",
    ],
    # 8x8 orc / monster face with tusks and glowing eyes
    "orc": [
        "SSSSSSSS",
        "SsSSSSsS",
        "SSSSSSSS",
        "SSSSSSSS",
        "seessees",
        "sgiSSigs",
        "sSSNNSSs",
        "sSvMMvSs",
    ],
    # 8x8 shadow soldier: void face with glowing violet eyes
    "shadow": [
        "kkkkkkkk",
        "klkkkklk",
        "kkkkkkkk",
        "kkkkkkkk",
        "kggkkggk",
        "kggkkggk",
        "kllllllk",
        "kllllllk",
    ],
    # 8x9 knight helmet (Igris)
    "helmet": [
        "rRRRRRRr",
        "RRrRRrRR",
        "RRRRRRRR",
        "rrrrrrrr",
        "rKKKKKKr",
        "rKGGGGKr",
        "rrruuurr",
        "rRRrrRRr",
        "rrrrrrrr",
    ],
    # 8x8 hooded / masked face (Baruka ice elf, hooded NPCs)
    "hooded": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "HssssssH",
        "HseesseeH"[:8],
        "HswissiwH"[:8],
        "HsSSNNSSH"[:8],
        "HssssssH",
    ],
    # 8x8 pale elf face (Baruka)
    "elf": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "sSSSSSSs",
        "seessees",
        "sgissigs",
        "sSSNNSSs",
        "sSSMMSSs",
    ],
    # 8x8 serene statue / architect face
    "serene": [
        "HHHHHHHH",
        "HjHHHHjH",
        "HHHHHHHH",
        "sSSSSSSs",
        "seessees",
        "sgissigs",
        "sSSNNSSs",
        "sSSMMSSs",
    ],
}

# 7x7 female face (Sung Jinah)
FACE_JINAH = [
    "HHHHHHH",
    "HjHHHjH",
    "HHHHHHH",
    "seesees",
    "swiSiws",
    "sSSsSSs",
    "sSSMMSs",
]

# 8x12 torso templates
TORSO_TEMPLATES = {
    # open jacket over shirt + tie
    "suit": [
        "kkkkkkkk",
        "kllwwllk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "kllwwllk",
        "kbbddbbk",
        "kkkkkkkk",
    ],
    # buttoned shirt
    "shirt": [
        "kkkkkkkk",
        "kllmmllk",
        "kllmmllk",
        "klluullk",
        "kllmmllk",
        "kllmmllk",
        "klluullk",
        "kllmmllk",
        "kllmmllk",
        "klluullk",
        "kbbddbbk",
        "kkkkkkkk",
    ],
    # plate cuirass with core gem
    "armor": [
        "kkkkkkkk",
        "kttttttk",
        "kmmnnmmk",
        "kmmnnmmk",
        "kmmnnmmk",
        "kmmggmmk",
        "kmmnnmmk",
        "kmmnnmmk",
        "kmmnnmmk",
        "kllnnllk",
        "kttttttk",
        "kbbddbbk",
    ],
    # long robe with collar trim and sash
    "robe": [
        "kkkkkkkk",
        "kllmmllk",
        "klmttmlk",
        "klmmmmmk",
        "klmmmmmk",
        "klmmmmmk",
        "klmmmmmk",
        "klmmmmmk",
        "klmmmmmk",
        "kttttttk",
        "kllmmllk",
        "kkkkkkkk",
    ],
    # shadow / void body with glowing core
    "shadow": [
        "kkkkkkkk",
        "kllmmllk",
        "klmggmlk",
        "klmggmlk",
        "kllmmllk",
        "kllmmllk",
        "klmmmmmk",
        "klmmmmmk",
        "kllmmllk",
        "kttttttk",
        "kllmmllk",
        "kkkkkkkk",
    ],
    # school uniform: vest open over white shirt + ribbon
    "uniform": [
        "kkkkkkkk",
        "kllwwllk",
        "klmAAmlk",
        "klmAAmlk",
        "klmwwmlk",
        "klmwwmlk",
        "klmwwmlk",
        "klmwwmlk",
        "klmwwmlk",
        "kttttttk",
        "kkkkkkkk",
        "kkkkkkkk",
    ],
    # bare chest / fur harness (Rakan, Andre)
    "bare": [
        "kkkkkkkk",
        "kllmmllk",
        "klmnnmlk",
        "klmnnmlk",
        "klmnnmlk",
        "klmnnmlk",
        "klmnnmlk",
        "klmnnmlk",
        "klmnnmlk",
        "kttttttk",
        "kbbddbbk",
        "kkkkkkkk",
    ],
    # high-collar coat (Jinwoo outer)
    "coat": [
        "kkkkkkkk",
        "kllmmllk",
        "klmttmlk",
        "klmttmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "klmAAmlk",
        "kllmmllk",
        "kbbddbbk",
        "kkkkkkkk",
    ],
}

# 4x12 limb templates
ARM_TEMPLATES = {
    "sleeve": [
        "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "kttk", "sSSs", "sSSs",
    ],
    "armor": [
        "tttt", "mnnm", "mnnm", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "tttt", "mnnm", "kllk",
    ],
    "robe": [
        "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "kttk", "kllk", "sSSs",
    ],
    "shadow": [
        "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "kttk", "kllk", "kllk",
    ],
    "bare": [
        "kllk", "klmk", "klmk", "sSSs", "sSSs", "sSSs",
        "sSSs", "sSSs", "sSSs", "sSSs", "sSSs", "sSSs",
    ],
    "fur": [
        "tttt", "mnnm", "mnnm", "sSSs", "sSSs", "sSSs",
        "sSSs", "sSSs", "sSSs", "tttt", "sSSs", "sSSs",
    ],
}

LEG_TEMPLATES = {
    "pants": [
        "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "tttt", "bBBb", "bbbb",
    ],
    "armor": [
        "kllk", "klmk", "klmk", "klmk", "tttt", "mnnm",
        "klmk", "klmk", "klmk", "tttt", "mnnm", "kkkk",
    ],
    "shadow": [
        "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "kttk", "kllk", "kkkk",
    ],
    "skirt": [
        "sSSs", "sSSs", "sSSs", "sSSs", "sSSs", "sSSs",
        "sSSs", "sSSs", "sSSs", "tttt", "bBBb", "bbbb",
    ],
    "robe": [
        "kllk", "klmk", "klmk", "klmk", "klmk", "klmk",
        "klmk", "klmk", "klmk", "kttk", "kllk", "kkkk",
    ],
}

# hair side / back / top templates (8x8)
HAIR_TEMPLATES = {
    "short": {
        "back": [
            "HHHHHHHH", "HjHHHHjH", "HHjHHjHH", "HHHHHHHH",
            "HHjHHjHH", "HHHHHHHH", "hHHHHHHh", "hhHHHHhh",
        ],
        "side": [
            "HHHHHHHH", "HjHHHHjH", "HHHHHHHH", "HHHHHHHH",
            "sHHHHHHs", "sSSHHSSs", "sSSSSSSs", "ssSSSSss",
        ],
        "top": [
            "HHHHHHHH", "HjHHHHjH", "HHjHHjHH", "HHHHHHHH",
            "HHjHHjHH", "HHHHHHHH", "HjHHHHjH", "HHHHHHHH",
        ],
    },
    "spiky": {
        "back": [
            "HhHHHHhH", "HHjHHjHH", "HhHHHHhH", "HHHjjHHH",
            "HHhHHhHH", "HhHHHHhH", "hHHHHHHh", "hhHHHHhh",
        ],
        "side": [
            "HhHHHHhH", "HHjHHjHH", "HhHHHHhH", "HHHHHHHH",
            "sHHHHHHs", "sSSHHSSs", "sSSSSSSs", "ssSSSSss",
        ],
        "top": [
            "HhHHHHhH", "HHjHHjHH", "HhHHHHhH", "HHHjjHHH",
            "HHhHHhHH", "HhHHHHhH", "HHjHHjHH", "HhHHHHhH",
        ],
    },
    "long": {
        "back": [
            "HHHHHHHH", "HjHHHHjH", "HHjHHjHH", "HHHHHHHH",
            "HHjHHjHH", "HHHHHHHH", "HjHHHHjH", "HHHHHHHH",
        ],
        "side": [
            "HHHHHHHH", "HjHHHHjH", "HHHHHHHH", "HHHHHHHH",
            "HHHHHHHH", "HHsSSSSH", "HHsSSSSH", "HHssSSsH",
        ],
        "top": [
            "HHHHHHHH", "HjHHHHjH", "HHjHHjHH", "HHHHHHHH",
            "HHjHHjHH", "HHHHHHHH", "HjHHHHjH", "HHHHHHHH",
        ],
    },
    "bald": {
        "back": [
            "sSSSSSSs", "sSSSSSSs", "sSSSSSSs", "sSSSSSSs",
            "sSSSSSSs", "sSSSSSSs", "ssSSSSss", "ssSSSSss",
        ],
        "side": [
            "sSSSSSSs", "sSSSSSSs", "sSSSSSSs", "sSSSSSSs",
            "sSSSSSSs", "sSSSSSSs", "sSSSSSSs", "ssSSSSss",
        ],
        "top": [
            "sSSSSSSs", "sSSSSSSs", "sSSSSSSs", "sSSSSSSs",
            "sSSSSSSs", "sSSSSSSs", "sSSSSSSs", "sSSSSSSs",
        ],
    },
}


# ---------------------------------------------------------------------------
# palette builder
# ---------------------------------------------------------------------------
def make_pal(cfg):
    """Build the template palette dict from a character config."""
    skin = cfg["skin"]
    hair = cfg["hair"]
    eye = cfg["eye"]
    main = cfg["main"]
    second = cfg.get("second", main)
    trim = cfg["trim"]
    accent = cfg["accent"]
    belt = cfg.get("belt", trim)
    pal = {
        "s": skin[0], "S": skin[1], "c": skin[2], "C": skin[3],
        "h": hair[0], "H": hair[1], "j": hair[2], "J": hair[3],
        "e": eye["lash"], "w": eye["white"], "i": eye["iris"], "g": eye["glow"],
        "k": main[0], "l": main[1], "m": main[2], "n": main[3], "o": main[4] if len(main) > 4 else main[3],
        "p": second[0], "q": second[1], "r": second[2], "t": second[3], "R": second[3],
        "T": trim[1], "u": trim[2], "U": trim[3],
        "a": accent[0], "A": accent[1], "Z": accent[2],
        "b": belt[0], "B": belt[1], "d": belt[2],
        "M": cfg.get("mouth", skin[0]),
        "N": cfg.get("nose", skin[0]),
        "f": cfg.get("beard", hair)[0], "F": cfg.get("beard", hair)[1],
        "x": cfg.get("mask", main)[0], "X": cfg.get("mask", main)[1],
        "v": cfg.get("tusk", trim)[2], "V": cfg.get("tusk", trim)[3],
        "G": cfg.get("glow", eye["glow"]),
    }
    # trim dark shares the letter 't' with second light; keep trim[0] available as 'T0'
    pal["T0"] = trim[0]
    return pal


# ---------------------------------------------------------------------------
# generic humanoid painter (8x8 head, 8x12 torso, 4x12 limbs)
# ---------------------------------------------------------------------------
def _paint_back(cv, rect, pal, main, top_trim=None, bottom_belt=False, seam=True):
    x, y, w, h = rect
    cv.vgrad(x, y, w, h, main, 0.55, 0.25)
    # left edge shadow, right edge light (top-left light source)
    cv.rect(x, y, 1, h, main[0])
    cv.rect(x + w - 1, y, 1, h, main[min(len(main) - 1, 2)])
    if seam and w >= 4:
        cx = x + w // 2
        cv.rect(cx, y + 1, 1, h - 2, main[0])
    if top_trim:
        cv.rect(x, y, w, 1, top_trim)
    if bottom_belt:
        cv.rect(x, y + h - 2, w, 1, pal["b"])
        cv.rect(x, y + h - 1, w, 1, pal["b"])


def _paint_side(cv, rect, pal, main, flip=False):
    x, y, w, h = rect
    cv.vgrad(x, y, w, h, main, 0.6, 0.3)
    # front edge is on the right for the right face, left for the left face
    if flip:
        cv.rect(x, y, 1, h, main[min(len(main) - 1, 2)])
        cv.rect(x + w - 1, y, 1, h, main[0])
    else:
        cv.rect(x, y, 1, h, main[0])
        cv.rect(x + w - 1, y, 1, h, main[min(len(main) - 1, 2)])


def _paint_top(cv, rect, pal, main):
    x, y, w, h = rect
    cv.rect(x, y, w, h, main[min(len(main) - 1, 2)])
    cv.rect(x, y, w, 1, main[min(len(main) - 1, 3)])
    cv.rect(x, y, 1, h, main[min(len(main) - 1, 3)])


def _paint_bottom(cv, rect, pal, main):
    x, y, w, h = rect
    cv.rect(x, y, w, h, main[0])


def paint_humanoid(cv, geo, cfg):
    pal = make_pal(cfg)
    main = cfg["main"]
    face_rows = FACE_TEMPLATES[cfg["face"]] if isinstance(cfg["face"], str) else cfg["face"]
    hair = HAIR_TEMPLATES[cfg.get("hair_style", "short")]
    torso_rows = TORSO_TEMPLATES[cfg["torso"]]
    arm_rows = ARM_TEMPLATES[cfg["arm"]]
    leg_rows = LEG_TEMPLATES[cfg["leg"]]
    extras = cfg.get("extras", {})

    for bone_name, cube, faces in iter_cubes(geo):
        if bone_name == "head":
            # front face
            cv.fit_stamp(faces["front"], face_rows, pal)
            # sides / back / top / bottom
            cv.fit_stamp(faces["right"], hair["side"], pal, flip=False)
            cv.fit_stamp(faces["left"], hair["side"], pal, flip=True)
            cv.fit_stamp(faces["back"], hair["back"], pal)
            cv.fit_stamp(faces["top"], hair["top"], pal)
            _paint_bottom(cv, faces["bottom"], pal, cfg["skin"])
        elif bone_name == "body":
            cv.fit_stamp(faces["front"], torso_rows, pal)
            _paint_back(cv, faces["back"], pal, main, top_trim=main[0], bottom_belt=True)
            _paint_side(cv, faces["right"], pal, main)
            _paint_side(cv, faces["left"], pal, main, flip=True)
            _paint_top(cv, faces["top"], pal, main)
            _paint_bottom(cv, faces["bottom"], pal, main)
        elif bone_name in ("rightArm", "leftArm"):
            cv.fit_stamp(faces["front"], arm_rows, pal)
            cv.fit_stamp(faces["back"], arm_rows, pal)
            cv.fit_stamp(faces["right"], arm_rows, pal)
            cv.fit_stamp(faces["left"], arm_rows, pal)
            _paint_top(cv, faces["top"], pal, main)
            _paint_bottom(cv, faces["bottom"], pal, main)
        elif bone_name in ("rightLeg", "leftLeg"):
            cv.fit_stamp(faces["front"], leg_rows, pal)
            cv.fit_stamp(faces["back"], leg_rows, pal)
            cv.fit_stamp(faces["right"], leg_rows, pal)
            cv.fit_stamp(faces["left"], leg_rows, pal)
            _paint_top(cv, faces["top"], pal, main)
            _paint_bottom(cv, faces["bottom"], pal, main)
        elif bone_name in extras:
            extras[bone_name](cv, faces, cube, pal, cfg)
        else:
            for rect in faces.values():
                cv.rect(*rect, main[1])
