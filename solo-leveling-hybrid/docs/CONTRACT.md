# Java <-> Rust Contract (v1.0.0)

* Rust crate: `solo_leveling_core` (`rust/Cargo.toml`)
* Native library base name: `solo_leveling_core`
  (`System.loadLibrary("solo_leveling_core")`)
* Java class: `com.sololeveling.hybrid.nativebridge.NativeBridge`
* Contract version: `CONTRACT_VERSION = "1.0.0"` (returned by both
  `NativeBridge.contractVersion()` and `nativeContractVersion`)
* JNI symbol prefix:
  `Java_com_sololeveling_hybrid_nativebridge_NativeBridge_`

This contract is versioned with the crate. Changing a JNI signature, a JSON
field name, a bound, or a formula requires bumping `CONTRACT_VERSION` and
updating this file and `NativeBridgeSmokeTest`.

## 1. JNI exports

Every export is wrapped in `guarded(...)` (`catch_unwind(AssertUnwindSafe(...))`).
A Rust panic never unwinds into the JVM; the export returns the fallback below.
Java wrappers in `NativeBridge` call `requireLoaded()` first and throw
`IllegalStateException` if the library is missing or a string-returning export
returns `null`.

| # | Java native method | Return | Panic fallback | Notes |
|---|--------------------|--------|----------------|-------|
| 1 | `nativeContractVersion()` | `String` | `null` (Java falls back to `"1.0.0"`) | `"1.0.0"` |
| 2 | `nativeGenerateDungeonLayout(long seed, String tier, int width, int depth, int height)` | `String` | `null` | `sololeveling.dungeon.v1` JSON; unknown tier / unreadable string -> error JSON (`sololeveling.jni.v1`) |
| 3 | `nativeScoreDungeonLayout(String layoutJson)` | `int` | `-1` | 0..100; malformed JSON or missing fields -> `-1` |
| 4 | `nativeShadowCap(int upgrades)` | `int` | `4` | `upgrades >= 1` means the Arise cap upgrade is owned -> `6`, else `4` |
| 5 | `nativeCanSummonShadow(int currentShadows, int upgrades)` | `boolean` | `false` | `max(0, currentShadows) < cap(upgrades >= 1)` |
| 6 | `nativeShadowAggro(double baseAggro, double distance, int shadowCount, double commanderBonus)` | `double` | `0.0` | Formula + sanitizing below |
| 7 | `nativeShadowDamageMultiplier(int shadowCount)` | `double` | `1.0` | `1 + 0.08 * clamp(shadowCount, 0, 6)` |
| 8 | `nativeXpThreshold(int level)` | `int` | `150` | `max(1, level) * 150`, clamped to `i32::MAX` |
| 9 | `nativeXpForEntity(String entityId)` | `int` | `0` | Trimmed ID looked up in the 17-entry boss table; unknown -> `0` |
| 10 | `nativeApplyXpGain(int level, int xp, int amount)` | `String` | `null` | `sololeveling.xp.v1` JSON; inputs sanitized |
| 11 | `nativeAuditManifest(String manifestJson)` | `String` | `null` | `sololeveling.validator.v1` report; content is treated as the UTF-8 bytes of the manifest text |
| 12 | `nativeAuditLang(String langText)` | `String` | `null` | `sololeveling.validator.v1` report (structural checks, no expected-key list) |
| 13 | `nativePngMeta(byte[] pngBytes)` | `String` | `null` | PNG metadata JSON (`sololeveling.validator.v1`, `kind: "png"`) |

Notes:

* Java `null` strings are passed as `""` by the `NativeBridge` typed wrappers
  except for `nativePngMeta`, where `null` becomes an empty array. A JNI
  reference that cannot be read returns an error JSON object on exports 2, 11,
  12, 13 and the sentinel above on the others.
* `nativeAuditManifest` / `nativeAuditLang` receive a Java `String`, which is
  always valid UTF-8 by construction; they still detect a leading BOM character
  (U+FEFF -> `EF BB BF`) and mojibake markers. Raw-byte UTF-8 validation is done
  by the `sl-validator` CLI (`manifest`, `lang`, `all`).
* `NativeBridge.load()` is idempotent; `NativeBridge.isLoaded()` gates optional
  gameplay calls (for example the HUD prints `n/a` instead of failing when the
  native library is absent).

Java-side wrapper mapping (same order):

| Native method | Java typed API |
|---------------|----------------|
| `nativeContractVersion` | `NativeBridge.contractVersion(): String` |
| `nativeGenerateDungeonLayout` | `NativeBridge.generateDungeonLayout(long, String, int, int, int): String` |
| `nativeScoreDungeonLayout` | `NativeBridge.scoreDungeonLayout(String): int` |
| `nativeShadowCap` | `NativeBridge.shadowCap(int): int` |
| `nativeCanSummonShadow` | `NativeBridge.canSummonShadow(int, int): boolean` |
| `nativeShadowAggro` | `NativeBridge.shadowAggro(double, double, int, double): double` |
| `nativeShadowDamageMultiplier` | `NativeBridge.shadowDamageMultiplier(int): double` |
| `nativeXpThreshold` | `NativeBridge.xpThreshold(int): int` |
| `nativeXpForEntity` | `NativeBridge.xpForEntity(String): int` |
| `nativeApplyXpGain` | `NativeBridge.applyXpGain(int, int, int): String` |
| `nativeAuditManifest` | `NativeBridge.auditManifest(String): String` |
| `nativeAuditLang` | `NativeBridge.auditLang(String): String` |
| `nativePngMeta` | `NativeBridge.pngMeta(byte[]): String` |

### JNI error object (`sololeveling.jni.v1`)

```json
{"contract":"sololeveling.jni.v1","kind":"dungeon","ok":false,"error":"unknown dungeon tier 'nope'"}
```

`kind` is one of `dungeon`, `manifest`, `lang`, `png`. Used when JNI inputs
cannot be read or when `generateDungeonLayout` rejects a tier.

## 2. Shadow math (`rust/src/shadow.rs`)

Bedrock source of truth: `SoloLeveling_BP/scripts/shadow_legion.js`.

* Constants: `DEFAULT_SHADOW_CAP = 4`, `UPGRADED_SHADOW_CAP = 6`,
  `AGGRO_PER_SHADOW = 0.12`, `AGGRO_DISTANCE_FALLOFF = 0.10`,
  `AGGRO_COMMANDER_BONUS_CAP = 2.0`, `SHADOW_DAMAGE_PER_SHADOW = 0.08`.
* Rust core functions: `compute_shadow_cap(has_cap_upgrade: bool) -> i32`,
  `can_summon_shadow(current_shadows: i32, has_cap_upgrade: bool) -> bool`.
  The JNI layer converts `upgrades: i32` to `upgrades >= 1` (any positive
  upgrade count means the cap upgrade is owned), matching Bedrock
  `setShadowCap` clamping to 4 or 6.
* Aggro:
  `base * (1 + 0.12 * shadows) / (1 + 0.10 * distance) + commander_bonus`
  * `base_aggro`, `distance`: non-finite -> `0.0`; negative -> `0.0`.
  * `shadow_count`: clamped to `0..=6` (0 if negative); NaN is impossible (int).
  * `commander_bonus`: non-finite -> `0.0`; clamped to `0.0..=2.0`.
* Damage multiplier: `1 + 0.08 * clamp(shadow_count, 0, 6)`.
  `shadow_count < 0` -> `1.0`.
* Golden values (from the unit tests and smoke test):
  * `aggro(20.0, 8.0, 4, 0.25) = 16.694` (rounded to 3 decimals)
  * `aggro(-50.0, -5.0, 99, 99.0) = 2.0`
  * `aggro(20.0, 0.0, 100, 0.0) = 34.4`
  * `damage(4) = 1.32`, `damage(99) = 1.48`, `damage(-4) = 1.0`

## 3. XP rules (`rust/src/xp.rs`)

Bedrock sources of truth: `main.js` `awardXp()` (threshold formula) and
`boss_loot.js` `BOSS_REWARDS[*].xp` (17-entry boss table).

* `xp_threshold(level) = max(1, level) * 150`.
* `total_xp_for_level(level) = 150 * (level-1) * level / 2`
  (`total_xp_for_level(2) = 150`, `total_xp_for_level(3) = 450`).
* `apply_xp(level, xp, amount)`:
  * `level` clamps to `1..=10_000_000`; `xp` and `amount` clamp to
    `0..=1_000_000_000` (negative / absurd values are no-ops, never regress).
  * Adds `amount` to `xp`, then loops `while xp >= level * 150 { xp -= level *
    150; level += 1 }` while `level < 10_000_000`.
* Boss XP table (entity ID -> XP):

| Entity | XP | Entity | XP | Entity | XP |
|--------|----|--------|----|--------|----|
| `sl:statue_of_god` | 150 | `sl:tusk` | 380 | `sl:cerberus` | 250 |
| `sl:kasaka` | 200 | `sl:beru` | 600 | `sl:rakan` | 450 |
| `sl:kang_taeshik` | 180 | `sl:architect` | 520 | `sl:sillad` | 450 |
| `sl:igris` | 350 | `sl:thomas_andre` | 600 | `sl:goto_ryuji` | 350 |
| `sl:baruka` | 400 | `sl:itarim_avatar` | 750 | `sl:hwang_dongsoo` | 300 |
| `sl:baran` | 500 | `sl:antares_ender_dragon` | 1000 | | |

`xp_for_entity` trims whitespace; unknown entities (including shadows, NPCs,
and vanilla mobs) return `None` from Rust and `0` through JNI.

### `sololeveling.xp.v1` JSON

```json
{
  "contract": "sololeveling.xp.v1",
  "level": 2,
  "xp": 200,
  "amount_applied": 250,
  "levels_gained": 1,
  "threshold": 300,
  "remaining_to_next": 100,
  "total_xp": 350
}
```

Field meanings: `level`/`xp` are the state after the gain; `amount_applied` is
the clamped amount; `threshold` is `xp_threshold(level)`; `remaining_to_next =
threshold - xp`; `total_xp = total_xp_for_level(level) + xp`. Example above is
`apply_xp(1, 100, 250)`.

## 4. Dungeon layouts (`rust/src/dungeon.rs`)

Tiers (`tier` is trimmed; anything else is an error):

| Tier | Minimum bounds (width x depth x height) | Side room attempts | Fog |
|------|------------------------------------------|--------------------|-----|
| `e_rank` | 13 x 13 x 7 | 2 | `sl:dungeon_fog` |
| `carthenon` | 21 x 13 x 9 | 4 | `sl:dungeon_fog` |
| `redgate` | 21 x 21 x 9 | 3 | `sl:dungeon_fog` |
| `demon_castle` | 25 x 21 x 9 | 5 | `sl:dungeon_fog` |
| `monarch` | 25 x 25 x 9 | 4 | `sl:monarch_fog` |

Dimension handling (`generate_layout(seed, tier, width, depth, height)`):

* `width`/`depth`/`height` <= 0 -> that tier's minimum.
* Otherwise clamp to `[tier minimum, MAX_DIMENSION]` for width/depth and
  `[tier minimum, MAX_HEIGHT]` for height (`MAX_DIMENSION = 64`,
  `MAX_HEIGHT = 16`).
* Deterministic SplitMix64 with `(seed as u64) ^ 0xA076_1D64_78BD_642F`; no
  other randomness.
* Always emits rooms in this order: `spawn` (near origin), `boss` (centered),
  `exit` (far corner), then up to `side_rooms` non-overlapping `side` rooms.
* Bounds struct order in Rust is `[width, height, depth]`.

`sololeveling.dungeon.v1` JSON:

```json
{
  "contract": "sololeveling.dungeon.v1",
  "seed": 42,
  "tier": "monarch",
  "fog": "sl:monarch_fog",
  "bounds": {"width": 25, "height": 9, "depth": 25},
  "spawn": [4, 1, 4],
  "exit": [20, 1, 20],
  "rooms": [
    {"kind": "spawn", "x": 2, "y": 1, "z": 2, "width": 6, "height": 7, "depth": 6}
  ],
  "quality": 47
}
```

(Room list/point values above are illustrative; the actual values are
deterministic functions of seed/tier/dimensions.)

`score_layout_json(input)`:

* Invalid JSON -> `-1`.
* If `quality` is present and an integer -> clamp to `0..=100` and return it
  (no other validation of the payload in that case).
* Otherwise requires `rooms` (array) and `bounds` object with positive
  `width`/`height`/`depth` <= 256; each room needs integer `x`, `y`, `z`,
  `width`, `height`, `depth`; `kind` maps to spawn/boss/exit/side or `room`.
* Score = `round(coverage * 70 + tier_weight * 0.55 + rooms * 1.5)` clamped to
  `0..=100`, where `coverage` is the union of room volumes over
  `width * height * depth` and `tier_weight` is `e_rank 10`, `carthenon 20`,
  `redgate 25`, `demon_castle 35`, `monarch 45` (0 for unknown tier).

## 5. Validator reports (`rust/src/validator.rs`)

All validator functions emit `sololeveling.validator.v1`:

```json
{"contract": "sololeveling.validator.v1", "ok": true, "errors": [], "warnings": [], "details": {}}
```

* **Manifest** (`audit_manifest_bytes`):
  * Rejects UTF-8 BOM, invalid UTF-8, JSON parse errors, and mojibake markers
    (`Ã`, `Â`, `â€`, `ðŸ`, U+FFFD).
  * Requires positive `format_version`; `header` object with non-empty `name`,
    `description`, valid UUID `uuid` (8-4-4-4-12 hex), `version` (>= 3 ints),
    `min_engine_version` (>= 2 ints); non-empty `modules` array where each
    module has non-empty `type`, `description`, UUID `uuid`, `version` (>= 3
    ints); optional `metadata` object with non-empty string array `authors` and
    string `license`.
  * `dependencies` (optional) must be an array of objects, each either:
    * pack dependency: valid UUID `uuid` + version array (>= 1 int), or
    * script module dependency: non-empty `module_name` + non-empty string
      `version` (or version array >= 1 int).
  * Missing `dependencies` yields a warning only.
* **Language** (`audit_lang_bytes(bytes, expected_keys)`):
  * Rejects BOM, invalid UTF-8, mojibake, lines without `=`, empty keys, empty
    values, duplicate keys, and missing `pack.name` / `pack.description`.
  * `#` lines and blank lines are skipped; CRLF tolerated.
  * Every key in `expected_keys` must exist (`collect_expected_lang_keys` derives
    `item.<id>`, `tile.<id>.name`, `entity.<id>.name` from BP JSON).
  * Keys outside required + expected lists produce a warning only.
* **PNG** (`audit_png_bytes`, `audit_png_dir`):
  * Validates the 8-byte PNG signature, first chunk length 13, `IHDR`, and
    dimensions `1..=16384`; needs at least 33 bytes.
  * Files `< 1024` bytes are flagged `sub_1kb` (informational, not an error).
  * Directory report: `{contract, ok, details: {kind: "png-report", root,
    scanned, total_bytes, sub_1kb_count, sub_1kb_threshold: 1024, sub_1kb:
    [{path,width,height,bytes}], invalid: [{path,error}]}}`.
  * JNI `nativePngMeta` returns `{contract, kind: "png", ok: true, width,
    height, bytes, sub_1kb}` or `{contract, kind: "png", ok: false, error}`.
* **Text tree** (`audit_text_tree(root, extensions)`):
  * Scans `json, lang, js, mcfunction, txt, md` for BOM, invalid UTF-8, and
    mojibake markers.
* **Pinterest reference map** (`audit_reference_map(map, queries, exists)`):
  * `asset_map.json` needs an `assets` array; each entry has `asset` (safe
    relative path, no `..`, leading `/`, or backslash), no duplicates, and the
    file must exist under `SoloLeveling_RP`.
  * `status: "mapped"` needs non-empty `pins`; each pin needs non-empty
    `query_slug`, `query`, `pin_id`, `url`, `element_taken`, a positive
    `pin_number`, and a URL starting with `https://www.pinterest.com/pin/`.
  * `status: "stub"` must have no pins and needs a non-empty `suggested_query`.
  * Optional `queries.json` must be BOM-free valid JSON with a non-empty
    `queries` array matching `total_queries` when declared.

## 6. Compatibility notes

* Java target: 17 (`javac --release 17`; Yarn `1.20.2+build.4` + Fabric API
  `0.91.6+1.20.2`).
* Rust release: `lto = "thin"`, `codegen-units = 1`, `panic = "unwind"`.
* `catch_unwind` at every JNI export is mandatory; do not compile the cdylib
  with `panic = "abort"`.
* Keep `NativeBridgeSmokeTest` and `jni_bridge::tests::exported_symbols_match_java_native_declarations`
  in sync whenever an export is added, renamed or removed.
