"""Normalise manifests, item definitions and en_US.lang for v1.3.0.

Run from repo root:  python tools/gen_pack_metadata.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BP = ROOT / "SoloLeveling_BP"
RP = ROOT / "SoloLeveling_RP"

# ---------------------------------------------------------------------------
# Manifests: plain UTF-8 header text (section-sign codes are not allowed in
# pack names), synced 1.3.0 versions, clean descriptions.
# ---------------------------------------------------------------------------
bp_manifest = {
    "format_version": 2,
    "header": {
        "name": "Solo Leveling: System Awakened (BP)",
        "description": "Solo Leveling 72-Scene Story Add-on - Behavior Pack (v1.3.0, Minecraft Bedrock 1.21.50+).",
        "uuid": "ea9db2f4-0664-4e1f-acc4-f33700d85b6e",
        "version": [1, 3, 0],
        "min_engine_version": [1, 21, 50],
    },
    "modules": [
        {
            "description": "Behavior Pack data: entities, items, blocks, loot and modular dungeon logic",
            "type": "data",
            "uuid": "7339e805-fb8e-4daa-9b53-81b18cb91d03",
            "version": [1, 3, 0],
        },
        {
            "description": "Solo Leveling story engine, boss AI, ARISE legion, dungeons and combat scripts",
            "type": "script",
            "language": "javascript",
            "uuid": "5c448a59-c9dd-43a4-b99f-3056af0b46d4",
            "entry": "scripts/main.js",
            "version": [1, 3, 0],
        },
    ],
    "dependencies": [
        {"uuid": "6fd761ac-6821-4c57-a661-80cb162c8f6a", "version": [1, 3, 0]},
        {"module_name": "@minecraft/server", "version": "1.13.0"},
        {"module_name": "@minecraft/server-ui", "version": "1.3.0"},
    ],
    "metadata": {
        "authors": ["SoloLeveling_Bedrock"],
        "product_type": "addon",
    },
}

rp_manifest = {
    "format_version": 2,
    "header": {
        "name": "Solo Leveling: System Awakened (RP)",
        "description": "Solo Leveling 72-Scene Story Add-on - Resource Pack (v1.3.0, HD textures, animations, UI, fogs & audio).",
        "uuid": "6fd761ac-6821-4c57-a661-80cb162c8f6a",
        "version": [1, 3, 0],
        "min_engine_version": [1, 21, 50],
    },
    "modules": [
        {
            "description": "HD textures, rigged models, animations, UI, fog, particles and audio",
            "type": "resources",
            "uuid": "3c5b64a4-4f45-4cb9-938d-d6a67891af05",
            "version": [1, 3, 0],
        }
    ],
    "metadata": {
        "authors": ["SoloLeveling_Bedrock"],
        "product_type": "addon",
    },
}
(BP / "manifest.json").write_text(json.dumps(bp_manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
(RP / "manifest.json").write_text(json.dumps(rp_manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

# ---------------------------------------------------------------------------
# Items: rewrite the System Tablet as a utility artifact (was a 1-stack sword)
# and add the two story consumables referenced by main.js and en_US.lang.
# ---------------------------------------------------------------------------
def write_item(name, doc):
    (BP / "items" / f"{name}.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


write_item("system_tablet", {
    "format_version": "1.21.50",
    "minecraft:item": {
        "description": {
            "identifier": "sl:system_tablet",
            "menu_category": {"category": "equipment"},
        },
        "components": {
            "minecraft:icon": "sl_system_tablet",
            "minecraft:max_stack_size": 1,
            "minecraft:hand_equipped": False,
            "minecraft:glint": True,
            "minecraft:cooldown": {"category": "sl_system_tablet", "duration": 0.5},
            "minecraft:tags": {"tags": ["sl:artifact", "sl:system"]},
        },
    },
})

write_item("instant_dungeon_key", {
    "format_version": "1.21.50",
    "minecraft:item": {
        "description": {
            "identifier": "sl:instant_dungeon_key",
            "menu_category": {"category": "items"},
        },
        "components": {
            "minecraft:icon": "sl_instant_dungeon_key",
            "minecraft:max_stack_size": 16,
            "minecraft:glint": True,
            "minecraft:cooldown": {"category": "sl_dungeon_key", "duration": 1.0},
            "minecraft:tags": {"tags": ["sl:artifact", "sl:dungeon"]},
        },
    },
})

write_item("elixir_of_life", {
    "format_version": "1.21.50",
    "minecraft:item": {
        "description": {
            "identifier": "sl:elixir_of_life",
            "menu_category": {"category": "items"},
        },
        "components": {
            "minecraft:icon": "sl_elixir_of_life",
            "minecraft:max_stack_size": 1,
            "minecraft:glint": True,
            "minecraft:use_animation": "drink",
            "minecraft:cooldown": {"category": "sl_elixir", "duration": 1.0},
            "minecraft:tags": {"tags": ["sl:artifact", "sl:quest_item"]},
        },
    },
})

# ---------------------------------------------------------------------------
# en_US.lang - generated from the actual entity/item/block identifiers so no
# key can go missing.  Names preserve canon / display intent from v1.0.0.
# ---------------------------------------------------------------------------
ENTITY_NAMES = {
    "jinwoo": "Sung Jinwoo",
    "sung_jinah": "Sung Jinah",
    "igris": "Blood-Red Commander Igris",
    "shadow_igris": "Shadow Commander Igris",
    "shadow_tusk": "Shadow Tusk (Kargalgan)",
    "shadow_beru": "Shadow Marshal Beru",
    "shadow_soldier": "Shadow Soldier",
    "beru": "Ant King Beru",
    "kasaka": "Blue Venom-Fanged Kasaka",
    "baruka": "Baruka",
    "tusk": "Tusk (Kargalgan)",
    "architect": "Architect Kandiaru",
    "statue_of_god": "Statue of God",
    "itarim_avatar": "Itarim Avatar",
    "antares_ender_dragon": "Antares: Monarch of Destruction",
    "baran": "Demon King Baran",
    "cerberus": "Cerberus, Guardian of the Demon Castle",
    "rakan": "Rakan, the Demon Noble",
    "sillad": "Sillad, Ice Monarch Envoy",
    "kang_taeshik": "Assassin Kang Taeshik",
    "goto_ryuji": "Goto Ryuji",
    "thomas_andre": "Thomas Andre (Goliath)",
    "cha_haein": "Cha Hae-In",
    "lee_joohee": "Lee Joohee",
    "song_chiyul": "Song Chi-Yul",
    "yoo_jinho": "Yoo Jinho",
    "woo_jinchul": "Woo Jinchul",
    "hwang_dongsoo": "Hwang Dongsoo",
}
ITEM_NAMES = {
    "broken_hunter_dagger": "Broken Hunter Dagger (Rank E)",
    "kasaka_fang": "Kasaka's Venom Fang (Rank C)",
    "knight_killer": "Knight Killer (Rank B)",
    "baruka_dagger": "Baruka's Dagger (Rank A)",
    "demon_king_daggers": "Demon King's Daggers (Rank S)",
    "demon_king_longsword": "Demon King's Longsword (Rank S)",
    "kamish_wrath": "Kamish's Wrath (Rank SS)",
    "igris_greatsword": "Igris' Greatsword (Rank S)",
    "orb_of_avarice": "Orb of Avarice (Rank A)",
    "instant_dungeon_key": "Instant Dungeon Key",
    "elixir_of_life": "Elixir of Life",
    "pov_toggle": "Dual-POV Switcher (Jinwoo / Suho)",
    "system_tablet": "System Console Tablet (Opens System Menu)",
    "training_mat": "Daily Training Mat (Tap to Train)",
    "sprint_tracker_ring": "Sprint Tracker Ring (1:10 Scale Toggle)",
}

lines = [
    "## Solo Leveling: System Awakened (en_US.lang) - v1.3.0",
    "pack.name=Solo Leveling: System Awakened",
    "pack.description=72-Scene Story Add-on (HD Textures, Dungeon Tiers, Boss AI & Shadow Army) for Minecraft Bedrock 1.21.50+",
    "",
    "## Items & Switchable Weapons",
]
for stem, name in ITEM_NAMES.items():
    lines.append(f"item.sl:{stem}={name}")
lines += ["", "## Blocks", "tile.sl:gate_barrier.name=Dungeon Gate Barrier (Locked)"]
lines += ["", "## Entities & Bosses"]
for stem, name in ENTITY_NAMES.items():
    lines.append(f"entity.sl:{stem}.name={name}")
(RP / "texts" / "en_US.lang").write_text("\n".join(lines) + "\n", encoding="utf-8")

print(f"wrote manifests, {len(ITEM_NAMES)} item lang keys, {len(ENTITY_NAMES)} entity lang keys")
