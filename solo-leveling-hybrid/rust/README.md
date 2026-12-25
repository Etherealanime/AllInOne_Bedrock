# solo_leveling_core (Rust native core)

Rust `cdylib` + `rlib` and `sl-validator` CLI that back the Solo Leveling
Fabric 1.20.2 hybrid scaffold (`../java-fabric`). The crate is standalone from
the Bedrock packs and never modifies `SoloLeveling_BP` / `SoloLeveling_RP`.

## Layout

| File | Role |
|------|------|
| `src/lib.rs` | Module exports, `CONTRACT_VERSION = "1.0.0"`, `NATIVE_LIBRARY_NAME = "solo_leveling_core"` |
| `src/dungeon.rs` | Deterministic SplitMix64 dungeon layouts (`sololeveling.dungeon.v1`) + quality scoring |
| `src/shadow.rs` | Bedrock-aligned shadow cap, aggro, and damage math |
| `src/xp.rs` | Bedrock-aligned XP thresholds and 17-entry boss XP table (`sololeveling.xp.v1`) |
| `src/validator.rs` | Off-game manifest / `en_US.lang` / PNG / text-tree / Pinterest reference-map audits (`sololeveling.validator.v1`) |
| `src/jni_bridge.rs` | The only JNI surface: 13 exports for `com.sololeveling.hybrid.nativebridge.NativeBridge` |
| `src/bin/sl_validator.rs` | `sl-validator` CLI (`all`, `manifest`, `lang`, `png`, `refs`, `--version`) |

## Build and test

```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"   # only if cargo is not already on PATH
cargo test --manifest-path solo-leveling-hybrid/rust/Cargo.toml
cargo build --release --manifest-path solo-leveling-hybrid/rust/Cargo.toml
```

Release outputs land in `target/release/`:

* `solo_leveling_core.dll` (Windows) / `libsolo_leveling_core.so` (Linux) /
  `libsolo_leveling_core.dylib` (macOS) - loaded by the Java layer via
  `System.loadLibrary("solo_leveling_core")`.
* `sl-validator.exe` / `sl-validator` - offline validator CLI.

`[profile.release]` uses `lto = "thin"`, `codegen-units = 1`, `panic = "unwind"`
(unwind is required so `catch_unwind` can catch panics at the JNI boundary).

## CLI

```powershell
$exe = "solo-leveling-hybrid\rust\target\release\sl-validator.exe"
& $exe --version
& $exe all .                                            # whole repo audit
& $exe manifest SoloLeveling_BP/manifest.json
& $exe lang SoloLeveling_RP/texts/en_US.lang --bp SoloLeveling_BP
& $exe png SoloLeveling_RP/textures --json              # PNG integrity + sub-1 KB report
& $exe refs .                                           # assets/pinterest_refs audit
```

Exit codes: `0` no errors, `1` validation errors, `2` usage error. Sub-1 KB PNGs
are informational (reported, never an error).

## Boundaries

* Gameplay math lives in `dungeon`, `shadow`, `xp`; it is pure and deterministic.
* `jni_bridge` only marshals JNI values and wraps every export in
  `guarded(...)` (`catch_unwind`). A panic never unwinds into the JVM; the export
  returns its documented fallback (`null`, `-1`, `0`, `0.0`, `false`).
* `validator` reads bytes and returns JSON reports; it never writes files.
* Details of every signature, JSON shape and fallback are in
  `../docs/CONTRACT.md`.
