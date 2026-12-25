# Handoff Notes — SoloLeveling Production Polish

Branch: `feat/sololeveling-production-polish` (baseline `main` @ `6b24835`)
Repo: `C:\Users\Satyam Kumar\AllInOne_Bedrock`
Pack: `SoloLeveling_BP` + `SoloLeveling_RP` (v1.3.0, manifest clean UTF-8, no mojibake)
PeakHorizon_BP/RP & SuperBoats_BP/RP: NOT touched (verified 0 diffs via `git status`).
PR #1: `https://github.com/Etherealanime/AllInOne_Bedrock/pull/1` — open against
`feat/sololeveling-production-polish`; nothing committed/pushed this pass yet.

## Commit plan (2 commits, then push + PR update)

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

## Java vs Rust boundary (final)

Java (Fabric 1.20.2, Yarn, Java 17) owns mod lifecycle, registries, mixins,
entity/boss hooks, UI/HUD glue, and typed NativeBridge declarations. Rust
(cdylib + CLI) owns JNI-exposed dungeon layout/scoring, shadow/aggro math, XP
tables with catch_unwind at every boundary, and off-game validators.
Boundary: `com.sololeveling.hybrid.nativebridge.NativeBridge` (13 native
methods, `guarded`/`catch_unwind`, fallbacks null/-1/0/0.0/false).
Contracts: `sololeveling.dungeon.v1`, `sololeveling.xp.v1`,
`sololeveling.validator.v1`, `sololeveling.jni.v1`.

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
* `/scriptevent sl:jinah_home`, `/scriptevent sl:jinah_hospital` — Sung Jinah NPC.
No Java-edition debug commands are used.

## Verified status

* cargo test: 33 passed, 0 failed.
* cargo build --release: solo_leveling_core.dll + sl-validator.exe (Windows);
  sl-validator all . → `[ok] no validation errors`.
* scripts/check-java.ps1: Java compile OK (65 main + stub sources, 1 test);
  JNI smoke test OK: 32 checks.
* Bedrock offline: node --check 20/20 JS valid; JSON parse 0 errors; BP/RP
  parity 28/28 entity IDs / textures / lang entity keys; enc_scan 0 invalid
  UTF-8 / BOM / U+FFFD; tools/validate_references.py errors=0; 16 sub-1 KB PNGs
  reported (informational); item display_name removed from all 15 items.
* Not run here (no toolchain/live client): Gradle/Loom `gradle build`,
  `gradle runClient`, live Minecraft 1.20.2 client/server, Bedrock in-game
  checklist.

## Known remaining Bedrock limitations (document honestly)

* Boss phase-transition auto-trigger at HP < 30% not scripted (entity
  groups/events exist only); Java scaffold demonstrates via SoloBoss/BossHooks.
* combat_skills.js only mutilate/ruler/domain beyond placeholders.
* No live-game validation possible in this environment.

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
