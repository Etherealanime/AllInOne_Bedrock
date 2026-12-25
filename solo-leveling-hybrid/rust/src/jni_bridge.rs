//! JNI surface for the Java `com.sololeveling.hybrid.nativebridge.NativeBridge`.
//!
//! Contract (`docs/CONTRACT.md`):
//! * Every export wraps its body in `guarded(...)`, which is `catch_unwind`.
//!   A Rust panic never unwinds across the JVM boundary; the export returns
//!   its documented fallback instead (`null` for strings, `-1` for scoring,
//!   `0`/`0.0`/`false` for numeric and boolean results).
//! * String-returning gameplay calls return JSON or `null` when the JVM
//!   string itself could not be read.
//! * Invalid gameplay input is reported as a JSON error object (dungeon) or a
//!   sentinel (`-1` from `nativeScoreDungeonLayout`, `0` from XP lookups).
//!
//! Symbol names follow the Java package
//! `com.sololeveling.hybrid.nativebridge.NativeBridge` and library
//! `solo_leveling_core` (`System.loadLibrary("solo_leveling_core")`).

use crate::{dungeon, shadow, validator, xp, CONTRACT_VERSION};
use jni::objects::{JByteArray, JClass, JString};
use jni::sys::{jboolean, jdouble, jint, jlong, jstring, JNI_FALSE, JNI_TRUE};
use jni::JNIEnv;
use serde_json::json;
use std::panic::{catch_unwind, AssertUnwindSafe};

const JNI_CONTRACT: &str = "sololeveling.jni.v1";

/// Run `body`, converting any panic into `fallback`.
fn guarded<T>(fallback: T, body: impl FnOnce() -> T) -> T {
    match catch_unwind(AssertUnwindSafe(body)) {
        Ok(value) => value,
        Err(_) => fallback,
    }
}

fn error_json(kind: &str, message: &str) -> String {
    json!({
        "contract": JNI_CONTRACT,
        "kind": kind,
        "ok": false,
        "error": message,
    })
    .to_string()
}

fn new_jstring(env: &mut JNIEnv<'_>, value: &str) -> jstring {
    match env.new_string(value) {
        Ok(string) => string.into_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}

fn get_rust_string(env: &mut JNIEnv<'_>, value: &JString<'_>) -> Option<String> {
    env.get_string(value).ok().map(Into::into)
}

fn get_bytes(env: &mut JNIEnv<'_>, value: &JByteArray<'_>) -> Option<Vec<u8>> {
    let length = env.get_array_length(value).ok()?;
    if length <= 0 {
        return Some(Vec::new());
    }
    let mut buffer = vec![0i8; length as usize];
    env.get_byte_array_region(value, 0, &mut buffer).ok()?;
    Some(buffer.into_iter().map(|byte| byte as u8).collect())
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeContractVersion<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
) -> jstring {
    guarded(std::ptr::null_mut(), || {
        new_jstring(&mut env, CONTRACT_VERSION)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeGenerateDungeonLayout<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    seed: jlong,
    tier: JString<'local>,
    width: jint,
    depth: jint,
    height: jint,
) -> jstring {
    guarded(std::ptr::null_mut(), || {
        let Some(tier_name) = get_rust_string(&mut env, &tier) else {
            return new_jstring(
                &mut env,
                &error_json("dungeon", "tier was not a valid Java string"),
            );
        };
        match dungeon::generate_layout(seed, &tier_name, width, depth, height) {
            Ok(layout) => new_jstring(&mut env, &dungeon::layout_to_json(&layout)),
            Err(message) => new_jstring(&mut env, &error_json("dungeon", &message)),
        }
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeScoreDungeonLayout<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    layout_json: JString<'local>,
) -> jint {
    guarded(-1, || {
        let Some(text) = get_rust_string(&mut env, &layout_json) else {
            return -1;
        };
        dungeon::score_layout_json(&text).unwrap_or(-1)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeShadowCap<'local>(
    _env: JNIEnv<'local>,
    _class: JClass<'local>,
    upgrades: jint,
) -> jint {
    guarded(shadow::DEFAULT_SHADOW_CAP, || {
        // Java passes the owned-upgrade count; any value >= 1 means the
        // Arise cap upgrade is owned, matching shadow_legion.js setShadowCap.
        shadow::compute_shadow_cap(upgrades >= 1)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeCanSummonShadow<'local>(
    _env: JNIEnv<'local>,
    _class: JClass<'local>,
    current_shadows: jint,
    upgrades: jint,
) -> jboolean {
    guarded(JNI_FALSE, || {
        if shadow::can_summon_shadow(current_shadows, upgrades >= 1) {
            JNI_TRUE
        } else {
            JNI_FALSE
        }
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeShadowAggro<'local>(
    _env: JNIEnv<'local>,
    _class: JClass<'local>,
    base_aggro: jdouble,
    distance: jdouble,
    shadow_count: jint,
    commander_bonus: jdouble,
) -> jdouble {
    guarded(0.0, || {
        shadow::compute_shadow_aggro(base_aggro, distance, shadow_count, commander_bonus)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeShadowDamageMultiplier<'local>(
    _env: JNIEnv<'local>,
    _class: JClass<'local>,
    shadow_count: jint,
) -> jdouble {
    guarded(1.0, || shadow::shadow_damage_multiplier(shadow_count))
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeXpThreshold<'local>(
    _env: JNIEnv<'local>,
    _class: JClass<'local>,
    level: jint,
) -> jint {
    guarded(xp::XP_PER_LEVEL_STEP as jint, || {
        xp::xp_threshold(level).clamp(0, i32::MAX as i64) as jint
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeXpForEntity<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    entity_id: JString<'local>,
) -> jint {
    guarded(0, || {
        let Some(id) = get_rust_string(&mut env, &entity_id) else {
            return 0;
        };
        xp::xp_for_entity(&id).unwrap_or(0)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeApplyXpGain<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    level: jint,
    xp: jint,
    amount: jint,
) -> jstring {
    guarded(std::ptr::null_mut(), || {
        let gain = xp::apply_xp(level, i64::from(xp), i64::from(amount));
        new_jstring(&mut env, &gain.to_json())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeAuditManifest<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    manifest_json: JString<'local>,
) -> jstring {
    guarded(std::ptr::null_mut(), || {
        let Some(text) = get_rust_string(&mut env, &manifest_json) else {
            return new_jstring(
                &mut env,
                &error_json("manifest", "manifest content was not a valid Java string"),
            );
        };
        let report = validator::audit_manifest_bytes(text.as_bytes());
        new_jstring(&mut env, &report.to_string())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeAuditLang<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    lang_text: JString<'local>,
) -> jstring {
    guarded(std::ptr::null_mut(), || {
        let Some(text) = get_rust_string(&mut env, &lang_text) else {
            return new_jstring(
                &mut env,
                &error_json("lang", "lang content was not a valid Java string"),
            );
        };
        let report = validator::audit_lang_bytes(text.as_bytes(), &[]);
        new_jstring(&mut env, &report.to_string())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativePngMeta<'local>(
    mut env: JNIEnv<'local>,
    _class: JClass<'local>,
    png_bytes: JByteArray<'local>,
) -> jstring {
    guarded(std::ptr::null_mut(), || {
        let Some(bytes) = get_bytes(&mut env, &png_bytes) else {
            return new_jstring(
                &mut env,
                &error_json("png", "PNG byte array was null or unreadable"),
            );
        };
        match validator::audit_png_bytes(&bytes) {
            Ok(meta) => {
                let payload = json!({
                    "contract": validator::VALIDATOR_CONTRACT,
                    "kind": "png",
                    "ok": true,
                    "width": meta.width,
                    "height": meta.height,
                    "bytes": meta.bytes,
                    "sub_1kb": meta.sub_1kb,
                });
                new_jstring(&mut env, &payload.to_string())
            }
            Err(message) => new_jstring(
                &mut env,
                &json!({
                    "contract": validator::VALIDATOR_CONTRACT,
                    "kind": "png",
                    "ok": false,
                    "error": message,
                })
                .to_string(),
            ),
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn guarded_converts_panics_to_fallback() {
        assert_eq!(guarded(-1, || -> i32 { panic!("simulated native panic") }), -1);
        assert_eq!(guarded(7, || 7 + 1), 8);
        let fallback: jstring = std::ptr::null_mut();
        let result = guarded(fallback, || -> jstring { panic!("boom") });
        assert!(result.is_null());
    }

    #[test]
    fn error_json_is_machine_readable() {
        let value: serde_json::Value = serde_json::from_str(&error_json("dungeon", "unknown tier")).unwrap();
        assert_eq!(value["contract"], "sololeveling.jni.v1");
        assert_eq!(value["kind"], "dungeon");
        assert_eq!(value["ok"], false);
        assert_eq!(value["error"], "unknown tier");
    }

    #[test]
    fn exported_symbols_match_java_native_declarations() {
        // Keep this list in sync with NativeBridge.java; the JNI smoke test
        // compiles against the release DLL and would fail with
        // UnsatisfiedLinkError if a symbol drifted.
        let expected = [
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeContractVersion",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeGenerateDungeonLayout",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeScoreDungeonLayout",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeShadowCap",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeCanSummonShadow",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeShadowAggro",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeShadowDamageMultiplier",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeXpThreshold",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeXpForEntity",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeApplyXpGain",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeAuditManifest",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativeAuditLang",
            "Java_com_sololeveling_hybrid_nativebridge_NativeBridge_nativePngMeta",
        ];
        let source = include_str!("jni_bridge.rs");
        for symbol in expected {
            assert!(
                source.contains(&format!("pub extern \"system\" fn {symbol}")),
                "missing JNI export {symbol}"
            );
        }
    }
}
