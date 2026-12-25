"""Regenerate SoloLeveling_RP entity client JSONs with correct geometry refs,
HD textures and wired animation controllers.

Run from repo root:  python tools/gen_client_entities.py

Notes
-----
* Every ``geometry`` reference is validated against the identifiers actually
  defined in models/entity/*.geo.json (the v1.0.0 pack shipped 9 dangling
  references -> invisible mobs).
* Every humanoid/boss gets the ``sl.boss_core`` controller (idle breathing,
  attack telegraph, hurt stagger blended smoothly), peaceful NPCs get
  ``sl.npc_idle``, Antares additionally flaps its wings via ``sl.dragon_wings``,
  Kasaka uses its own coil/jaw controller, Jinwoo uses the full combat set.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RP = ROOT / "SoloLeveling_RP"

# ---------------------------------------------------------------------------
# geometry actually defined in the pack
# ---------------------------------------------------------------------------
defined_geo = {}
for p in (RP / "models" / "entity").glob("*.geo.json"):
    d = json.loads(p.read_text(encoding="utf-8"))
    for g in d["minecraft:geometry"]:
        defined_geo[g["description"]["identifier"]] = p.name

# entity id -> (geometry, controller list)
WIRING = {
    # ---- bosses (boss_core) ----
    "sl:igris":               ("geometry.sl.igris_highpoly",            ["boss_core"]),
    "sl:kasaka":              ("geometry.sl.kasaka_highpoly",          ["kasaka_core"]),
    "sl:beru":                ("geometry.sl.beru_highpoly",            ["boss_core"]),
    "sl:baruka":              ("geometry.sl.shadow_soldier_lowpoly",   ["boss_core"]),
    "sl:statue_of_god":       ("geometry.sl.statue_of_god_highpoly",   ["boss_core"]),
    "sl:architect":           ("geometry.sl.architect_highpoly",       ["boss_core"]),
    "sl:baran":              ("geometry.sl.architect_highpoly",       ["boss_core"]),
    "sl:tusk":               ("geometry.sl.shadow_soldier_lowpoly",   ["boss_core"]),
    "sl:sillad":             ("geometry.sl.architect_highpoly",       ["boss_core"]),
    "sl:rakan":              ("geometry.sl.igris_highpoly",           ["boss_core"]),
    "sl:cerberus":           ("geometry.sl.kasaka_highpoly",          ["boss_core"]),
    "sl:kang_taeshik":       ("geometry.sl.shadow_soldier_lowpoly",   ["boss_core"]),
    "sl:goto_ryuji":         ("geometry.sl.shadow_soldier_lowpoly",   ["boss_core"]),
    "sl:thomas_andre":       ("geometry.sl.igris_highpoly",           ["boss_core"]),
    "sl:itarim_avatar":      ("geometry.sl.itarim_avatar_highpoly",   ["boss_core"]),
    "sl:antares_ender_dragon": ("geometry.sl.antares_ender_dragon_highpoly", ["boss_core", "dragon_wings"]),
    # ---- hunter / civilian NPCs (peaceful) ----
    "sl:cha_haein":           ("geometry.sl.shadow_soldier_lowpoly",  ["npc_idle"]),
    "sl:lee_joohee":          ("geometry.sl.shadow_soldier_lowpoly",  ["npc_idle"]),
    "sl:song_chiyul":         ("geometry.sl.shadow_soldier_lowpoly",  ["npc_idle"]),
    "sl:yoo_jinho":           ("geometry.sl.shadow_soldier_lowpoly",  ["npc_idle"]),
    "sl:woo_jinchul":         ("geometry.sl.shadow_soldier_lowpoly",  ["npc_idle"]),
    "sl:hwang_dongsoo":       ("geometry.sl.shadow_soldier_lowpoly",  ["npc_idle"]),
    # ---- new story entities ----
    "sl:jinwoo":              ("geometry.sl.jinwoo_highpoly",          ["jinwoo_core"]),
    "sl:sung_jinah":          ("geometry.sl.sung_jinah",               ["npc_idle"]),
    "sl:shadow_soldier":      ("geometry.sl.shadow_soldier_lowpoly",   ["npc_idle"]),
    # ---- ARISE shadow commanders (separate BP entities so they never inherit boss aggro) ----
    "sl:shadow_igris":        ("geometry.sl.igris_highpoly",           ["boss_core"], "shadow_igris"),
    "sl:shadow_tusk":         ("geometry.sl.shadow_soldier_lowpoly",   ["npc_idle"], "shadow_tusk"),
    "sl:shadow_beru":         ("geometry.sl.beru_highpoly",            ["boss_core"], "shadow_beru"),
}

EGG_DEFAULTS = {
    "sl:jinwoo":         ("#0B0C10", "#00D9FF"),
    "sl:sung_jinah":     ("#F5E6D6", "#3A2A5A"),
    "sl:shadow_soldier": ("#0B0A14", "#7B2CFF"),
    "sl:shadow_igris":   ("#2D0A0A", "#C22D2D"),
    "sl:shadow_tusk":    ("#170F2B", "#FF5A1E"),
    "sl:shadow_beru":    ("#08040F", "#7B2CFF"),
}


def build_client(identifier, geo, controllers, egg, texture_stem=None):
    anims = {}
    animate = []
    # Every animation a controller plays must be registered here under the
    # short name the controller uses; controllers themselves are mapped like
    # animations and listed in scripts.animate as plain shortname strings.
    for c in controllers:
        if c == "boss_core":
            anims.update({
                "boss_core": "controller.animation.sl.boss_core",
                "idle_breathe": "animation.sl.boss.idle_breathe",
                "heavy_telegraph": "animation.sl.boss.heavy_telegraph",
                "lunge_telegraph": "animation.sl.boss.lunge_telegraph",
                "stagger": "animation.sl.boss.stagger",
                "six_arm_focus": "animation.sl.itarim.six_arm_focus",
            })
            animate.append("boss_core")
        elif c == "kasaka_core":
            anims.update({
                "kasaka_core": "controller.animation.sl.kasaka_core",
                "idle_breathe": "animation.sl.boss.idle_breathe",
                "coil_hiss": "animation.sl.kasaka.coil_hiss",
                "venom_bite": "animation.sl.kasaka.venom_bite",
                "stagger": "animation.sl.boss.stagger",
            })
            animate.append("kasaka_core")
        elif c == "npc_idle":
            anims.update({
                "npc_idle": "controller.animation.sl.npc_idle",
                "npc_idle_breathe": "animation.sl.npc.idle_breathe",
                "npc_hit_react": "animation.sl.npc.hit_react",
            })
            animate.append("npc_idle")
        elif c == "jinwoo_core":
            anims.update({
                "jinwoo_core": "controller.animation.sl.jinwoo_core",
                "coat_sway": "animation.sl.jinwoo.coat_sway",
                "idle_breath": "animation.sl.jinwoo.idle_breath",
                "hit_react": "animation.sl.jinwoo.hit_react",
                "dual_slash": "animation.sl.jinwoo.dual_slash",
                "arise_cast": "animation.sl.jinwoo.arise_cast",
                "arise_kneel": "animation.sl.jinwoo.arise_kneel",
            })
            animate.append("jinwoo_core")
        elif c == "dragon_wings":
            anims.update({
                "dragon_wings": "controller.animation.sl.dragon_wings",
                "wing_flap": "animation.sl.dragon.wing_flap",
            })
            animate.append("dragon_wings")
    desc = {
        "identifier": identifier,
        "materials": {"default": "entity_alphatest"},
        "textures": {"default": f"textures/entity/{texture_stem or identifier.split(':')[1]}"},
        "geometry": {"default": geo},
        "animations": anims,
        "scripts": {"animate": animate},
        "render_controllers": ["controller.render.default"],
        "spawn_egg": {"base_color": egg[0], "overlay_color": egg[1]},
    }
    return {
        "format_version": "1.10.0",
        "minecraft:client_entity": {"description": desc},
    }


def main():
    # keep original egg colors for existing entities
    old_eggs = {}
    for p in (RP / "entity").glob("*.entity.json"):
        d = json.loads(p.read_text(encoding="utf-8"))
        desc = d["minecraft:client_entity"]["description"]
        egg = desc.get("spawn_egg")
        if egg and "base_color" in egg:
            old_eggs[desc["identifier"]] = (egg["base_color"], egg.get("overlay_color", "#FFFFFF"))

    for identifier, spec in WIRING.items():
        geo, controllers = spec[0], spec[1]
        texture_stem = spec[2] if len(spec) > 2 else None
        assert geo in defined_geo, f"{identifier}: geometry {geo} not defined!"
        egg = old_eggs.get(identifier) or EGG_DEFAULTS[identifier]
        doc = build_client(identifier, geo, controllers, egg, texture_stem)
        out = RP / "entity" / f"{identifier.split(':')[1]}.entity.json"
        out.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"  wrote {out.relative_to(ROOT)}  geo={geo.split('.')[-1]}  ctrl={controllers}  tex={texture_stem or identifier.split(':')[1]}")

    # remove stale client entities that are no longer wired
    valid_files = {f"{identifier.split(':')[1]}.entity.json" for identifier in WIRING}
    for p in (RP / "entity").glob("*.entity.json"):
        if p.name not in valid_files:
            p.unlink()
            print(f"  removed stale {p.relative_to(ROOT)}")

    print(f"\n{len(WIRING)} client entities written; all geometry refs verified against {len(defined_geo)} defined models")


if __name__ == "__main__":
    main()
