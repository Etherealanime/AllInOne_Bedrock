# Pinterest-First Art Replacement Plan — SoloLeveling_RP

**Source of truth:** `PINTEREST_REFS.md` + `assets/pinterest_refs/{asset_map.json,queries.json,stub_checklist.md}`.
**Research pass:** 27 queries, 669 pins indexed (23–25 pins each), 64 explicit pin refs, 51 assets audited.
**Status:** 34 mapped / 17 stubs / 16 sub-1 KB PNGs reported (informational).

## Mandatory rules (from PINTEREST_REFS.md)

1. **Pins are visual guides only.** Never copy anime frames, pin images, or traced artwork.
2. **Original/template art only.** Redraw silhouette, palette, proportions, or motif from the pin — do not trace.
3. **Never invent unmapped specs.** If an asset has no verified pin, use the exact next query listed below.
4. **Record every replacement** in `asset_map.json` (flip `status` to `"mapped"`, add `pins` with pin_id/url/element_taken) and remove the row from this plan's stub table.
5. **Re-run validation** after each artist pass: `python tools/validate_references.py` or `sl-validator all .`.

## Artist / Blockbench replacement queue — 17 stubs

| # | Asset | Category | Exact next Pinterest query | Element to take from pin | Target size |
|---|-------|----------|----------------------------|--------------------------|-------------|
| 1 | `items/broken_hunter_dagger.png` | item-icon | `solo leveling broken hunter dagger` | dagger silhouette, grip, guard proportions | 128×128 item icon |
| 2 | `items/pov_toggle.png` | item-icon | `solo leveling system interface blue button icon` | blue button/icon frame, utility glyph | 128×128 item icon |
| 3 | `items/sprint_tracker_ring.png` | item-icon | `solo leveling sprint tracker ring` | ring silhouette, tracker/meter detail | 128×128 item icon |
| 4 | `entity/antares_ender_dragon.png` | entity-texture | `solo leveling antares dragon monarch` | dragon head/scales, monarch palette | 128×128 entity sheet |
| 5 | `entity/architect.png` | entity-texture | `solo leveling architect kandiaru statue` | statue/architect silhouette, temple motif | 128×128 entity sheet |
| 6 | `entity/cerberus.png` | entity-texture | `solo leveling cerberus demon castle guardian` | hound/guardian form, demon-castle palette | 128×128 entity sheet |
| 7 | `entity/cha_haein.png` | entity-texture | `solo leveling cha hae-in` | hunter silhouette, uniform, sword pose | 64×64 entity sheet |
| 8 | `entity/goto_ryuji.png` | entity-texture | `solo leveling goto ryuji` | mage/guild-master silhouette, staff | 64×64 entity sheet |
| 9 | `entity/hwang_dongsoo.png` | entity-texture | `solo leveling hwang dongsoo` | hunter silhouette, fighter build | 64×64 entity sheet |
| 10 | `entity/itarim_avatar.png` | entity-texture | `solo leveling itarim avatar` | avatar silhouette, void/energy motif | 128×128 entity sheet |
| 11 | `entity/lee_joohee.png` | entity-texture | `solo leveling lee joohee` | healer silhouette, hospital/uniform | 64×64 entity sheet |
| 12 | `entity/rakan.png` | entity-texture | `solo leveling rakan demon noble` | noble/demon silhouette, regal attire | 128×128 entity sheet |
| 13 | `entity/sillad.png` | entity-texture | `solo leveling sillad ice monarch envoy` | ice envoy silhouette, frost motif | 128×128 entity sheet |
| 14 | `entity/song_chiyul.png` | entity-texture | `solo leveling song chiyul` | hunter silhouette, veteran build | 64×64 entity sheet |
| 15 | `entity/thomas_andre.png` | entity-texture | `solo leveling thomas andre goliath` | goliath silhouette, heavy build, suit | 128×128 entity sheet |
| 16 | `entity/woo_jinchul.png` | entity-texture | `solo leveling woo jinchul` | hunter silhouette, agency director | 64×64 entity sheet |
| 17 | `entity/yoo_jinho.png` | entity-texture | `solo leveling yoo jinho` | dwarf hunter silhouette, guild gear | 64×64 entity sheet |

## Sub-1 KB PNG smoke-check queue — 16 files (informational)

These compress below 1 KB legitimately (compact flat-colour sheets / panels). Each still needs an in-game visual smoke-check; stubbed entries (#7, #8, #9, #11, #14, #15, #16 above) are already in the stub queue.

| Asset | Dimensions | Bytes | Reference status | Action |
|-------|------------|-------|------------------|--------|
| `textures/entity/baruka.png` | 64×64 | 749 | mapped | smoke-check in-game |
| `textures/entity/cha_haein.png` | 64×64 | 752 | **stub** | replace via stub #7 |
| `textures/entity/goto_ryuji.png` | 64×64 | 730 | **stub** | replace via stub #8 |
| `textures/entity/hwang_dongsoo.png` | 64×64 | 809 | **stub** | replace via stub #9 |
| `textures/entity/kang_taeshik.png` | 64×64 | 739 | mapped | smoke-check in-game |
| `textures/entity/lee_joohee.png` | 64×64 | 687 | **stub** | replace via stub #11 |
| `textures/entity/shadow_soldier.png` | 64×64 | 702 | mapped | smoke-check in-game |
| `textures/entity/shadow_tusk.png` | 64×64 | 723 | mapped | smoke-check in-game |
| `textures/entity/song_chiyul.png` | 64×64 | 738 | **stub** | replace via stub #14 |
| `textures/entity/sung_jinah.png` | 64×64 | 989 | mapped | smoke-check in-game |
| `textures/entity/tusk.png` | 64×64 | 766 | mapped | smoke-check in-game |
| `textures/entity/woo_jinchul.png` | 64×64 | 735 | **stub** | replace via stub #16 |
| `textures/entity/yoo_jinho.png` | 64×64 | 733 | **stub** | replace via stub #17 |
| `textures/ui/sl_hud_divider.png` | 128×4 | 203 | mapped | smoke-check (flat UI panel) |
| `textures/ui/sl_hud_panel.png` | 128×64 | 757 | mapped | smoke-check (flat UI panel) |
| `textures/blocks/gate_barrier.png` | 32×32 | 730 | mapped | smoke-check (flat block panel) |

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
