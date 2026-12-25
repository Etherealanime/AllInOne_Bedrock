# Pinterest-First Art Replacement Execution Package — SoloLeveling_RP

**Source of truth:** `PINTEREST_REFS.md` + `assets/pinterest_refs/{asset_map.json,queries.json,stub_checklist.md}`.
**Research pass:** 27 queries, 669 pins indexed (23–25 pins each), 64 explicit pin refs, 51 assets audited.
**Status:** 34 mapped / 17 stubs / 16 sub-1 KB PNGs reported (informational).

## Mandatory rules (from PINTEREST_REFS.md)

1. **Pins are visual guides only.** Never copy anime frames, pin images, or traced artwork.
2. **Original/template art only.** Redraw silhouette, palette, proportions, or motif from the pin — do not trace.
3. **Never invent unmapped specs.** If an asset has no verified pin, use the exact next query listed below.
4. **Record every replacement** in `asset_map.json` (flip `status` to `"mapped"`, add `pins` with pin_id/url/element_taken) and remove the row from this plan's stub table.
5. **Re-run validation** after each artist pass: `python tools/validate_references.py` or `sl-validator all .`.

## Priority order (artist execution queue)

Execute in this order: **Bosses → UI/Block → Items → NPCs**. Boss textures block the dungeon/baran fight visuals; UI/block panels are used by every gate/dungeon run; item icons are cosmetic; NPCs are story flavour.

| Priority | Asset | Category | Target dimensions | Exact next Pinterest query | Element to take from pin |
|----------|-------|----------|-------------------|----------------------------|--------------------------|
| P0 | `entity/baran.png` | entity-texture (boss) | 128×128 | `solo leveling demon king baran` | horned demon-king crown, dark armor, red-black palette |
| P0 | `entity/igris.png` | entity-texture (boss) | 128×128 | `solo leveling igris` | crimson plumed knight armor, visor, shoulder guards |
| P0 | `entity/beru.png` | entity-texture (boss) | 128×128 | `solo leveling beru ant king` | insectoid ant head/limbs, carapace plates, purple-red glow |
| P0 | `entity/tusk.png` | entity-texture (boss) | 128×128 | `solo leveling tusk shadow` | purple-orange robes, horned skull mask, staff |
| P0 | `entity/antares_ender_dragon.png` | entity-texture (boss) | 128×128 | `solo leveling antares dragon monarch` | dragon head/scales, monarch palette |
| P0 | `entity/architect.png` | entity-texture (boss) | 128×128 | `solo leveling architect kandiaru statue` | statue/architect silhouette, temple motif |
| P0 | `entity/cerberus.png` | entity-texture (boss) | 128×128 | `solo leveling cerberus demon castle guardian` | hound/guardian form, demon-castle palette |
| P0 | `entity/thomas_andre.png` | entity-texture (boss) | 128×128 | `solo leveling thomas andre goliath` | goliath silhouette, heavy build, suit |
| P0 | `entity/itarim_avatar.png` | entity-texture (boss) | 128×128 | `solo leveling itarim avatar` | avatar silhouette, void/energy motif |
| P0 | `entity/sillad.png` | entity-texture (boss) | 128×128 | `solo leveling sillad ice monarch envoy` | ice envoy silhouette, frost motif |
| P0 | `entity/rakan.png` | entity-texture (boss) | 128×128 | `solo leveling rakan demon noble` | noble/demon silhouette, regal attire |
| P1 | `textures/ui/sl_hud_panel.png` | UI panel | 128×64 | `solo leveling system interface blue` | blue neon HUD panel frame, corner brackets, header layout |
| P1 | `textures/ui/sl_hud_divider.png` | UI divider | 128×4 | `solo leveling system interface blue` | thin cyan/blue illuminated divider rule, dark panel |
| P1 | `textures/blocks/gate_barrier.png` | Block | 32×32 | `solo leveling blue gate red gate portal` | blue/red gate portal colour split, magic-circle ring motif |
| P2 | `items/broken_hunter_dagger.png` | Item icon | 128×128 | `solo leveling broken hunter dagger` | dagger silhouette, grip, guard proportions |
| P2 | `items/pov_toggle.png` | Item icon | 128×128 | `solo leveling system interface blue button icon` | blue button/icon frame, utility glyph |
| P2 | `items/sprint_tracker_ring.png` | Item icon | 128×128 | `solo leveling sprint tracker ring` | ring silhouette, tracker/meter detail |
| P3 | `entity/cha_haein.png` | NPC | 64×64 | `solo leveling cha hae-in` | hunter silhouette, uniform, sword pose |
| P3 | `entity/goto_ryuji.png` | NPC | 64×64 | `solo leveling goto ryuji` | mage/guild-master silhouette, staff |
| P3 | `entity/hwang_dongsoo.png` | NPC | 64×64 | `solo leveling hwang dongsoo` | hunter silhouette, fighter build |
| P3 | `entity/lee_joohee.png` | NPC | 64×64 | `solo leveling lee joohee` | healer silhouette, hospital/uniform |
| P3 | `entity/song_chiyul.png` | NPC | 64×64 | `solo leveling song chiyul` | hunter silhouette, veteran build |
| P3 | `entity/woo_jinchul.png` | NPC | 64×64 | `solo leveling woo jinchul` | hunter silhouette, agency director |
| P3 | `entity/yoo_jinho.png` | NPC | 64×64 | `solo leveling yoo jinho` | dwarf hunter silhouette, guild gear |

Note: 14 entity stubs total (10 bosses P0 + 8 NPCs P3). 3 item stubs P2. Total 17 stubs.

## Sub-1 KB PNG smoke-check queue — 16 files (informational)

These compress below 1 KB legitimately (compact flat-colour sheets / panels). Each still needs an in-game visual smoke-check; stubbed entries are already in the stub queue above.

| Asset | Dimensions | Bytes | Reference status | Action |
|-------|------------|-------|------------------|--------|
| `textures/entity/baruka.png` | 64×64 | 749 | mapped | smoke-check in-game |
| `textures/entity/cha_haein.png` | 64×64 | 752 | **stub** | replace via P3 #18 |
| `textures/entity/goto_ryuji.png` | 64×64 | 730 | **stub** | replace via P3 #19 |
| `textures/entity/hwang_dongsoo.png` | 64×64 | 809 | **stub** | replace via P3 #20 |
| `textures/entity/kang_taeshik.png` | 64×64 | 739 | mapped | smoke-check in-game |
| `textures/entity/lee_joohee.png` | 64×64 | 687 | **stub** | replace via P3 #21 |
| `textures/entity/shadow_soldier.png` | 64×64 | 702 | mapped | smoke-check in-game |
| `textures/entity/shadow_tusk.png` | 64×64 | 723 | mapped | smoke-check in-game |
| `textures/entity/song_chiyul.png` | 64×64 | 738 | **stub** | replace via P3 #22 |
| `textures/entity/sung_jinah.png` | 64×64 | 989 | mapped | smoke-check in-game |
| `textures/entity/tusk.png` | 64×64 | 766 | mapped | smoke-check in-game |
| `textures/entity/woo_jinchul.png` | 64×64 | 735 | **stub** | replace via P3 #23 |
| `textures/entity/yoo_jinho.png` | 64×64 | 733 | **stub** | replace via P3 #24 |
| `textures/ui/sl_hud_divider.png` | 128×4 | 203 | mapped | smoke-check (flat UI panel) |
| `textures/ui/sl_hud_panel.png` | 128×64 | 757 | mapped | smoke-check (flat UI panel) |
| `textures/blocks/gate_barrier.png` | 32×32 | 730 | mapped | smoke-check (flat block panel) |

## Naming conventions

- **Item icons:** `SoloLeveling_RP/textures/items/<identifier>.png` (e.g. `baruka_dagger.png`), 128×128, flat icon on transparent background, no border padding beyond 2 px.
- **Entity sheets:** `SoloLeveling_RP/textures/entity/<identifier>.png`, 64×64 for NPCs/low-poly, 128×128 for bosses/shadow commanders, standard Bedrock entity UV layout (head/torso/limbs on canonical faces).
- **UI panels:** `SoloLeveling_RP/textures/ui/sl_hud_*.png`, 128×64 panel / 128×4 divider, flat-colour template art, transparent background.
- **Block:** `SoloLeveling_RP/textures/blocks/gate_barrier.png`, 32×32, flat portal/barrier motif.

## Blockbench workflow (entity sheets)

1. Open the existing Blockbench project for the entity (or create one from the RP geometry/UV mapping).
2. Use only the pin's silhouette, palette, and proportions — **do not import or trace the pin image**.
3. Paint original texture on the entity UVs; keep 64×64 / 128×128 sheet dimensions.
4. Export PNG; place at the asset path; verify PNG signature/IHDR via `sl-validator png`.
5. Flip `asset_map.json` entry to `status: "mapped"` with pin_id + url + element_taken; remove from stub table.
6. Re-run `sl-validator all .` and `python tools/validate_references.py` — expect 0 errors.

## Completion criteria

- 0 stubs remaining in `assets/pinterest_refs/stub_checklist.md`
- 0 unmapped assets in `asset_map.json`
- `sl-validator all .` → `[ok] no validation errors`
- `python tools/validate_references.py` → exit 0
- All 16 sub-1 KB PNGs smoke-checked in-game (informational; not a blocker)
