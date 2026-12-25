//! XP + level tables mirrored from the Bedrock pack.
//!
//! Sources of truth in `SoloLeveling_BP/scripts/`:
//! * `main.js` `awardXp()`: each level costs `level * 150` XP (level 1 -> 150,
//!   level 2 -> 300, ...) and leftover XP carries over.
//! * `boss_loot.js` `BOSS_REWARDS`: per-boss XP values (shadow minions and
//!   unrecognised entities award 0).

use serde_json::json;

pub const STARTING_LEVEL: i32 = 1;
pub const XP_PER_LEVEL_STEP: i64 = 150;
pub const MAX_GAIN_AMOUNT: i64 = 1_000_000_000;
pub const MAX_TRACKED_LEVEL: i64 = 10_000_000;

/// Per-boss XP values from `boss_loot.js` (`BOSS_REWARDS[*].xp`).
pub const BOSS_XP_TABLE: [(&str, i32); 17] = [
    ("sl:statue_of_god", 150),
    ("sl:kasaka", 200),
    ("sl:kang_taeshik", 180),
    ("sl:igris", 350),
    ("sl:baruka", 400),
    ("sl:baran", 500),
    ("sl:tusk", 380),
    ("sl:beru", 600),
    ("sl:architect", 520),
    ("sl:thomas_andre", 600),
    ("sl:itarim_avatar", 750),
    ("sl:antares_ender_dragon", 1000),
    ("sl:cerberus", 250),
    ("sl:rakan", 450),
    ("sl:sillad", 450),
    ("sl:goto_ryuji", 350),
    ("sl:hwang_dongsoo", 300),
];

/// XP required to advance from `level` to `level + 1` (`level * 150`).
pub fn xp_threshold(level: i32) -> i64 {
    i64::from(level.max(STARTING_LEVEL)) * XP_PER_LEVEL_STEP
}

/// Cumulative XP needed to reach `level` from level 1.
///
/// `total_xp_for_level(2) = 150`, `total_xp_for_level(3) = 450`, ...
pub fn total_xp_for_level(level: i32) -> i64 {
    let steps = i64::from(level.max(STARTING_LEVEL) - STARTING_LEVEL);
    XP_PER_LEVEL_STEP * steps * (steps + 1) / 2
}

/// Boss XP reward for an entity type id, or `None` for non-boss entities.
pub fn xp_for_entity(entity_id: &str) -> Option<i32> {
    let key = entity_id.trim();
    BOSS_XP_TABLE
        .iter()
        .find(|(id, _)| *id == key)
        .map(|(_, xp)| *xp)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct XpGain {
    pub level: i32,
    pub xp: i64,
    pub amount_applied: i64,
    pub levels_gained: i32,
    pub remaining_to_next: i64,
}

impl XpGain {
    pub fn to_json(&self) -> String {
        json!({
            "contract": "sololeveling.xp.v1",
            "level": self.level,
            "xp": self.xp,
            "amount_applied": self.amount_applied,
            "levels_gained": self.levels_gained,
            "threshold": xp_threshold(self.level),
            "remaining_to_next": self.remaining_to_next,
            "total_xp": total_xp_for_level(self.level) + self.xp
        })
        .to_string()
    }
}

/// Apply an XP gain to a `(level, xp)` pair, leveling up as many times as the
/// Bedrock `while (xp >= level * 150)` loop would.
///
/// Defensive sanitizing (never panics, never overflows):
/// * `level` clamps to 1..=MAX_TRACKED_LEVEL, `xp` and `amount` to 0..=1e9,
///   so negative / absurd values behave like a no-op rather than regressing.
pub fn apply_xp(level: i32, xp: i64, amount: i64) -> XpGain {
    let mut level = i64::from(level.clamp(STARTING_LEVEL, MAX_TRACKED_LEVEL as i32));
    let mut xp = xp.clamp(0, MAX_GAIN_AMOUNT);
    let amount_applied = amount.clamp(0, MAX_GAIN_AMOUNT);
    let start_level = level;
    xp = xp.saturating_add(amount_applied);

    while level < MAX_TRACKED_LEVEL {
        let threshold = level * XP_PER_LEVEL_STEP;
        if xp < threshold {
            break;
        }
        xp -= threshold;
        level += 1;
    }

    let threshold = level * XP_PER_LEVEL_STEP;
    let remaining_to_next = (threshold - xp).max(0);

    XpGain {
        level: level as i32,
        xp,
        amount_applied,
        levels_gained: (level - start_level) as i32,
        remaining_to_next,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    #[test]
    fn thresholds_follow_bedrock_formula() {
        assert_eq!(xp_threshold(0), 150);
        assert_eq!(xp_threshold(1), 150);
        assert_eq!(xp_threshold(2), 300);
        assert_eq!(xp_threshold(10), 1500);
        assert_eq!(xp_threshold(100), 15000);
    }

    #[test]
    fn cumulative_totals() {
        assert_eq!(total_xp_for_level(1), 0);
        assert_eq!(total_xp_for_level(2), 150);
        assert_eq!(total_xp_for_level(3), 450);
        assert_eq!(total_xp_for_level(4), 900);
        assert_eq!(total_xp_for_level(0), 0);
    }

    #[test]
    fn boss_table_matches_boss_loot_js() {
        // Every entry cross-checked against SoloLeveling_BP/scripts/boss_loot.js
        // BOSS_REWARDS[*].xp (17 bosses). Shadow minions excluded from loot.
        assert_eq!(BOSS_XP_TABLE.len(), 17);
        let expected: &[(&str, i32)] = &[
            ("sl:statue_of_god", 150),
            ("sl:kasaka", 200),
            ("sl:kang_taeshik", 180),
            ("sl:igris", 350),
            ("sl:baruka", 400),
            ("sl:baran", 500),
            ("sl:tusk", 380),
            ("sl:beru", 600),
            ("sl:architect", 520),
            ("sl:thomas_andre", 600),
            ("sl:itarim_avatar", 750),
            ("sl:antares_ender_dragon", 1000),
            ("sl:cerberus", 250),
            ("sl:rakan", 450),
            ("sl:sillad", 450),
            ("sl:goto_ryuji", 350),
            ("sl:hwang_dongsoo", 300),
        ];
        for (id, xp) in expected {
            assert_eq!(
                xp_for_entity(id),
                Some(*xp),
                "boss_loot.js xp mismatch for {id}"
            );
        }
        // Non-boss / shadow / vanilla entities award 0 via JNI, None via Rust.
        assert_eq!(xp_for_entity("sl:shadow_soldier"), None);
        assert_eq!(xp_for_entity("minecraft:zombie"), None);
        assert_eq!(xp_for_entity(""), None);
        assert_eq!(xp_for_entity(" sl:antares_ender_dragon "), Some(1000));
    }

    #[test]
    fn apply_xp_without_level_up() {
        let gain = apply_xp(1, 0, 149);
        assert_eq!(
            gain,
            XpGain {
                level: 1,
                xp: 149,
                amount_applied: 149,
                levels_gained: 0,
                remaining_to_next: 1
            }
        );
    }

    #[test]
    fn apply_xp_carries_remainder_and_chains_levels() {
        // 100 existing + 250 gained = 350 -> 350-150=200 at level 2 (needs 300).
        let gain = apply_xp(1, 100, 250);
        assert_eq!(gain.level, 2);
        assert_eq!(gain.xp, 200);
        assert_eq!(gain.levels_gained, 1);
        assert_eq!(gain.remaining_to_next, 100);

        // Exactly enough for three level-ups: 150 + 300 + 450 = 900.
        let gain = apply_xp(1, 0, 900);
        assert_eq!(gain.level, 4);
        assert_eq!(gain.xp, 0);
        assert_eq!(gain.levels_gained, 3);
        assert_eq!(gain.remaining_to_next, 600);

        // 1000 total: one more level (4 -> 5 costs 600? no: 150+300+450=900, next is 600).
        let gain = apply_xp(1, 0, 1000);
        assert_eq!((gain.level, gain.xp, gain.levels_gained), (4, 100, 3));
        assert_eq!(gain.remaining_to_next, 500);
    }

    #[test]
    fn apply_xp_sanitizes_bad_inputs() {
        let gain = apply_xp(0, -50, -25);
        assert_eq!((gain.level, gain.xp, gain.amount_applied, gain.levels_gained), (1, 0, 0, 0));
        assert_eq!(gain.remaining_to_next, 150);

        let gain = apply_xp(1, 0, i64::MAX);
        assert_eq!(gain.amount_applied, MAX_GAIN_AMOUNT);
        assert!(gain.level > 1);
        assert!(gain.levels_gained > 0);
        assert!(gain.remaining_to_next > 0 && gain.remaining_to_next <= xp_threshold(gain.level));

        let capped = apply_xp(i32::MAX, 0, 100);
        assert_eq!(capped.level, MAX_TRACKED_LEVEL as i32);
        assert_eq!(capped.levels_gained, 0);
    }

    #[test]
    fn json_contract_is_parseable() {
        let gain = apply_xp(1, 0, 350);
        let value: Value = serde_json::from_str(&gain.to_json()).unwrap();
        assert_eq!(value["contract"], "sololeveling.xp.v1");
        assert_eq!(value["level"], 2);
        assert_eq!(value["xp"], 200);
        assert_eq!(value["threshold"], 300);
        assert_eq!(value["remaining_to_next"], 100);
        assert_eq!(value["total_xp"], 350);
    }
}
