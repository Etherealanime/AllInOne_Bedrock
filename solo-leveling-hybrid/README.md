# Solo Leveling Hybrid (Java + Rust)

Standalone Fabric 1.20.2 scaffold that pairs a Java mod layer with a Rust JNI
core for the Solo Leveling project. It is kept separate from `SoloLeveling_BP` /
`SoloLeveling_RP` (the Bedrock add-on): the Bedrock packs keep shipping as-is,
while this folder prototypes the same gameplay rules with typed Java hooks and
native math/validators.

## Java vs Rust boundary

| Layer | Location | Owns |
|-------|----------|------|
| Java (Fabric 1.20.2, Yarn, Java 17) | `java-fabric/` | Mod lifecycle, registries (15 items, `sl:gate_barrier`, 2 reference entities), entity classes, boss phase-2 hook, Mixins (`MobEntity#setTarget`, `InGameHud#render`), HUD overlay glue, entity renderers, and the typed `NativeBridge` wrapper. |
| Rust (`cdylib` + CLI) | `rust/` | Dungeon layout generation/scoring, shadow cap/aggro/damage math, XP thresholds + boss XP table, `catch_unwind`-guarded JNI exports, and off-game validators (`manifest.json`, `en_US.lang`, PNG headers/sub-1 KB report, text hygiene, Pinterest reference map). |

The only Java -> Rust entry point is
`com.sololeveling.hybrid.nativebridge.NativeBridge` (13 native methods).
Full signatures, JSON contracts, bounds and panic fallbacks: `docs/CONTRACT.md`.

## Directory layout

```
solo-leveling-hybrid/
  README.md
  docs/CONTRACT.md            JNI signatures, JSON contracts, limits, fallbacks
  docs/BUILD_AND_TEST.md      Offline compile check, Loom build, Bedrock test commands
  rust/                       solo_leveling_core crate (cdylib + sl-validator)
  java-fabric/
    build.gradle              Real Fabric Loom 1.20.2 build
    gradle.properties         MC 1.20.2, Yarn 1.20.2+build.4, Loader 0.14.22, Fabric API 0.91.6+1.20.2
    src/main/java/            com.sololeveling.hybrid.*
    src/main/resources/       fabric.mod.json, mixins json, assets/sl/* (lang + 4 textures)
    src/test/java/            NativeBridgeSmokeTest (dependency-free JNI smoke test)
    compile-stubs/            Offline Yarn/Fabric/Mixin compile stubs (NOT shipped in the jar)
  scripts/check-java.ps1      Compiles main + stubs with JDK and runs the JNI smoke test
```

## Quick start

```powershell
# 1. Rust unit tests + release native library / CLI
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
cargo test  --manifest-path solo-leveling-hybrid/rust/Cargo.toml
cargo build --release --manifest-path solo-leveling-hybrid/rust/Cargo.toml

# 2. Java compile check (stubs) + JNI smoke test against the release DLL
& solo-leveling-hybrid/scripts/check-java.ps1

# 3. Offline validators
& solo-leveling-hybrid/rust/target/release/sl-validator.exe all .
python tools/validate_references.py
```

## What is in the scaffold

* **Items (15):** every `SoloLeveling_BP/items/*.json` identifier is registered
  in `ModItems`; Java names mirror `en_US.lang` in
  `src/main/resources/assets/sl/lang/en_us.json`.
* **Blocks (1):** `sl:gate_barrier` (unbreakable, blast-resistant, luminance 11).
* **Entities (2 of 28 as end-to-end examples):** `sl:shadow_soldier` and
  `sl:baran` span entity class + attributes + renderer + HUD/boss hook. The
  remaining 26 Bedrock entities are deliberate port work, not wired here.
* **Boss hook:** `SoloBoss` / `BossHooks` (`ServerTickEvents.END_WORLD_TICK`)
  drives the missing Bedrock phase-2 auto-transition when HP < 30%.
* **Mixins:** `MobEntityMixin` (`setTarget` -> Rust aggro formula) and
  `InGameHudMixin` (`render` -> `SlHudOverlay`).
* **Textures:** the 4 Java resource PNGs are exact copies of the original
  template textures in `SoloLeveling_RP/textures/` (`sl_hud_panel`,
  `sl_hud_divider`, `shadow_soldier`, `baran`). Their Pinterest guides are
  logged in `../PINTEREST_REFS.md`; no pin/anime image bytes are included.

## Verification status

* Rust: `cargo test` passes (33 tests); `cargo build --release` succeeds;
  `sl-validator all .` reports `[ok] no validation errors`.
* Java: `scripts/check-java.ps1` compiles all Java sources with `javac --release
  17` against the stubs and `NativeBridgeSmokeTest` passes 32 checks against the
  release DLL.
* **Not verified here:** the Gradle/Loom build (`build.gradle`) was not executed
  (no Gradle/Loom download in this environment) and nothing was run inside a
  live Minecraft 1.20.2 client/server. See `docs/BUILD_AND_TEST.md`.
