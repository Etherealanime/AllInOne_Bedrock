# Handoff Notes — SoloLeveling Production Polish

Branch: `feat/sololeveling-production-polish` (baseline `main` @ `6b24835`)
Repo: `C:\Users\Satyam Kumar\AllInOne_Bedrock`
Pack: `SoloLeveling_BP` + `SoloLeveling_RP` (v1.3.0, manifest clean UTF-8, no mojibake)
PeakHorizon_BP/RP & SuperBoats_BP/RP: NOT touched.

## 1. HD Entity Art — rebuilt pipeline (PROFESSIONAL pixel art)
Replaced the crude `paint_entity` bone-rectangle painter in `gen_hd_textures.py`
with a template-driven face-mapped pixel-art pipeline:

- `tools/ec_art.py` — numpy RGBA `Canvas`, box-UV face resolver (`box_faces`),
  ASCII-template stamper, hue-shifted colour ramps, no speckle/noise.
- `tools/ec_chars.py` — humanoid + per-character painters (Jinwoo, Igris, Shadow
  Igris, Sung Jinah) using 8×8 heads / 8×12 torsos / 4×12 limbs with
  hair-blocks, coat, uniform, suit, shirt, armor torso templates.
- `tools/ec_monsters.py` — boss painters (Beru, Kasaka/Cerberus, Antares dragon,
  Statue of God, Architect/Baran/Sillad, Itarim Avatar, Rakan/Thomas Andre) with
  scales, plates, cracks, veins, membranes, mandibles, horns, glowing cores.

All 28 entity PNGs regenerated at correct UV size:
- 256×256: `antares_ender_dragon`, `statue_of_god`
- 128×128: `jinwoo`, `igris`, `shadow_igris`, `beru`, `shadow_beru`, `kasaka`,
  `cerberus`, `architect`, `baran`, `sillad`, `itarim_avatar`, `rakan`,
  `thomas_andre`
- 64×64: low-poly rigs incl. `shadow_soldier`, `sung_jinah`, `baruka`, `tusk`,
  `shadow_tusk`, and all hunter/NPC rigs
- Separate shadow textures: `shadow_igris.png`, `shadow_beru.png`, `shadow_tusk.png`
  (shadow commanders no longer reuse hostile boss textures).

Item icons (128×128), UI panel/divider, gate barrier block, `item_texture.json`,
15 `texture_set.json`, `terrain_texture.json` — unchanged/acceptable.

Regenerate: `python tools/gen_hd_textures.py`

## 2. BP/RP Entity Parity — ALL 28 entities
`tools/gen_bp_entities.py` writes every BP entity with:
- `sl:phase_1` / `sl:phase_2` (enraged <30% HP), `sl:cast_telegraph`,
  `sl:stagger` component groups + events
- `minecraft:boss` boss bar + `minecraft:knockback_resistance`
- tuned aggro ranges, hitbox, movement/damage per rank
- Bosses: 360 HP; Shadows: 220 HP; NPCs: 120 HP; Jinwoo: 300 HP
- NPCs (`cha_haein`, `lee_joohee`, `song_chiyul`, `yoo_jinho`, `woo_jinchul`,
  `hwang_dongsoo`, `sung_jinah`): peaceful `sl_npc`, nameable, no aggro, no boss bar
- Shadows (`shadow_soldier`, `shadow_igris`, `shadow_tusk`, `shadow_beru`):
  `sl_shadow_minion`, not spawn-eggable, summoned only
- Jinwoo: `sl_hunter`, neutral, nameable

`tools/gen_client_entities.py` rewired all 28 RP client entities:
- verified geometry refs against 13 models, shadow textures assigned, controllers
  (`boss_core`, `kasaka_core`, `npc_idle`, `jinwoo_core`, `dragon_wings`)
- deleted stale `sl_dungeon_gate` animation/client entity

Regenerate BP: `python tools/gen_bp_entities.py`
Regenerate RP client: `python tools/gen_client_entities.py`

## 3. Scripts — conflict dedupe + unified shadow module (NEW)
`scripts/shadow_legion.js` — single source of truth for shadows:
- `SHADOW_ENTITY` (soldier/igris/tusk/beru dedicated IDs — NEVER hostile bosses)
- `BOSS_TO_SHADOW` map, `sl_shadow_minion` + `sl_owner_${player.id}` tags
- cap-aware `summonShadow`, `recallAllShadows`, `getPlayerShadows`, `setShadowCap`
- default cap 4, upgraded 6

Fixed conflicts:
- `arise_menu.js`: COMMANDERS now spawn `sl:shadow_*` (not hostile `sl:igris`/`sl:tusk`/`sl:beru`), cap-aware, removed duplicate `sl:system_tablet` itemUse handler (kept in main.js only)
- `story_v104.js`: `ariseShadowSoldier` now uses shadow_legion (no `minecraft:iron_golem`, no `sl_owner:` colon tag); removed duplicate `sl:arise` scriptevent (owned by main.js)
- `main.js`: removed local duplicate shadow funcs (now imports shadow_legion),
  `promptAriseButton` maps fallen bosses to shadow IDs via `BOSS_TO_SHADOW`
- `story_manager.js`: fixed shadow tags (`sl_shadow_minion`/`sl_owner_*`), removed
  conflicting 20-tick actionbar HUD loop (main.js owns actionbar)
- `jeju_entry.js`: shadow vanguard now cap-respecting via `summonShadow`

XP/leveling:
- `boss_loot.js`: ALL 18 bosses now in reward table (added kang_taeshik, architect,
  thomas_andre, itarim_avatar, hwang_dongsoo, tusk); uses `awardXp` (level-aware);
  shadow minions excluded from loot
- `narrative_engine.js`: raw `sl:playerXp` writes replaced with `awardXp`
- `combat_skills.js`: mutilate/ruler/domain with telegraph wind-up
  (`system.runTimeout`), knockback scaled by target KB resistance, perf-gated

Remaining stubs (known): `combat_skills` skill IDs beyond mutilate/ruler/domain
are placeholder; boss phase-transition triggering (HP<30% → `sl:phase_transition`)
is wired in entity JSON but not yet auto-triggered by a damage handler (script side).

## 4. Animations — complete
All 15 animations referenced by `sl.animation_controllers.json` are defined:
`idle_breathe`, `heavy_telegraph`, `lunge_telegraph`, `stagger`, `six_arm_focus`,
`coil_hiss`, `venom_bite`, `npc_idle_breathe`, `npc_hit_reac
t`, `coat_sway`, `idle_breath`, `dual_slash`, `hit_react`, `arise_kneel`,
`wing_flap`. Molang queries (`query.attack_time`, `query.hurt_time`,
`query.has_target`, `query.health < query.max_health * 0.3`) are valid Bedrock.
Extra defined-but-unreferenced: `cast_telegraph`, `arise_cast`, `dash_step`.

## 5. Audio — all 27 sound cues generated
`tools/gen_sounds.py` synthesised 27 original .ogg cues (numpy + ffmpeg, no sampled
anime audio) for every entry in `sounds/sound_definitions.json`; every path
resolves. Fog definitions `sl:dungeon_fog` / `sl:monarch_fog` already present in
`SoloLeveling_RP/fogs/`.

## 6. Dungeons — modular builder (NEW)
`scripts/dungeon_builder.js` — tick-batched builders for E-Rank gate, Cartenon/
Double Dungeon hall, Red Gate ice cavern, Demon Castle tiers, Monarch arena.
Uses `sl:gate_barrier`, fog push/pop, sound cues. Triggers:
`/scriptevent sl:dungeon <tier>` and `/scriptevent sl:dungeon_exit`.

## 7. UI — HUD polished
`ui/hud_screen.json` rewritten to use `textures/ui/sl_hud_panel` +
`sl_hud_divider`, compact top-left panel, readable on mobile/tablet/desktop.
Stripped `minecraft:display_name` §-strings from the 12 original BP items (names
now come from `en_US.lang`).

## 8. Sung Jinah — NPC support added
BP entity `sl:sung_jinah` (npc_idle controller, peaceful, nameable) + lang key.
Scriptevents `sl:jinah_home` / `sl:jinah_hospital` spawn her at home/hospital
scenes (story_manager.js).

## 9. Hygiene & validation
- 0 invalid UTF-8 / BOM / U+FFFD across json/js/lang/md/txt
- All JSON parse: 0 errors
- `node --check`: 20/20 JS files valid
- BP↔RP entity ID parity: 28/28, textures 28/28, lang entity keys 28/28

## 10. NOT YET DONE (remaining stubs / follow-up)
- Boss phase-transition auto-trigger on HP<30% (needs entity damage handler)
- `main.js` `main.js` still imports `./narrative_engine.js` ✓ (kept, no main.json)
- GitHub repo for AllInOne_Bedrock not yet created; PR not yet opened
- `HANDOFF_NOTES.md` = this file

## Commands
Regenerate all assets:
  python tools/gen_hd_textures.py
  python tools/gen_client_entities.py
  python tools/gen_bp_entities.py
  python tools/gen_sounds.py
  python tools/gen_pack_metadata.py
