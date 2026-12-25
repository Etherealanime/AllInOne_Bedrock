//! Shadow Army cap, aggro, and damage math shared with the Java layer.
//!
//! Mirrors the Bedrock rules in `SoloLeveling_BP/scripts/shadow_legion.js`:
//! base cap is 4; having the Arise cap upgrade raises it to 6.

pub const DEFAULT_SHADOW_CAP: i32 = 4;
pub const UPGRADED_SHADOW_CAP: i32 = 6;
pub const AGGRO_PER_SHADOW: f64 = 0.12;
pub const AGGRO_DISTANCE_FALLOFF: f64 = 0.10;
pub const AGGRO_COMMANDER_BONUS_CAP: f64 = 2.0;
pub const SHADOW_DAMAGE_PER_SHADOW: f64 = 0.08;

/// Clamp `value` to a finite non-negative number (NaN / ±∞ / negative -> 0.0).
#[inline]
fn sanitize_non_negative(value: f64) -> f64 {
    if value.is_finite() {
        value.max(0.0)
    } else {
        0.0
    }
}

/// Clamp `value` to a finite number inside `0.0..=max` (NaN / ±∞ -> 0.0).
#[inline]
fn sanitize_clamped(value: f64, max: f64) -> f64 {
    if value.is_finite() {
        value.clamp(0.0, max)
    } else {
        0.0
    }
}

/// Round to 3 decimal places for HUD/display formatting only.
#[inline]
pub fn round3(value: f64) -> f64 {
    (value * 1000.0).round() / 1000.0
}

/// Per-player active shadow cap (4 base, 6 with the Arise cap upgrade).
#[inline]
pub const fn compute_shadow_cap(has_cap_upgrade: bool) -> i32 {
    if has_cap_upgrade {
        UPGRADED_SHADOW_CAP
    } else {
        DEFAULT_SHADOW_CAP
    }
}

/// Whether one more shadow may be summoned given `current_shadows`.
#[inline]
pub fn can_summon_shadow(current_shadows: i32, has_cap_upgrade: bool) -> bool {
    current_shadows.max(0) < compute_shadow_cap(has_cap_upgrade)
}

/// Aggro pulled by a shadow pack:
/// `base * (1 + 0.12 * shadows) / (1 + 0.10 * distance) + commander_bonus`.
///
/// Non-finite inputs become 0; `shadow_count` clamps to `0..=UPGRADED_SHADOW_CAP`;
/// `commander_bonus` clamps to `0..=AGGRO_COMMANDER_BONUS_CAP`.
pub fn compute_shadow_aggro(
    base_aggro: f64,
    distance: f64,
    shadow_count: i32,
    commander_bonus: f64,
) -> f64 {
    let base = sanitize_non_negative(base_aggro);
    let dist = sanitize_non_negative(distance);
    let shadows = shadow_count.clamp(0, UPGRADED_SHADOW_CAP) as f64;
    let bonus = sanitize_clamped(commander_bonus, AGGRO_COMMANDER_BONUS_CAP);

    base * (1.0 + AGGRO_PER_SHADOW * shadows) / (1.0 + AGGRO_DISTANCE_FALLOFF * dist) + bonus
}

/// Damage multiplier applied to shadow minions: `1 + 0.08 * shadows`.
pub fn shadow_damage_multiplier(shadow_count: i32) -> f64 {
    let shadows = shadow_count.clamp(0, UPGRADED_SHADOW_CAP) as f64;
    1.0 + SHADOW_DAMAGE_PER_SHADOW * shadows
}

#[cfg(test)]
mod tests {
    use super::*;

    fn assert_close(actual: f64, expected: f64) {
        assert!(
            (actual - expected).abs() < 1e-9,
            "expected {expected}, got {actual}"
        );
    }

    #[test]
    fn cap_matches_upgrade_flag() {
        assert_eq!(compute_shadow_cap(false), 4);
        assert_eq!(compute_shadow_cap(true), 6);
    }

    #[test]
    fn summon_gate_respects_cap() {
        assert!(can_summon_shadow(-3, false));
        assert!(can_summon_shadow(3, false));
        assert!(!can_summon_shadow(4, false));
        assert!(can_summon_shadow(5, true));
        assert!(!can_summon_shadow(6, true));
        assert!(!can_summon_shadow(99, false));
    }

    #[test]
    fn aggro_scales_with_shadows_and_falls_off_with_distance() {
        let base = compute_shadow_aggro(20.0, 8.0, 4, 0.25);
        assert_close(round3(base), 16.694);
        assert!(compute_shadow_aggro(20.0, 8.0, 6, 0.25) > base);
        assert!(compute_shadow_aggro(20.0, 20.0, 4, 0.25) < base);
        assert_close(compute_shadow_aggro(20.0, 0.0, 0, 0.0), 20.0);
    }

    #[test]
    fn aggro_sanitizes_bad_inputs() {
        assert_close(compute_shadow_aggro(f64::NAN, 5.0, 3, 1.0), 1.0);
        assert_close(compute_shadow_aggro(-50.0, -5.0, 99, 99.0), 2.0);
        assert_close(compute_shadow_aggro(10.0, f64::INFINITY, -3, f64::NAN), 10.0);
        assert_close(compute_shadow_aggro(20.0, 0.0, 100, 0.0), 34.4);
    }

    #[test]
    fn damage_multiplier_is_clamped() {
        assert_close(shadow_damage_multiplier(0), 1.0);
        assert_close(shadow_damage_multiplier(4), 1.32);
        assert_close(shadow_damage_multiplier(99), 1.48);
        assert_close(shadow_damage_multiplier(-4), 1.0);
    }
}
