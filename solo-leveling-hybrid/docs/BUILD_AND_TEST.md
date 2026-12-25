# Build and Test

Two independent halves live in this repo:

1. **Hybrid scaffold** (`solo-leveling-hybrid/`) - Rust native core + Fabric
   1.20.2 Java layer.
2. **Bedrock add-on** (`SoloLeveling_BP/` + `SoloLeveling_RP/`) - scripts, data
   and resources verified offline and by Bedrock-only in-game commands.

## 1. Prerequisites

* Rust stable (`cargo`/`rustc`; tested with 1.101.0). On this machine cargo is
  under `%USERPROFILE%\.cargo\bin` and not on PATH by default:
  `$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"`.
* JDK 17+ (tested with JDK 21; pass `-JdkHome <jdk>` or set `JAVA_HOME`).
* Python 3.10+ for `tools/*.py` offline checks (no third-party packages).
* Node.js 18+ for `node --check` on Bedrock scripts.
* Optional for the real Java build: Gradle 8.x and network access to
  `maven.fabricmc.net` / Mojang mappings (not required for the offline compile
  check).

## 2. Rust native core

Run from the repo root:

```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
cargo test  --manifest-path solo-leveling-hybrid/rust/Cargo.toml
cargo build --release --manifest-path solo-leveling-hybrid/rust/Cargo.toml
```

Expected (verified):

* `cargo test`: **33 passed; 0 failed** (dungeon, shadow, xp, validator, JNI
  contract tests, plus `sl_validator` and doc-tests with 0 tests).
* `cargo build --release`: produces
  `solo-leveling-hybrid/rust/target/release/solo_leveling_core.dll` and
  `sl-validator.exe` on Windows (`.so` / `.dylib` + `sl-validator` elsewhere).
* No warnings in the library, binary, or test targets.

## 3. Java compile check + JNI smoke test (offline)

`java-fabric/compile-stubs/` contains minimal Yarn 1.20.2, Fabric API
0.91.6+1.20.2, SpongePowered Mixin and SLF4J stubs that mirror the signatures
used by the Java sources. They exist so the Java layer can be type-checked
without Gradle/Loom; they are **not** shipped and must not be added to the mod
jar.

```powershell
& solo-leveling-hybrid/scripts/check-java.ps1
# or: powershell -ExecutionPolicy Bypass -File solo-leveling-hybrid/scripts/check-java.ps1 -JdkHome "C:\path\to\jdk"
```

What it does (verified):

1. Compiles all `java-fabric/src/main/java` sources + `compile-stubs` with
   `javac --release 17 -encoding UTF-8 -Xlint:all,-serial` into
   `java-fabric/build/stub-check/main` (ignored by git).
2. Compiles `src/test/java/.../NativeBridgeSmokeTest.java` against that output.
3. Runs `NativeBridgeSmokeTest` with
   `-Djava.library.path=<solo-leveling-hybrid/rust/target/release>` against
   the release DLL: **`NativeBridge JNI smoke test OK: 32 checks`**.

`-SkipSmoke` stops after compilation. If the release DLL is missing the script
exits with code 3 and asks you to run `cargo build --release` first.

The smoke test covers: load/idempotency, contract version, dungeon
determinism + bounds error JSON + malformed layout `-1`, shadow cap 4/6,
summon gate, aggro math + sanitizing, damage multiplier clamps, XP threshold /
boss table / unknown entity 0, XP gain JSON, clean + BOM manifest audit, clean
+ broken lang audit (duplicate, missing `=`, mojibake), PNG metadata (tiny
sub-1 KB flag, invalid bytes).

## 4. Real Fabric/Loom build

`java-fabric/build.gradle`, `gradle.properties` and `settings.gradle` target:

* Minecraft `1.20.2`, Yarn `1.20.2+build.4`, Fabric Loader `0.14.22`,
  Fabric API `0.91.6+1.20.2`, Fabric Loom `1.4-SNAPSHOT`, Java 17.

```powershell
# from solo-leveling-hybrid/java-fabric (needs Gradle 8.x + network)
gradle build          # produces build/libs/solo-leveling-hybrid-0.1.0.jar
gradle runClient      # or runServer
```

To let the game find the native library, add the Rust release folder to the
run's JVM args, for example in your Loom run configuration:

```
-Djava.library.path=C:/Users/<you>/AllInOne_Bedrock/solo-leveling-hybrid/rust/target/release
```

(On Linux/macOS use `.../libsolo_leveling_core.so` / `.dylib` in the same
directory.) If the library is absent, the Java layer still registers items,
blocks, entities and hooks, logs an error, and `SlHudOverlay` shows `n/a` for
the shadow cap instead of calling native code.

**Honest status:** this Gradle/Loom build was **not executed** while authoring
(no Gradle/Loom toolchain in the environment). It is validated only at the
source level by `check-java.ps1`. Treat Loom configuration as a documented
starting point, not a tested build.

## 5. Bedrock pack validation (offline)

```powershell
# Rust off-game validators (manifests, lang, UTF-8/BOM/mojibake text scan,
# PNG headers + sub-1 KB report, Pinterest reference map)
& solo-leveling-hybrid/rust/target/release/sl-validator.exe all .

# Python reference-pack validator
python tools/validate_references.py

# JavaScript syntax (expects 20/20 files valid)
Get-ChildItem SoloLeveling_BP/scripts -Filter *.js |
  ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { "FAIL $($_.Name)" } }

# JSON parse check for the packs (expects 0 errors)
python -c "import json,pathlib; root=pathlib.Path('.'); files=[p for d in ('SoloLeveling_BP','SoloLeveling_RP') for p in (root/d).rglob('*.json')]; bad=[]; [bad.append(str(p)) for p in files if not json.loads(p.read_text(encoding='utf-8'))]; print(len(files),'json files; errors:',len(bad))"
```

Verified outputs at handoff:

* `sl-validator all .` -> `[ok] no validation errors`.
  * BP manifest (+2 script module dependencies `@minecraft/server` 1.13.0,
    `@minecraft/server-ui` 1.3.0), RP manifest valid.
  * `en_US.lang`: 46 keys, 44 expected from BP items/blocks/entities, 0
    warnings.
  * BP text scan 65 files, RP text scan 73 files, clean UTF-8 / no BOM /
    no mojibake.
  * PNG scan: 46 PNGs, 148,498 bytes, **16 sub-1 KB PNGs reported
    (informational)**, 0 invalid.
  * Pinterest refs: 51 assets, 34 mapped, 17 stubs, 64 pin refs, 16 sub-1 KB
    flags, 27 queries.
* `node --check`: 20/20 JS files valid (0 failures).
* JSON parse: 0 errors; BP/RP parity 28/28 for entity IDs, entity textures,
  and `entity.sl:*.name` lang keys.
* `enc_scan`: 0 invalid UTF-8 / BOM / U+FFFD across json/js/lang/md/txt.
* `tools/validate_references.py`: exit 0 (no errors).

## 6. Bedrock-only in-game test checklist

Run these in a Minecraft Bedrock 1.21.50+ world with `SoloLeveling_BP` and
`SoloLeveling_RP` active (allow the pack's script API experiment / Beta APIs
when prompted). Commands below use only Bedrock commands (`/scriptevent`,
`/give`, `/summon`, `/gamemode`, `/kill`, `/tp`); no Java-edition debug tools
are needed.

| Area | Command | What to look for |
|------|---------|------------------|
| Load / names | `/give @s sl:broken_hunter_dagger` and `/summon sl:baran` | Names match `en_US.lang`; no raw `minecraft:display_name` `§` strings on items. |
| Gate | `/scriptevent sl:gate` | First-scene street + gate barrier builds; `sl:gate_status` lists locked/open areas. |
| Shadow cap | `/scriptevent sl:cap 6`, then `/scriptevent sl:arise` 7 times | First 6 summons succeed; 7th reports cap reached (`6/6`). `/scriptevent sl:cap 4` restores base cap 4. |
| Shadow allowlist | `/scriptevent sl:arise igris`, `/scriptevent sl:arise sl:shadow_beru`, `/scriptevent sl:arise bogus` | `igris` / `sl:shadow_beru` spawn dedicated `sl:shadow_*` minions; `bogus` prints the refusal message and spawns nothing (never a hostile boss ID). |
| Recall | `/scriptevent sl:recall` | All owned shadows despawn; leveling/state messages appear. |
| Dungeons | `/scriptevent sl:dungeon e_rank`, then `carthenon`, `redgate`, `demon_castle`, `monarch`; finish with `/scriptevent sl:dungeon_exit` | Shell builds, fog pushes/pops, barrier + exit/recall complete; no lingering fog or stuck tick queue across repeated runs. |
| Dungeon errors | `/scriptevent sl:dungeon nope` | Safe error / no partial build. |
| Workflow | `/scriptevent sl:train pushup 10`, `/scriptevent sl:scene scene_01`, `/scriptevent sl:weapon sl:kasaka_fang`, `/scriptevent sl:menu`, `/scriptevent sl:pov` | Training XP, scene start, weapon swap, system menu and POV toggle respond. |
| Boss / loot | `/summon sl:igris`, defeat it, then check chat/actionbar | Boss bar appears; boss XP reward (Igris 350) is granted through `awardXp`; Arise prompt maps to `sl:shadow_igris`. |
| NPC | `/scriptevent sl:jinah_home`, `/scriptevent sl:jinah_hospital` | Sung Jinah spawns at home/hospital scenes; peaceful, nameable. |
| HUD | Play normally after `/scriptevent sl:gate` | HUD panel/divider (`sl_hud_panel`, `sl_hud_divider`) readable on desktop/tablet/mobile; no raw `§` codes leaking into item names. |

Known Bedrock limitations to keep in mind while testing:

* Boss phase-2 auto-transition at HP < 30% is not scripted yet. Boss entity
  JSON has `sl:phase_1`/`sl:phase_2` component groups and events, but no damage
  handler triggers the swap (the Java scaffold demonstrates it via
  `SoloBoss` / `BossHooks`).
* `combat_skills.js` implements mutilate/ruler/domain; other named skills are
  still placeholders.
* No live-game run was possible in this environment; the table above is the
  manual acceptance checklist.

## 7. What was and was not verified

| Check | Status |
|-------|--------|
| `cargo test` (33 tests) | Verified passing |
| `cargo build --release` | Verified (DLL + `sl-validator.exe`) |
| Java sources compile (`javac --release 17` with stubs) | Verified (65 main + stub sources, 1 test) |
| JNI smoke test vs release DLL | Verified (32 checks) |
| `sl-validator all .` | Verified (`[ok] no validation errors`) |
| `tools/validate_references.py` / parity / JS / JSON / enc scan | Verified |
| Gradle/Loom `gradle build` / `runClient` | **Not run** (no Loom toolchain/network) |
| Live Minecraft 1.20.2 Fabric client/server | **Not run** |
| Bedrock in-game checklist | **Not run** here; commands prepared for manual playtest |
