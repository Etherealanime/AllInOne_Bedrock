# Handoff Notes — SoloLeveling Production Polish

Branch: `feat/sololeveling-production-polish` (baseline `main` @ `6b24835`)
Repo: `C:\Users\Satyam Kumar\AllInOne_Bedrock`
Pack: `SoloLeveling_BP` + `SoloLeveling_RP` (v1.3.0, manifest clean UTF-8, no mojibake)
PeakHorizon_BP/RP & SuperBoats_BP/RP: NOT touched (verified 0 diffs via `git status`).
PR #1: `https://github.com/Etherealanime/AllInOne_Bedrock/pull/1` — open against
`feat/sololeveling-production-polish`; pushed; PR body updated.

## Commit plan (6 commits, pushed + PR updated)

Commit 1 — `feat: reference-backed SoloLeveling audit and Bedrock test notes`
  (Bedrock pack fixes + PINTEREST_REFS.md + assets/pinterest_refs/ +
   tools/validate_references.py + HANDOFF_NOTES.md)
Commit 2 — `feat: Java/Rust hybrid scaffold for SoloLeveling contract`
  (solo-leveling-hybrid/ rust + java-fabric + docs + scripts/check-java.ps1)
Commit 3 — `feat: CI workflow, Pinterest art replacement plan, Rust/Java parity tests`
  (.github/workflows/sololeveling-hybrid.yml,
   assets/pinterest_refs/ART_REPLACEMENT_PLAN.md,
   rust/src/shadow.rs + rust/src/xp.rs parity test expansion,
   java-fabric/.../NativeBridgeSmokeTest.java all 17 boss XP entries)
Commit 4 — `feat: release cut prep, CI hardening, artist execution package`
  (.github/workflows/sololeveling-hybrid.yml hardening: cache, artifacts,
   release-packaging commands; assets/pinterest_refs/ART_REPLACEMENT_PLAN.md
   expanded with priority order/naming conventions; HANDOFF_NOTES.md gameplay
   hardening + updated verified status)
Commit 5 — `feat: release readiness & Bedrock packaging checklist`
  (HANDOFF_NOTES.md: Loom blocker exact output recorded,
   .mcpack/.mcaddon bundling + Content Log + Android/Infinix Hot 20 5G steps,
   verified status + parity lock confirmed)
Commit 6 — `fix: Bedrock boss phase hook + combat_skills expansion plan`
  (SoloLeveling_BP/scripts/story_manager.js: guarded sl:phase_transition
   scriptevent, idempotent, try/catch, no auto-polling;
   HANDOFF_NOTES.md: precise combat_skills.js expansion plan + phase_transition
   test command; PeakHorizon_*/SuperBoats_* untouched)

Commit 1 — `feat: reference-backed SoloLeveling audit and Bedrock test notes`
  Modified Bedrock packs (uncommitted audit fixes):
    * SoloLeveling_BP/items/*.json (12 files): removed `minecraft:display_name`
      §-strings (names now come from en_US.lang).
    * SoloLeveling_BP/scripts/shadow_legion.js: exported DEFAULT_SHADOW_CAP,
      added SHADOW_ALIASES + resolveShadowEntity, summonShadow allowlist guard
      (dedicated sl:shadow_* commanders only, hostile boss IDs refused).
    * SoloLeveling_BP/scripts/main.js: imports resolveShadowEntity, validates
      sl:arise target; keeps `./narrative_engine.js` import and single-owner
      scriptevents; no main.json.
    * SoloLeveling_BP/scripts/dungeon_builder.js: fog push/pop balance + deferred
      dispatcher fix.
  New:
    * PINTEREST_REFS.md — Reference Log: 27 queries, 669 pins indexed, 64 explicit
      pin refs, pinned per-asset URLs/IDs + element taken.
    * assets/pinterest_refs/{README.md,asset_map.json,queries.json,stub_checklist.md}
      — 34 mapped / 17 stub / 51 assets / 16 sub-1 KB PNGs reported (informational).
    * tools/validate_references.py — offline reference-pack validator.
    * HANDOFF_NOTES.md — this file (full update).
Commit 2 — `feat: Java/Rust hybrid scaffold for SoloLeveling contract`
  New `solo-leveling-hybrid/` tree (standalone from Bedrock packs):
    * rust/ — cargo test 33 pass; cargo build --release OK.
      src/{lib,dungeon,shadow,xp,validator,jni_bridge}.rs,
      src/bin/sl_validator.rs, Cargo.toml, README.md, .gitignore.
    * java-fabric/ — Fabric 1.20.2 scaffold (Yarn mappings, Java 17, Fabric API
      0.91.6+1.20.2). build.gradle, gradle.properties, settings.gradle,
      fabric.mod.json, solo-leveling-hybrid.mixins.json, README.md.
      src/main/java/com/sololeveling/hybrid/{SoloLevelingHybridMod,
      SoloLevelingHybridClient, registry/{ModItems,ModBlocks,ModEntities,
      ModEntityAttributes}, entity/{ShadowSoldierEntity,DemonKingBaranEntity},
      boss/{SoloBoss,BossHooks}, mixin/{MobEntityMixin,InGameHudMixin},
      client/hud/{SlHudOverlay,SlHudState}, client/render/{ShadowSoldierRenderer,
      DemonKingBaranRenderer}, shadow/ShadowArmyService,
      nativebridge/NativeBridge.java}.
      src/main/resources/assets/sl/{lang/en_us.json,textures/{ui/{sl_hud_panel,
      sl_hud_divider},entity/{shadow_soldier,baran}}.png}.
      src/test/java/.../NativeBridgeSmokeTest.java.
      compile-stubs/ (offline javac stubs, NOT shipped).
    * scripts/check-java.ps1 — JDK21 stub compile + JNI smoke test vs release DLL
      (32 checks OK).
    * docs/CONTRACT.md — JNI signatures, JSON contracts, limits, fallbacks.
    * docs/BUILD_AND_TEST.md — offline compile check, Loom build notes,
      Bedrock-only test command checklist, verified/not verified matrix.

## CI / GitHub Actions

* `.github/workflows/sololeveling-hybrid.yml` — runs on push/PR to
  `feat/sololeveling-production-polish` and `main`:
  - Rust: `cargo test`, `cargo build --release`
  - `sl-validator all .` (manifest/lang/PNG/text-tree/Pinterest refs)
  - JDK 21: `scripts/check-java.ps1` stub compile + JNI smoke test via pwsh
  - Python validators (validate_references, validate_js, validate_json,
    verify_parity, verify_anims, verify_sounds, enc_scan) with PYTHONIOENCODING=utf-8
  - Loom build: documented as blocker (no Gradle/Loom toolchain or
    maven.fabricmc.net network in this environment); `build.gradle`,
    `gradle.properties`, `settings.gradle` present and source-validated only.

## Pinterest-First Art Replacement Plan

* `assets/pinterest_refs/ART_REPLACEMENT_PLAN.md` — actionable artist/Blockbench
  replacement queue for all 17 stubs (3 items + 14 entities) with exact next
  Pinterest queries, plus 16 sub-1 KB PNG smoke-check queue (informational).
  Rules: pins are visual guides only; original/template art only; never copy
  anime frames or trace; never invent unmapped specs. After each artist pass,
  flip `asset_map.json` status to `"mapped"` with pin_id/url/element_taken and
  re-run `sl-validator all .` / `tools/validate_references.py`.

## Java vs Rust boundary (final)

Java (Fabric 1.20.2, Yarn, Java 17) owns mod lifecycle, registries, mixins,
entity/boss hooks, UI/HUD glue, and typed NativeBridge declarations. Rust
(cdylib + CLI) owns JNI-exposed dungeon layout/scoring, shadow/aggro math, XP
tables with catch_unwind at every boundary, and off-game validators.
Boundary: `com.sololeveling.hybrid.nativebridge.NativeBridge` (13 native
methods, `guarded`/`catch_unwind`, fallbacks null/-1/0/0.0/false).
Contracts: `sololeveling.dungeon.v1`, `sololeveling.xp.v1`,
`sololeveling.validator.v1`, `sololeveling.jni.v1`.

## Rust + Java parity tests (vs shadow_legion.js / boss_loot.js)

Rust (`solo-leveling-hybrid/rust/src/`):
* `shadow.rs::tests::cap_matches_bedrock_shadow_legion_js` — cap 4/6 from
  shadow_legion.js DEFAULT_SHADOW_CAP/UPGRADED_SHADOW_CAP
* `shadow.rs::tests::constants_match_shadow_legion_js_exports` — all four
  math constants (0.12 / 0.10 / 2.0 / 0.08)
* `shadow.rs::tests::{summon_gate_matches_bedrock_cap, aggro_matches_bedrock_formula,
  aggro_sanitizes_bad_inputs_like_bedrock_guard, damage_multiplier_matches_bedrock}`
* `xp.rs::tests::boss_table_matches_boss_loot_js` — all 17 boss XP entries
  cross-checked against boss_loot.js BOSS_REWARDS[*].xp

Java (`NativeBridgeSmokeTest.java`):
* 48 checks (was 32): all 17 boss XP entries vs boss_loot.js, shadow cap
  4/6, summon gate, aggro 16.694/2.0/34.4, damage 1.32/1.48, XP threshold,
  applyXpGain, manifest/lang/PNG validators via JNI

## Bedrock Gameplay & Parity Hardening

Confirmed parity (Rust `shadow.rs`/`xp.rs` + Java `NativeBridgeSmokeTest` match Bedrock):
* `shadow_legion.js` DEFAULT_SHADOW_CAP=4 / UPGRADED_SHADOW_CAP=6 == Rust `compute_shadow_cap`.
* `shadow_legion.js` summonShadow cap gate == Rust `can_summon_shadow` (refuse current>=cap).
* Aggro formula `base*(1+0.12*shadows)/(1+0.10*distance)+bonus` == Rust `compute_shadow_aggro` (16.694/2.0/34.4).
* Damage `1+0.08*shadows` clamped 0..=6 == Rust `shadow_damage_multiplier` (1.32/1.48).
* `boss_loot.js` BOSS_REWARDS[*].xp (17 entries) == Rust `BOSS_XP_TABLE` == Java smoke test all 17 entries.

Remaining Bedrock gaps (document honestly — actionable TODO, not blocked):

1. **Boss HP<30% auto-phase transition.** NO damage/health poller exists anywhere in
   `SoloLeveling_BP/scripts/`; no `getHealth`/`getMaxHealth` watcher fires `sl:phase_transition`.
   IMPLEMENTED (guarded, opt-in): `story_manager.js` now handles `/scriptevent sl:phase_transition
   <bossTypeId>` — removes `sl:phase_1`, adds `sl:phase_2` component group, idempotent via
   entity dynamic property `sl:phase2`, try/catch throughout, no auto-polling (avoids mobile
   perf regressions and tick-test breakage). Test manually:
   `/scriptevent sl:phase_transition sl:baran`. The auto-trigger (poll boss health each tick and
   fire this when health/maxHealth < 0.30) remains the exact blocker for live testing.
2. **`combat_skills.js` expansion.** Only `mutilate`/`ruler`/`domain` implemented; remaining named
   skills are placeholders. EXACT expansion plan (do not implement without live testing):
   - Add `shadow_extract` (arise from fallen boss via `shadow_legion.js.ariseFrom`),
     `blink` (short teleport + dodge), `rage` (temporary atk/speed buff) as new `sl:skill`
     cases, each with `checkCooldown`, `telegraphThen` wind-up, `system.runTimeout`,
     KB-resistance-scaled knockback, and `perf_watchdog.js.shouldSpawnAmbientFX()` gating —
     mirroring the existing three skills exactly so nothing breaks.
   - Register each new skill in `main.js`/`story_manager.js` scriptevent dispatch if not already.
   - Document each added skill's command string in HANDOFF_NOTES.md Bedrock test commands.
3. No live-game validation possible in this environment; Bedrock in-game test commands remain the
   manual acceptance checklist (below).

## Bedrock test commands (no F3, no /data get, no /tellraw,
no /functions loot_tables:list)

All commands run in a Bedrock 1.21.50+ world with both packs active:
* `/scriptevent sl:gate` — first-scene street + gate barrier.
* `/scriptevent sl:gate_status` — locked/open areas.
* `/scriptevent sl:cap 6` then `/scriptevent sl:arise` ×7 — cap 4/6, 7th refused;
  `/scriptevent sl:arise igris` / `sl:shadow_beru` / `bogus` — allowlist guard.
* `/scriptevent sl:recall`, `/scriptevent sl:dungeon <tier>`
  (e_rank/carthenon/redgate/demon_castle/monarch), `/scriptevent sl:dungeon_exit`,
  `/scriptevent sl:dungeon nope` — safe error.
* `/scriptevent sl:train pushup 10`, `/scriptevent sl:scene scene_01`,
  `/scriptevent sl:weapon sl:kasaka_fang`, `/scriptevent sl:menu`,
  `/scriptevent sl:pov`, `/scriptevent sl:daily`.
* `/give @s sl:broken_hunter_dagger`, `/summon sl:baran`, `/summon sl:igris`
  — lang names, boss bar, boss XP (Igris 350), Arise prompt maps to shadow_igris.
* `/scriptevent sl:phase_transition sl:baran` — guarded phase-1→phase-2 transition
  (no crash on missing boss; idempotent on repeat).
* `/scriptevent sl:jinah_home`, `/scriptevent sl:jinah_hospital` — Sung Jinah NPC.
No Java-edition debug commands are used.

## Verified status

* cargo test: 34 passed, 0 failed (shadow + xp parity tests expanded).
* cargo build --release: solo_leveling_core.dll + sl-validator.exe (Windows);
  sl-validator all . → `[ok] no validation errors`.
* scripts/check-java.ps1: Java compile OK (65 main + stub sources, 1 test);
  JNI smoke test OK: 48 checks (all 17 boss XP entries).
* Bedrock offline: node --check 20/20 JS valid; JSON parse 0 errors; BP/RP
  parity 28/28 entity IDs / textures / lang entity keys; enc_scan 0 invalid
  UTF-8 / BOM / U+FFFD; tools/validate_references.py errors=0; 16 sub-1 KB PNGs
  reported (informational); item display_name removed from all 15 items.
* Not run here (no toolchain/live client): Gradle/Loom `gradle build`,
  `gradle runClient`, live Minecraft 1.20.2 client/server, Bedrock in-game
  checklist.

## Release Packaging — Loom (BLOCKED, exact output recorded)

Attempted real Gradle + Fabric Loom packaging on `feat/sololeveling-production-polish`:

```
gradle --version
-> "The term 'gradle' is not recognized as the name of a cmdlet, function,
   script file, or operable program."   (CommandNotFoundException, Gradle 8.x not installed)
Test-Path solo-leveling-hybrid/java-fabric/gradlew -> False   (no wrapper)
Test-Path solo-leveling-hybrid/java-fabric/gradlew.bat -> False  (no wrapper)
```

`build.gradle`, `gradle.properties`, and `settings.gradle` are present and
source-validated (Fabric Loom 1.4-SNAPSHOT, Minecraft 1.20.2, Yarn
1.20.2+build.4, Loader 0.14.22, Fabric API 0.91.6+1.20.2, Java 17), but the
Loom build cannot execute in this environment because:

1. Gradle 8.x is not installed on this machine.
2. No `gradlew` wrapper is checked in to `solo-leveling-hybrid/java-fabric/`.
3. No network access to `maven.fabricmc.net` to resolve Fabric artifacts.

Release-packaging commands (to run on a machine with Gradle 8.x + network):

```
cd solo-leveling-hybrid/java-fabric
gradle build                # produces build/libs/solo-leveling-hybrid-0.1.0.jar
gradle runClient            # or runServer (needs live Fabric client)
```

Native runtime wiring: build the Rust cdylib first
`cargo build --release --manifest-path solo-leveling-hybrid/rust/Cargo.toml`,
then pass `-Djava.library.path=<.../rust/target/release>` so `NativeBridge`
finds `solo_leveling_core.dll` / `.so`. `NativeBridge` degrades gracefully
(logs an error, HUD shows `n/a`) when the library is absent.

Bedrock pack packaging: `./package-bedrock.ps1 -OutputDir release`
produces `SoloLeveling_BP.mcpack`, `SoloLeveling_RP.mcpack`, and
`SoloLeveling_Addon.mcaddon` (release/ is gitignored). Run on a machine with
Gradle 8.x + network for the Loom jar; run `package-bedrock.ps1` on any
machine with PowerShell 5.1+ for Bedrock .mcpack/.mcaddon bundles.

## Bedrock Packaging (.mcpack/.mcaddon) & Content Log Checklist

Repeatable bundling + import steps for `SoloLeveling_BP` and `SoloLeveling_RP`:

1. **Zip each pack** (do not zip the parent folder; zip contents):
   * `SoloLeveling_BP/` → `SoloLeveling_BP.mcpack` (manifest `type: data` + `script`)
   * `SoloLeveling_RP/` → `SoloLeveling_RP.mcpack` (manifest `type: resources`)
   Combine into `SoloLeveling_Addon.mcaddon` containing both `.mcpack` files.
2. **Content Log verification** (Android/Infinix Hot 20 5G):
   * Install both packs; activate in world settings (BP depends on RP).
   * Open Settings → Profile → Content Log; confirm:
     - `SoloLeveling_BP` v1.3.0 loads with 0 script errors.
     - `SoloLeveling_RP` v1.3.0 loads with 0 missing texture/model errors.
     - No `§` display_name strings appear in item names (cleaned in audit).
   * `/scriptevent sl:gate_status` — lists locked/open areas (no script crash).
   * `/summon sl:baran` — boss bar appears; defeat → Arise prompt maps to
     `sl:shadow_igris` (allowlist guard works).
   * `/scriptevent sl:cap 6` then `/scriptevent sl:arise` ×7 — 7th summon
     refused ("Cap reached 6/6").
   * `/scriptevent sl:dungeon monarch` → shell builds; `/scriptevent sl:dungeon_exit`.
   * `/give @s sl:broken_hunter_dagger` — lang name shown, no raw §-string.
   * `/scriptevent sl:jinah_home` — Sung Jinah NPC spawns (peaceful, nameable).
3. **Bedrock-only commands** — no `F3`, `/data get`, `/tellraw`,
   `/functions loot_tables:list` used anywhere.

## Reference log summary (Pinterest first)

27 queries run, 669 pins indexed (23-25 pins each), all succeeded; contact
sheets/raw JSON stay in temp research folder (not committed). Reference rule:
pins are visual guides only; all shipped textures/particles are original
template art — no anime frames, pin images, or traced artwork copied.
51 assets: 34 mapped with explicit pins/URLs/element taken, 17 stubs with exact
next queries needing manual artist replacement; 16 sub-1 KB PNGs reported
(informational). artifact counts: mapped 34 / stubs 17 / pin refs 64 /
queries 27 / sub_1kb 16.

## Manifests

SoloLeveling_BP and SoloLeveling_RP v1.3.0; RP UUID `6fd761ac-6821-4c57-a661-80cb162c8f6a`;
BP depends on RP; BP script module dependencies `@minecraft/server` 1.13.0 and
`@minecraft/server-ui` 1.3.0 (no UUID — script-module dependency shape,
supported by validator). Both manifests clean UTF-8 without BOM/mojibake.
