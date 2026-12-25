# Stub & Placeholder Checklist — SoloLeveling_RP

Every asset below lacks an explicit, verified Pinterest pin mapping from the 27-query research pass (2026-12-25).
These are flagged as **stubs** and need manual artist replacement (or at minimum a new Pinterest lookup) before shipping as reference-backed art.
Do not copy anime frames or pin images directly; build original/template art from the pin's silhouette, palette, proportions or motif only.

Machine-readable source: [`asset_map.json`](asset_map.json) (`status: "stub"`, `suggested_query`).

## Stubs needing lookup + manual replacement

| # | Asset PNG | Category | Why flagged | Exact next Pinterest query |
|---|----------|----------|-------------|----------------------------|
| 1 | `items/broken_hunter_dagger.png` | item-icon | No dedicated Pinterest pin found in the 27 queries; generic dagger assortments are not an explicit mapping. | `solo leveling broken hunter dagger` |
| 2 | `items/pov_toggle.png` | item-icon | Original utility icon (non-canon dual-POV toggle); no matching pin in the 27 queries. | `solo leveling system interface blue button icon` |
| 3 | `items/sprint_tracker_ring.png` | item-icon | No dedicated Pinterest pin found in the 27 queries. | `solo leveling sprint tracker ring` |
| 4 | `entity/antares_ender_dragon.png` | entity-texture | No dedicated Antares pin found; dragon pins returned by kamish_wrath are Kamish, not Antares. | `solo leveling antares dragon monarch` |
| 5 | `entity/architect.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling architect kandiaru statue` |
| 6 | `entity/cerberus.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling cerberus demon castle guardian` |
| 7 | `entity/cha_haein.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling cha hae-in` |
| 8 | `entity/goto_ryuji.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling goto ryuji` |
| 9 | `entity/hwang_dongsoo.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling hwang dongsoo` |
| 10 | `entity/itarim_avatar.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling itarim avatar` |
| 11 | `entity/lee_joohee.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling lee joohee` |
| 12 | `entity/rakan.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling rakan demon noble` |
| 13 | `entity/sillad.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling sillad ice monarch envoy` |
| 14 | `entity/song_chiyul.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling song chiyul` |
| 15 | `entity/thomas_andre.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling thomas andre goliath` |
| 16 | `entity/woo_jinchul.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling woo jinchul` |
| 17 | `entity/yoo_jinho.png` | entity-texture | No dedicated pin found in the 27 queries. | `solo leveling yoo jinho` |

## Sub-1 KB PNG report (all textures)

These files are below 1 KB. They are reported by `sl-validator all` and `sl-validator png SoloLeveling_RP/textures`.
Sub-1 KB is informational only: compact flat-colour 64×64 entity sheets compress below 1 KB legitimately, while UI/block files are tiny flat panels.
Each entry still needs a visual smoke-check in-game; stubbed entries are already listed above.

| Asset | Dimensions | Bytes | Reference status | Note |
|-------|------------|-------|------------------|------|
| `textures/entity/baruka.png` | 64x64 | 749 | mapped | compact 64x64 sheet |
| `textures/entity/cha_haein.png` | 64x64 | 752 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/entity/goto_ryuji.png` | 64x64 | 730 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/entity/hwang_dongsoo.png` | 64x64 | 809 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/entity/kang_taeshik.png` | 64x64 | 739 | mapped | compact 64x64 sheet |
| `textures/entity/lee_joohee.png` | 64x64 | 687 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/entity/shadow_soldier.png` | 64x64 | 702 | mapped | compact 64x64 sheet |
| `textures/entity/shadow_tusk.png` | 64x64 | 723 | mapped | compact 64x64 sheet |
| `textures/entity/song_chiyul.png` | 64x64 | 738 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/entity/sung_jinah.png` | 64x64 | 989 | mapped | compact 64x64 sheet |
| `textures/entity/tusk.png` | 64x64 | 766 | mapped | compact 64x64 sheet |
| `textures/entity/woo_jinchul.png` | 64x64 | 735 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/entity/yoo_jinho.png` | 64x64 | 733 | stub | compact 64x64 sheet; stub - needs replacement |
| `textures/ui/sl_hud_divider.png` | 128x4 | 203 | mapped | flat-colour UI/block panel |
| `textures/ui/sl_hud_panel.png` | 128x64 | 757 | mapped | flat-colour UI/block panel |
| `textures/blocks/gate_barrier.png` | 32x32 | 730 | mapped | flat-colour UI/block panel |

## Mapping summary

- Assets audited: **51**
- Mapped with explicit pins: **34**
- Stubs: **17**
- Sub-1 KB PNGs: **16**

## How the next pass should use this list

1. Run the exact query (or a tighter one) in Pinterest and record the selected pin ID + URL + element taken in `asset_map.json`.
2. Keep the current PNG only as an original under-drawing; redraw silhouette/palette from the pin without tracing.
3. Flip `status` to `"mapped"`, remove the row from this table (move it into `PINTEREST_REFS.md`), and rerun `python tools/validate_references.py` (or `sl-validator all .`).
