"""Regenerate SoloLeveling_BP entity JSONs with phases, aggro, KB-resistance, telegraphs.

Run from repo root:  python tools/gen_bp_entities.py

Each boss/mob gets:
  * component_groups: sl:phase_1 (default), sl:phase_2 (enraged below 30% HP),
    sl:cast_telegraph (wind-up, removes melee while active), sl:stagger (hit-react)
  * events: minecraft:entity_spawned, sl:phase_transition, sl:cast_telegraph,
    sl:telegraph_end, sl:stagger_start, sl:stagger_end
  * minecraft:boss boss bar + minecraft:knockback_resistance
  * behavior aggro range tuned per rank

NPCs (cha_haein, lee_joohee, song_chiyul, yoo_jinho, woo_jinchul, hwang_dongsoo,
sung_jinah) are peaceful: sl_npc family, nameable, no aggro, no boss bar.

Shadow commanders (shadow_soldier, shadow_igris, shadow_tusk, shadow_beru) are
sl_shadow_minion family, no player aggro, owned via sl_owner_${player.id} tag
(applied by scripts/shadow_legion.js at spawn time).

Jinwoo is a hunter companion: sl_hunter family, nameable, neutral (aggro only
when attacked), no boss bar.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BP = ROOT / "SoloLeveling_BP"
ENT = BP / "entities"

# ---------------------------------------------------------------------------
# entity configs: identifier -> dict
# ---------------------------------------------------------------------------
# shared phase component groups
PHASE_1 = {
    "minecraft:attack": {"damage": None},   # filled per entity
    "minecraft:movement": {"value": None},
}
PHASE_2 = {
    "minecraft:attack": {"damage": None},
    "minecraft:movement": {"value": None},
    "minecraft:boss": {"should_darken_sky": False, "hud_range": 24, "name": None},
}
TELEGRAPH = {
    "minecraft:attack": {"damage": 0},
    "minecraft:movement": {"value": 0.0},
}
STAGGER = {
    "minecraft:movement": {"value": 0.0},
    "minecraft:attack": {"damage": 0},
}

BASE_EVENTS = {
    "minecraft:entity_spawned": {
        "add": {"component_groups": ["sl:phase_1"]}
    },
    "sl:phase_transition": {
        "remove": {"component_groups": ["sl:phase_1"]},
        "add": {"component_groups": ["sl:phase_2"]}
    },
    "sl:cast_telegraph": {
        "add": {"component_groups": ["sl:cast_telegraph"]}
    },
    "sl:telegraph_end": {
        "remove": {"component_groups": ["sl:cast_telegraph"]},
        "add": {"component_groups": ["sl:phase_1"]}
    },
    "sl:stagger_start": {
        "add": {"component_groups": ["sl:stagger"]}
    },
    "sl:stagger_end": {
        "remove": {"component_groups": ["sl:stagger"]},
        "add": {"component_groups": ["sl:phase_1"]}
    },
}

# identifier: {damage1, move1, damage2, move2, kb, hud_range, name, aggro,
#              family_extra, phase2_name, scale, height, width, is_boss, is_npc, is_shadow, is_jinwoo}
ENTITIES = {
    # ---- bosses (high-poly rigs) ----
    "igris": dict(dmg1=14, mv1=0.34, dmg2=18, mv2=0.42, kb=0.80, hud=48,
                  name="§cBlood-Red Commander Igris", aggro=32,
                  extra=["sl_boss", "sl_knight"], p2name="§5Shadow Commander Igris §7(Guardian)",
                  scale=1.0, h=2.35, w=0.85, boss=True),
    "kasaka": dict(dmg1=12, mv1=0.30, dmg2=16, mv2=0.38, kb=0.70, hud=40,
                   name="§bKasaka, Serpent of the Double Dungeon", aggro=28,
                   extra=["sl_boss", "sl_serpent"], p2name="§dKasaka §7(Enraged Coil)",
                   scale=1.0, h=2.6, w=1.0, boss=True),
    "beru": dict(dmg1=16, mv1=0.32, dmg2=20, mv2=0.40, kb=0.85, hud=48,
                 name="§5Beru, Ant King", aggro=32,
                 extra=["sl_boss", "sl_antking"], p2name="§dBeru §7(Evolved)",
                 scale=1.0, h=2.9, w=1.1, boss=True),
    "baruka": dict(dmg1=13, mv1=0.36, dmg2=17, mv2=0.44, kb=0.70, hud=44,
                   name="§bIce Elf Leader Baruka", aggro=28,
                   extra=["sl_boss", "sl_iceelf"], p2name="§dBaruka §7(Enraged)",
                   scale=1.0, h=2.2, w=0.9, boss=True),
    "statue_of_god": dict(dmg1=20, mv1=0.18, dmg2=26, mv2=0.24, kb=0.95, hud=56,
                          name="§4Statue of God", aggro=40,
                          extra=["sl_boss", "sl_statue"], p2name="§4Statue of God §7(Awakened)",
                          scale=1.3, h=4.2, w=2.0, boss=True),
    "architect": dict(dmg1=10, mv1=0.26, dmg2=14, mv2=0.34, kb=0.60, hud=40,
                      name="§bThe Architect", aggro=32,
                      extra=["sl_boss", "sl_architect"], p2name="§dArchitect §7(True Form)",
                      scale=1.0, h=2.6, w=0.9, boss=True),
    "baran": dict(dmg1=19, mv1=0.30, dmg2=24, mv2=0.38, kb=0.85, hud=52,
                  name="§cBaran, Monarch of White Flames", aggro=36,
                  extra=["sl_boss", "sl_monarch"], p2name="§4Baran §7(Monarch Awakened)",
                  scale=1.1, h=2.8, w=1.0, boss=True),
    "tusk": dict(dmg1=15, mv1=0.34, dmg2=19, mv2=0.42, kb=0.80, hud=46,
                 name="§5Tusk, Orc Warchief", aggro=30,
                 extra=["sl_boss", "sl_orc"], p2name="§dTusk §7(Enraged)",
                 scale=1.0, h=2.4, w=1.0, boss=True),
    "sillad": dict(dmg1=17, mv1=0.28, dmg2=21, mv2=0.36, kb=0.80, hud=48,
                   name="§bSillad", aggro=32,
                   extra=["sl_boss", "sl_monarch"], p2name="§dSillad §7(Awakened)",
                   scale=1.0, h=2.6, w=0.95, boss=True),
    "rakan": dict(dmg1=18, mv1=0.32, dmg2=23, mv2=0.40, kb=0.85, hud=50,
                  name="§4Rakan, Monarch of Fangs", aggro=36,
                  extra=["sl_boss", "sl_monarch"], p2name="§dRakan §7(Monarch Awakened)",
                  scale=1.1, h=2.7, w=1.05, boss=True),
    "cerberus": dict(dmg1=15, mv1=0.30, dmg2=19, mv2=0.38, kb=0.75, hud=44,
                     name="§5Cerberus, Hound of the Castle", aggro=30,
                     extra=["sl_boss", "sl_cerberus"], p2name="§dCerberus §7(Enraged)",
                     scale=1.0, h=2.5, w=1.1, boss=True),
    "kang_taeshik": dict(dmg1=11, mv1=0.38, dmg2=15, mv2=0.46, kb=0.60, hud=36,
                         name="§7Kang Taeshik, Inspection Agent", aggro=24,
                         extra=["sl_boss", "sl_assassin"], p2name="§cKang Taeshik §7(Berserk)",
                         scale=1.0, h=2.1, w=0.75, boss=True),
    "goto_ryuji": dict(dmg1=16, mv1=0.34, dmg2=20, mv2=0.42, kb=0.80, hud=46,
                       name="§7Goto Ryuji, Japan's Strongest Hunter", aggro=30,
                       extra=["sl_boss", "sl_hunter"], p2name="§cGoto Ryuji §7(Serious)",
                       scale=1.0, h=2.2, w=0.85, boss=True),
    "thomas_andre": dict(dmg1=22, mv1=0.26, dmg2=28, mv2=0.34, kb=0.90, hud=52,
                         name="§4Thomas Andre, Rank 1 Hunter", aggro=34,
                         extra=["sl_boss", "sl_hunter"], p2name="§dThomas Andre §7(Unleashed)",
                         scale=1.2, h=2.9, w=1.15, boss=True),
    "itarim_avatar": dict(dmg1=20, mv1=0.24, dmg2=26, mv2=0.32, kb=0.85, hud=52,
                          name="§dItarim Avatar", aggro=38,
                          extra=["sl_boss", "sl_itarim"], p2name="§dItarim Avatar §7(Ascended)",
                          scale=1.0, h=3.0, w=1.2, boss=True),
    "antares_ender_dragon": dict(dmg1=24, mv1=0.22, dmg2=30, mv2=0.30, kb=0.95, hud=64,
                                 name="§4Antares, Dragon Monarch", aggro=48,
                                 extra=["sl_boss", "sl_dragon"], p2name="§4Antares §7(Manifested)",
                                 scale=1.6, h=5.4, w=3.2, boss=True),

    # ---- NPCs (peaceful) ----
    "cha_haein": dict(dmg1=0, mv1=0.28, dmg2=0, mv2=0.28, kb=0.0, hud=0,
                      name="§bCha Hae-in", aggro=0,
                      extra=["sl_npc"], p2name=None,
                      scale=1.0, h=2.0, w=0.7, boss=False, npc=True),
    "lee_joohee": dict(dmg1=0, mv1=0.26, dmg2=0, mv2=0.26, kb=0.0, hud=0,
                       name="§aLee Joohee, Healer", aggro=0,
                       extra=["sl_npc"], p2name=None,
                       scale=1.0, h=1.9, w=0.65, boss=False, npc=True),
    "song_chiyul": dict(dmg1=0, mv1=0.24, dmg2=0, mv2=0.24, kb=0.0, hud=0,
                        name="§7Song Chiyul, Veteran Hunter", aggro=0,
                        extra=["sl_npc"], p2name=None,
                        scale=1.0, h=2.0, w=0.7, boss=False, npc=True),
    "yoo_jinho": dict(dmg1=0, mv1=0.28, dmg2=0, mv2=0.28, kb=0.0, hud=0,
                      name="§fYoo Jinho", aggro=0,
                      extra=["sl_npc"], p2name=None,
                      scale=1.0, h=1.85, w=0.65, boss=False, npc=True),
    "woo_jinchul": dict(dmg1=0, mv1=0.28, dmg2=0, mv2=0.28, kb=0.0, hud=0,
                        name="§7Woo Jinchul, Hunters Guild Master", aggro=0,
                        extra=["sl_npc"], p2name=None,
                        scale=1.0, h=2.1, w=0.75, boss=False, npc=True),
    "hwang_dongsoo": dict(dmg1=0, mv1=0.30, dmg2=0, mv2=0.30, kb=0.0, hud=0,
                          name="§cHwang Dongsoo", aggro=0,
                          extra=["sl_npc"], p2name=None,
                          scale=1.0, h=2.2, w=0.85, boss=False, npc=True),

    # ---- new story entities ----
    "jinwoo": dict(dmg1=14, mv1=0.34, dmg2=18, mv2=0.42, kb=0.70, hud=0,
                   name="§cSung Jinwoo, Shadow Monarch", aggro=0,
                   extra=["sl_hunter", "sl_jinwoo"], p2name=None,
                   scale=1.0, h=2.1, w=0.8, boss=False, jinwoo=True),
    "sung_jinah": dict(dmg1=0, mv1=0.28, dmg2=0, mv2=0.28, kb=0.0, hud=0,
                       name="§fSung Jinah", aggro=0,
                       extra=["sl_npc", "sl_jinah"], p2name=None,
                       scale=1.0, h=1.9, w=0.65, boss=False, npc=True),

    # ---- shadow commanders ----
    "shadow_soldier": dict(dmg1=8, mv1=0.30, dmg2=8, mv2=0.30, kb=0.90, hud=0,
                           name="§l§oShadow Soldier", aggro=0,
                           extra=["sl_shadow_minion"], p2name=None,
                           scale=0.9, h=2.0, w=0.7, boss=False, shadow=True),
    "shadow_igris": dict(dmg1=14, mv1=0.34, dmg2=14, mv2=0.34, kb=0.90, hud=0,
                         name="§l§oShadow Commander Igris", aggro=0,
                         extra=["sl_shadow_minion"], p2name=None,
                         scale=1.0, h=2.35, w=0.85, boss=False, shadow=True),
    "shadow_tusk": dict(dmg1=10, mv1=0.34, dmg2=10, mv2=0.34, kb=0.90, hud=0,
                        name="§l§oShadow Warchief Tusk", aggro=0,
                        extra=["sl_shadow_minion"], p2name=None,
                        scale=1.0, h=2.4, w=1.0, boss=False, shadow=True),
    "shadow_beru": dict(dmg1=16, mv1=0.32, dmg2=16, mv2=0.32, kb=0.90, hud=0,
                        name="§l§oShadow Ant King Beru", aggro=0,
                        extra=["sl_shadow_minion"], p2name=None,
                        scale=1.0, h=2.9, w=1.1, boss=False, shadow=True),
}


def behavior_blocks(c, aggro):
    """Shared behavior stack for all entities."""
    blocks = {
        "minecraft:type_family": {"family": c["family"]},
        "minecraft:health": {"value": c["hp"], "max": c["hp"]},
        "minecraft:collision_box": {"width": c["w"], "height": c["h"]},
        "minecraft:physics": {},
        "minecraft:pushable": {"is_pushable": False, "is_pushable_by_piston": False},
        "minecraft:navigation.walk": {"can_path_over_water": True, "avoid_water": True},
        "minecraft:movement.basic": {},
        "minecraft:jump.static": {},
    }
    if not c["npc"] and not c["shadow"] and not c["jinwoo"]:
        # bosses + shadows can attack
        blocks["minecraft:attack"] = {"damage": c["dmg1"]}
        blocks["minecraft:movement"] = {"value": c["mv1"]}
        blocks["minecraft:knockback_resistance"] = {"value": c["kb"]}
        blocks["minecraft:collision_sensor"] = {
            "triggers": [{
                "on_damage": {
                    "filters": {"test": "is_family", "subject": "other", "value": "player"},
                    "deals_damage": False
                }
            }]
        }
        blocks["minecraft:behavior.melee_attack"] = {
            "priority": 1, "speed_multiplier": 1.25, "track_target": True
        }
        blocks["minecraft:behavior.nearest_attackable_target"] = {
            "priority": 2,
            "entity_types": [{
                "filters": {"test": "is_family", "subject": "other", "value": "player"},
                "max_dist": c["aggro"]
            }]
        }
        blocks["minecraft:behavior.look_at_player"] = {"priority": 6, "look_distance": 12}
        blocks["minecraft:behavior.random_stroll"] = {
            "priority": 7, "speed_multiplier": 0.7
        }
    elif c["jinwoo"]:
        blocks["minecraft:movement"] = {"value": c["mv1"]}
        blocks["minecraft:attack"] = {"damage": c["dmg1"]}
        blocks["minecraft:knockback_resistance"] = {"value": c["kb"]}
        blocks["minecraft:behavior.melee_attack"] = {
            "priority": 1, "speed_multiplier": 1.25, "track_target": True
        }
        blocks["minecraft:behavior.nearest_attackable_target"] = {
            "priority": 2,
            "entity_types": [{
                "filters": {"test": "is_family", "subject": "other", "value": "sl_target"},
                "max_dist": c["aggro"]
            }]
        }
        blocks["minecraft:behavior.look_at_player"] = {"priority": 6, "look_distance": 12}
        blocks["minecraft:behavior.random_stroll"] = {"priority": 7, "speed_multiplier": 0.7}
    else:
        # NPC / shadow: peaceful movement only
        blocks["minecraft:movement"] = {"value": c["mv1"]}
        blocks["minecraft:behavior.look_at_player"] = {"priority": 2, "look_distance": 10}
        blocks["minecraft:behavior.random_stroll"] = {"priority": 6, "speed_multiplier": 0.65}
    return blocks


def build(identifier, conf):
    c = dict(conf)
    c.setdefault("boss", False)
    c.setdefault("npc", False)
    c.setdefault("jinwoo", False)
    c.setdefault("shadow", False)
    c.setdefault("aggro", 0)
    c.setdefault("extra", [])
    c["hp"] = {"boss": 360, "shadow": 220, "npc": 120, "jinwoo": 300}[
        "boss" if c["boss"] else ("shadow" if c["shadow"] else ("jinwoo" if c["jinwoo"] else "npc"))]
    c["family"] = ["mob", "monster"] + c["extra"] if c["boss"] else (
        ["mob", "sl_npc"] if c["npc"] else (
            ["mob", "sl_hunter"] if c["jinwoo"] else ["mob", "sl_shadow_minion"]))

    desc = {
        "identifier": f"sl:{identifier}",
        "is_spawnable": not c["shadow"],   # shadows are summoned, not spawn-eggable
        "is_summonable": True,
        "is_experimental": False,
    }

    component_groups = {
        "sl:phase_1": {
            "minecraft:attack": {"damage": c["dmg1"]},
            "minecraft:movement": {"value": c["mv1"]},
        },
        "sl:phase_2": {
            "minecraft:attack": {"damage": c["dmg2"]},
            "minecraft:movement": {"value": c["mv2"]},
        },
        "sl:cast_telegraph": {
            "minecraft:attack": {"damage": 0},
            "minecraft:movement": {"value": 0.0},
        },
        "sl:stagger": {
            "minecraft:movement": {"value": 0.0},
            "minecraft:attack": {"damage": 0},
        },
    }
    events = dict(BASE_EVENTS)

    if c["boss"]:
        component_groups["sl:phase_1"]["minecraft:boss"] = {
            "should_darken_sky": True, "hud_range": c["hud"], "name": c["name"]}
        component_groups["sl:phase_2"]["minecraft:boss"] = {
            "should_darken_sky": False, "hud_range": max(16, c["hud"] // 2),
            "name": c["p2name"]}
        component_groups["sl:cast_telegraph"]["minecraft:boss"] = {
            "should_darken_sky": False, "hud_range": 0, "name": None}
    elif c["npc"]:
        desc["minecraft:nameable"] = {"always_show": True}
    elif c["jinwoo"]:
        desc["minecraft:nameable"] = {"always_show": True}

    comp = behavior_blocks(c, c["aggro"])
    if c["boss"]:
        comp["minecraft:boss"] = {
            "should_darken_sky": True, "hud_range": c["hud"], "name": c["name"]}

    doc = {
        "format_version": "1.21.50",
        "minecraft:entity": {
            "description": desc,
            "component_groups": component_groups,
            "components": comp,
            "events": events,
        },
    }
    return doc, c["hp"]


def main():
    ENT.mkdir(parents=True, exist_ok=True)
    written = []
    for identifier, conf in ENTITIES.items():
        doc, hp = build(identifier, conf)
        out = ENT / f"{identifier}.json"
        out.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        written.append(identifier)
        print(f"  wrote {out.name:32s} boss={conf.get('boss',False)} npc={conf.get('npc',False)} shadow={conf.get('shadow',False)} jinwoo={conf.get('jinwoo',False)} hp={hp}")
    print(f"\n{len(written)} BP entities written to {ENT}")

    # sanity: identifiers match filenames
    for p in ENT.glob("*.json"):
        d = json.loads(p.read_text(encoding="utf-8"))
        ident = d["minecraft:entity"]["description"]["identifier"]
        assert ident == f"sl:{p.stem}", f"{p.name}: {ident} != sl:{p.stem}"
    print("identifier/filename parity OK")


if __name__ == "__main__":
    main()
