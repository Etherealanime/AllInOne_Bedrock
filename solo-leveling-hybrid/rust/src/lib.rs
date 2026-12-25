//! Solo Leveling hybrid native core.
//!
//! Boundaries (see `docs/CONTRACT.md`):
//! * `dungeon` / `shadow` / `xp` — pure, deterministic gameplay math.
//! * `jni_bridge` — the only JNI surface; every export wraps its body in
//!   `catch_unwind` so a Rust panic can never unwind across the JVM boundary.
//! * `validator` — off-game checks for Bedrock manifests, `en_US.lang`, UTF-8
//!   hygiene and sub-1 KB PNG reports. Used by the `sl-validator` CLI.
//!
//! The Bedrock packs (`SoloLeveling_BP` / `SoloLeveling_RP`) remain standalone
//! and are never modified by this crate.

pub mod dungeon;
pub mod jni_bridge;
pub mod shadow;
pub mod validator;
pub mod xp;

/// Version of the Java <-> Rust contract documented in `docs/CONTRACT.md`.
pub const CONTRACT_VERSION: &str = "1.0.0";

/// Base name passed to `System.loadLibrary` on the Java side.
pub const NATIVE_LIBRARY_NAME: &str = "solo_leveling_core";

#[cfg(test)]
mod contract_tests {
    use super::*;

    #[test]
    fn contract_constants_are_stable() {
        assert_eq!(CONTRACT_VERSION, "1.0.0");
        assert_eq!(NATIVE_LIBRARY_NAME, "solo_leveling_core");
    }
}
